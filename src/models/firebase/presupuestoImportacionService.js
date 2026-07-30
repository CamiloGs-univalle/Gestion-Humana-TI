// ============================================================================
// 📄 Archivo: presupuestoImportacionService.js
// 📍 Ruta: src/models/firebase/presupuestoImportacionService.js
// ----------------------------------------------------------------------------
// ✅ Su función es:
//   1️⃣ Traer las plazas + asignaciones activas de la empresa (una sola vez).
//   2️⃣ Cruzar cada fila del Excel importado contra eso, por `documento` (cédula).
//   3️⃣ Clasificar cada fila: nuevo_ingreso | sin_cambio | cambio_cargo |
//      cambio_salario | retiro.
//   4️⃣ Avisar si alguien que estaba activo NO aparece en el archivo nuevo
//      (posible salida que el archivo no reporta con fecha exacta).
// ----------------------------------------------------------------------------
// 🔧 Esto es SOLO LECTURA — no escribe nada en Firestore. La escritura
//    ocurre después, cuando el usuario confirma, vía
//    presupuestoController.confirmarImportacionExcel().
// ============================================================================

import * as PlazasService from "./presupuestoPlazasService";

/**
 * @param {string} empresaCodigo
 * @param {object[]} filasMapeadas - salida de PresupuestoExcelService.parsearArchivoExcel().filas
 * @returns {Promise<{
 *   filasClasificadas: object[],
 *   noEncontrados: object[],
 *   resumen: Record<string, number>
 * }>}
 */
export async function clasificarFilasImportadas(empresaCodigo, filasMapeadas) {
  const plazas = await PlazasService.obtenerPlazasPorEmpresa(empresaCodigo);

  const asignacionesActivas = (
    await Promise.all(
      plazas.map(async (plaza) => {
        const asignacion = await PlazasService.obtenerAsignacionActivaPorPlaza(plaza.id);
        return asignacion ? { ...asignacion, plaza } : null;
      })
    )
  ).filter(Boolean);

  const porDocumento = new Map(asignacionesActivas.map((a) => [a.documento, a]));
  const documentosEnArchivo = new Set(filasMapeadas.map((f) => f.documento));

  const filasClasificadas = filasMapeadas.map((fila) => {
    const existente = porDocumento.get(fila.documento);

    if (!existente) {
      return { ...fila, clasificacion: "nuevo_ingreso", plazaId: null, asignacionId: null };
    }

    if (fila.fechaFin) {
      return {
        ...fila,
        clasificacion: "retiro",
        plazaId: existente.plazaId,
        asignacionId: existente.id,
        salarioAnterior: existente.salarioBase,
      };
    }

    const cambioCargo = existente.cargo !== fila.cargo && fila.cargo;
    const cambioSalario = Number(existente.salarioBase) !== Number(fila.salarioBase);

    if (cambioCargo) {
      return {
        ...fila,
        clasificacion: "cambio_cargo",
        plazaId: existente.plazaId,
        asignacionId: existente.id,
        cargoAnterior: existente.cargo,
        salarioAnterior: existente.salarioBase,
      };
    }
    if (cambioSalario) {
      return {
        ...fila,
        clasificacion: "cambio_salario",
        plazaId: existente.plazaId,
        asignacionId: existente.id,
        salarioAnterior: existente.salarioBase,
      };
    }
    return {
      ...fila,
      clasificacion: "sin_cambio",
      plazaId: existente.plazaId,
      asignacionId: existente.id,
    };
  });

  const noEncontrados = asignacionesActivas
    .filter((a) => !documentosEnArchivo.has(a.documento))
    .map((a) => ({
      documento: a.documento,
      nombreCompleto: a.nombreCompleto,
      cargo: a.cargo,
      plazaId: a.plazaId,
      asignacionId: a.id,
    }));

  const resumen = filasClasificadas.reduce((acc, f) => {
    acc[f.clasificacion] = (acc[f.clasificacion] || 0) + 1;
    return acc;
  }, {});
  resumen.no_encontrado = noEncontrados.length;

  return { filasClasificadas, noEncontrados, resumen };
}
