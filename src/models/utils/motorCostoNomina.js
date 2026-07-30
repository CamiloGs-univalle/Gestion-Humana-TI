// ============================================================================
// 📄 Archivo: motorCostoNomina.js
// 📍 Ruta: src/models/utils/motorCostoNomina.js
// ----------------------------------------------------------------------------
// ✅ Su función es:
//   1️⃣ Calcular el costo mensual/anual real de un empleado (devengado,
//      prestaciones sociales, seguridad social y parafiscales), con la
//      legislación laboral colombiana.
//   2️⃣ Ser una función PURA — no toca Firebase, no toca el DOM. Así se puede
//      probar con datos sueltos y se puede llamar tanto desde un hook como
//      desde el importador de Excel para validar cifras.
// ----------------------------------------------------------------------------
// 🔧 Estos valores (SMLV, IPC, tabla ARL) cambian cada enero por ley.
//    Quedan aquí como constantes por ahora — si más adelante se quiere que
//    Gestión Humana los edite sin tocar código, esto se puede mover a una
//    colección de Firestore tipo "presupuesto_parametros_ley" sin cambiar
//    la firma de calcularCosto().
// ============================================================================

export const SMLV_2026 = 1423500;
export const AUX_TRANSPORTE_2026 = 249095;
export const IPC_2026 = 0.051;

// Tarifa ARL por nivel de riesgo (I a V)
export const TABLA_ARL = {
  1: 0.00522,
  2: 0.01044,
  3: 0.02436,
  4: 0.0435,
  5: 0.0696,
};

/**
 * Convierte una tarifa %ARL tal como viene en la planilla (ej: 2.436) al
 * nivel de riesgo I-V que usa el resto del sistema. Útil en el importador,
 * porque la planilla IF8006 trae la tarifa, no el nivel.
 * @param {number} tarifaPorcentaje - ej. 2.436 (no 0.02436)
 * @returns {number} nivel de riesgo 1-5 (por defecto 1 si no matchea nada)
 */
export function nivelRiesgoDesdeTarifa(tarifaPorcentaje) {
  const tarifaDecimal = Number(tarifaPorcentaje) / 100;
  let mejorNivel = 1;
  let menorDiferencia = Infinity;
  for (const [nivel, tarifa] of Object.entries(TABLA_ARL)) {
    const diferencia = Math.abs(tarifa - tarifaDecimal);
    if (diferencia < menorDiferencia) {
      menorDiferencia = diferencia;
      mejorNivel = Number(nivel);
    }
  }
  return mejorNivel;
}

/**
 * Calcula el costo total de un empleado para la empresa, mes a mes.
 * @param {number} salario - salario base mensual
 * @param {number} riesgoNivel - nivel de riesgo ARL (1 a 5)
 * @param {number} bono - bonificación mensual adicional (opcional)
 * @returns {object} desglose completo del costo
 */
export function calcularCosto(salario, riesgoNivel = 1, bono = 0) {
  if (!salario) {
    return {
      auxT: 0, devengado: 0, prestaciones: 0, segSocial: 0,
      parafiscales: 0, costoMensual: 0, costoAnual: 0,
    };
  }

  const auxT = salario <= 2 * SMLV_2026 ? AUX_TRANSPORTE_2026 : 0;
  const devengado = salario + auxT + bono;

  // Prestaciones sociales
  const cesantias = devengado * 0.0833;
  const intCesantias = cesantias * 0.12;
  const prima = devengado * 0.0833;
  const vacaciones = salario * 0.0417;
  const prestaciones = cesantias + intCesantias + prima + vacaciones;

  // Seguridad social (aporte del empleador)
  const salud = salario * 0.085;
  const pension = salario * 0.12;
  const arl = salario * (TABLA_ARL[riesgoNivel] || TABLA_ARL[1]);
  const segSocial = salud + pension + arl;

  // Parafiscales (caja de compensación — 4% estándar)
  const parafiscales = salario * 0.04;

  const costoMensual = devengado + prestaciones + segSocial + parafiscales;

  return {
    auxT, devengado,
    cesantias, intCesantias, prima, vacaciones, prestaciones,
    salud, pension, arl, segSocial,
    parafiscales,
    costoMensual,
    costoAnual: costoMensual * 12,
  };
}

/**
 * Aplica el incremento de IPC de enero a un salario. Se usa cuando se
 * proyecta un periodo futuro que cruza el 1 de enero.
 * @param {number} salario
 * @returns {number} salario redondeado con el incremento aplicado
 */
export function aplicarIncrementoIPC(salario) {
  return Math.round(salario * (1 + IPC_2026));
}
