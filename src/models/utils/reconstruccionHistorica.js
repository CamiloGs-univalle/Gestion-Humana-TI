// ============================================================================
// 📄 Archivo: reconstruccionHistorica.js
// 📍 Ruta: src/models/utils/reconstruccionHistorica.js
// ----------------------------------------------------------------------------
// ✅ Su función es reconstruir "cómo se veía el presupuesto en un mes X",
//    a partir de lo que ya está guardado en Firestore (asignaciones con su
//    fechaInicio/fechaFin, y sus ajustes con periodo). Esto es lo que le
//    permite al Dashboard, Comparativo y Línea de tiempo tener un selector
//    de periodo igual al del mock, pero sobre datos reales en vez de una
//    cuadrícula fija de 24 meses simulados.
// ----------------------------------------------------------------------------
// 🔧 Es una función PURA — recibe el historial ya cargado desde Firestore
//    (obtenerHistorialCompletoEmpresa) y no hace ninguna llamada a red.
//    Así se puede probar con datos sueltos.
// ============================================================================

/** Último día del mes de un periodo "YYYY-MM", como "YYYY-MM-DD". */
function finDePeriodo(periodo) {
  const [y, m] = periodo.split("-").map(Number);
  return new Date(y, m, 0).toISOString().slice(0, 10);
}

/**
 * Genera la lista de periodos "YYYY-MM" entre dos fechas, inclusive.
 * @param {string} fechaMin - "YYYY-MM-DD" o "YYYY-MM"
 * @param {string} fechaMax - "YYYY-MM-DD" o "YYYY-MM"
 */
export function generarRangoMeses(fechaMin, fechaMax) {
  if (!fechaMin || !fechaMax) return [];
  const [y1, m1] = fechaMin.slice(0, 7).split("-").map(Number);
  const [y2, m2] = fechaMax.slice(0, 7).split("-").map(Number);
  const meses = [];
  let y = y1, m = m1;
  while (y < y2 || (y === y2 && m <= m2)) {
    meses.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return meses;
}

/**
 * A partir del historial completo de una empresa, calcula el rango de meses
 * a mostrar: desde el primer ingreso registrado hasta el mes actual.
 * @param {Array<{asignaciones:object[]}>} historialCompleto
 */
export function calcularRangoDisponible(historialCompleto) {
  const fechas = historialCompleto
    .flatMap((h) => h.asignaciones.map((a) => a.fechaInicio))
    .filter(Boolean);
  const hoy = new Date().toISOString().slice(0, 10);
  if (fechas.length === 0) return generarRangoMeses(hoy, hoy);
  const minFecha = fechas.reduce((a, b) => (a < b ? a : b));
  return generarRangoMeses(minFecha, hoy);
}

/**
 * Reconstruye el estado de UNA plaza en un periodo puntual.
 * @param {{plaza:object, asignaciones:object[]}} plazaConHistorial
 * @param {string} periodo - "YYYY-MM"
 * @returns {object} snapshot con la misma forma que usa el resto del módulo:
 *   { estado: "ocupada"|"vacante"|"cerrada"|"noexiste", empleado, cargo,
 *     salarioBase, bono, riesgoArl, contrato, asignacionId }
 */
export function construirEstadoPlazaEnPeriodo(plazaConHistorial, periodo) {
  const fin = finDePeriodo(periodo);
  const { plaza, asignaciones } = plazaConHistorial;

  if (asignaciones.length === 0) return { estado: "noexiste" };
  const primeraEntrada = asignaciones[0].fechaInicio;
  if (fin < primeraEntrada) return { estado: "noexiste" };

  // ¿Hay una asignación vigente en este periodo? (empezó antes o durante el
  // periodo, y no había terminado todavía al cierre del periodo)
  const activaEnPeriodo = asignaciones.find(
    (a) => a.fechaInicio <= fin && (!a.fechaFin || a.fechaFin >= fin || a.fechaFin.slice(0, 7) === periodo)
  );

  if (activaEnPeriodo) {
    // Aplicamos los ajustes de esta asignación que ya habían ocurrido para
    // este periodo (en orden), para saber el cargo/salario "vigentes" ese mes.
    let cargo = activaEnPeriodo.cargo;
    let salarioBase = activaEnPeriodo.salarioBase;
    let bono = activaEnPeriodo.bono;
    (activaEnPeriodo.ajustes || [])
      .filter((adj) => adj.periodo <= periodo)
      .sort((a, b) => a.periodo.localeCompare(b.periodo))
      .forEach((adj) => {
        if (adj.cargoNuevo) cargo = adj.cargoNuevo;
        if (adj.salarioNuevo != null) salarioBase = adj.salarioNuevo;
      });

    return {
      estado: "ocupada",
      empleado: activaEnPeriodo.nombreCompleto,
      cargo,
      salarioBase,
      bono,
      riesgoArl: activaEnPeriodo.riesgoArl,
      contrato: activaEnPeriodo.contrato,
      asignacionId: activaEnPeriodo.id,
    };
  }

  // No hay asignación activa este mes: ¿la plaza ya tuvo a alguien antes?
  // Si sí, está vacante (o cerrada, si esa es la marca actual de la plaza —
  // usamos el estado ACTUAL de la plaza como mejor aproximación para el
  // pasado también, ya que no guardamos "desde cuándo" quedó cerrada).
  const yaTuvoAlguienAntes = asignaciones.some((a) => a.fechaInicio <= fin);
  if (yaTuvoAlguienAntes) {
    return { estado: plaza.estadoPlaza === "cerrada" ? "cerrada" : "vacante" };
  }
  return { estado: "noexiste" };
}

/**
 * Reconstruye el estado de TODAS las plazas de una empresa en un periodo.
 * @param {Array<{plaza:object, asignaciones:object[]}>} historialCompleto
 * @param {string} periodo
 * @returns {Array<{plaza:object, snapshot:object}>}
 */
export function construirEstadoEmpresaEnPeriodo(historialCompleto, periodo) {
  return historialCompleto.map((h) => ({
    plaza: h.plaza,
    snapshot: construirEstadoPlazaEnPeriodo(h, periodo),
  }));
}
