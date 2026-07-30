// ============================================================================
// 📄 Archivo: presupuestoController.js
// 📍 Ruta: src/controllers/presupuestoController.js
// ----------------------------------------------------------------------------
// ✅ Su función es orquestar las acciones del módulo de Presupuesto:
//   1️⃣ Registrar un nuevo empleado (crea la plaza + su asignación).
//   2️⃣ Registrar una salida (renuncia, despido, fin de contrato).
//   3️⃣ Registrar un cambio de cargo o un ajuste salarial.
//   4️⃣ Registrar un reemplazo (alguien nuevo ocupa una plaza vacante).
//   5️⃣ 🆕 Confirmar una importación de Excel: aplica en Firestore solo las
//        filas que el usuario aceptó en la pantalla de revisión, reusando
//        las mismas funciones de arriba (así el historial queda igual de
//        completo que si lo hubiera hecho a mano).
// ----------------------------------------------------------------------------
// 🔧 No calcula costos aquí — eso lo hace motorCostoNomina.js, que es puro
//    y se llama desde los componentes/hooks para pintar cifras. Este archivo
//    solo mueve datos entre la UI y Firestore.
// ============================================================================

import * as PlazasService from "../models/firebase/presupuestoPlazasService";

/**
 * Da de alta un empleado nuevo: crea la plaza (si no existía) y su asignación.
 * @param {object} datos - { empresaCodigo, cargo, centroCosto, ciudad, documento,
 *                            nombreCompleto, salarioBase, bono, contrato, riesgoArl,
 *                            fechaInicio, tipoIngreso, motivo, plazaId? }
 *   Si viene `plazaId`, se usa una plaza existente (caso "reemplazo" en una plaza
 *   vacante). Si no viene, se crea una plaza nueva.
 */
export async function registrarNuevoEmpleado(datos) {
  if (!datos.empresaCodigo || !datos.documento || !datos.nombreCompleto) {
    throw new Error("empresaCodigo, documento y nombreCompleto son requeridos");
  }

  let plazaId = datos.plazaId;
  if (!plazaId) {
    plazaId = await PlazasService.crearPlaza({
      empresaCodigo: datos.empresaCodigo,
      cargoBase: datos.cargo,
      centroCosto: datos.centroCosto,
      ciudad: datos.ciudad,
      esManual: datos.origen !== "importacion",
    });
  }

  const asignacionId = await PlazasService.crearAsignacion({
    plazaId,
    documento: datos.documento,
    nombreCompleto: datos.nombreCompleto,
    cargo: datos.cargo,
    salarioBase: datos.salarioBase,
    bono: datos.bono,
    contrato: datos.contrato,
    riesgoArl: datos.riesgoArl,
    fechaInicio: datos.fechaInicio,
    motivoInicio: datos.motivo,
    origen: datos.origen || "manual",
  });

  await PlazasService.registrarMovimiento({
    plazaId,
    tipo: datos.tipoIngreso || "nuevo_ingreso", // "nuevo_ingreso" | "plaza_nueva" | "reemplazo"
    motivo: datos.motivo,
    origen: datos.origen || "manual",
  });

  return { ok: true, plazaId, asignacionId };
}

/**
 * Registra la salida de quien ocupa hoy una plaza.
 * @param {string} plazaId
 * @param {{tipo:string, motivo:string, cerrarPlaza?:boolean}} datosSalida
 *   tipo: "renuncia" | "despido" | "fin_contrato"
 */
export async function registrarSalidaEmpleado(plazaId, datosSalida) {
  const asignacionActiva = await PlazasService.obtenerAsignacionActivaPorPlaza(plazaId);
  if (!asignacionActiva) {
    throw new Error("Esta plaza no tiene una asignación activa para cerrar");
  }

  await PlazasService.finalizarAsignacion(asignacionActiva.id, {
    tipo: datosSalida.tipo,
    motivo: datosSalida.motivo,
    fechaFin: datosSalida.fechaFin,
    cerrarPlaza: datosSalida.cerrarPlaza,
    origen: datosSalida.origen || "manual",
  });

  if (datosSalida.cerrarPlaza) {
    await PlazasService.registrarMovimiento({
      plazaId,
      tipo: "plaza_cerrada",
      motivo: datosSalida.motivo,
      origen: datosSalida.origen || "manual",
    });
  }

  return { ok: true };
}

/**
 * Registra un ascenso o cambio de cargo sobre quien ocupa hoy la plaza.
 * @param {string} plazaId
 * @param {{cargoNuevo?:string, salarioNuevo?:number, motivo:string}} datos
 */
export async function registrarCambioCargo(plazaId, datos) {
  const asignacionActiva = await PlazasService.obtenerAsignacionActivaPorPlaza(plazaId);
  if (!asignacionActiva) {
    throw new Error("Esta plaza no tiene una asignación activa para modificar");
  }
  await PlazasService.registrarAjuste(asignacionActiva.id, {
    tipo: "cambio_cargo",
    cargoNuevo: datos.cargoNuevo,
    salarioNuevo: datos.salarioNuevo,
    motivo: datos.motivo,
    origen: datos.origen || "manual",
  });
  return { ok: true };
}

/**
 * Registra una revisión salarial (sin cambio de cargo) sobre la asignación activa.
 * @param {string} plazaId
 * @param {{salarioNuevo:number, motivo:string}} datos
 */
export async function registrarAjusteSalarial(plazaId, datos) {
  const asignacionActiva = await PlazasService.obtenerAsignacionActivaPorPlaza(plazaId);
  if (!asignacionActiva) {
    throw new Error("Esta plaza no tiene una asignación activa para modificar");
  }
  await PlazasService.registrarAjuste(asignacionActiva.id, {
    tipo: "ajuste_salarial",
    salarioNuevo: datos.salarioNuevo,
    motivo: datos.motivo,
    origen: datos.origen || "manual",
  });
  return { ok: true };
}

/**
 * Ocupa una plaza vacante con una persona nueva (reemplazo tras una salida).
 * @param {string} plazaId
 * @param {object} datosEmpleado - mismos campos que registrarNuevoEmpleado (sin empresaCodigo/cargo/centro,
 *                                  que ya los tiene la plaza existente)
 */
export async function registrarReemplazo(plazaId, datosEmpleado) {
  const asignacionActiva = await PlazasService.obtenerAsignacionActivaPorPlaza(plazaId);
  if (asignacionActiva) {
    throw new Error("Esta plaza ya tiene una asignación activa — no se puede reemplazar sin cerrarla antes");
  }

  const asignacionId = await PlazasService.crearAsignacion({
    plazaId,
    documento: datosEmpleado.documento,
    nombreCompleto: datosEmpleado.nombreCompleto,
    cargo: datosEmpleado.cargo,
    salarioBase: datosEmpleado.salarioBase,
    bono: datosEmpleado.bono,
    contrato: datosEmpleado.contrato,
    riesgoArl: datosEmpleado.riesgoArl,
    fechaInicio: datosEmpleado.fechaInicio,
    motivoInicio: datosEmpleado.motivo,
    origen: datosEmpleado.origen || "manual",
  });

  await PlazasService.registrarMovimiento({
    plazaId,
    tipo: "reemplazo",
    motivo: datosEmpleado.motivo,
    origen: datosEmpleado.origen || "manual",
  });

  // 🆕 Si la plaza estaba marcada "cerrada", un reemplazo la reabre.
  await PlazasService.reabrirPlaza(plazaId);

  return { ok: true, asignacionId };
}

/**
 * Corrige datos básicos de una plaza/persona (nombre, centro, ciudad,
 * contrato, nivel de riesgo). No requiere motivo — es una corrección de
 * datos, no un movimiento de nómina.
 * @param {string} plazaId
 * @param {{nombreCompleto?, centroCosto?, ciudad?, contrato?, riesgoArl?}} campos
 */
export async function actualizarDatosBasicos(plazaId, campos) {
  await PlazasService.actualizarDatosBasicosPlaza(plazaId, campos);
  return { ok: true };
}

// ============================================================================
// 📥 IMPORTACIÓN DE EXCEL
// ============================================================================

/**
 * Aplica en Firestore las filas que el usuario aceptó en la pantalla de
 * revisión de la importación. Cada fila ya viene con su `clasificacion`
 * (puesta por presupuestoImportacionService.clasificarFilasImportadas).
 *
 * @param {string} empresaCodigo
 * @param {object[]} filasAceptadas - filas clasificadas, ya filtradas a las que
 *                                     el usuario dejó marcadas en la revisión
 * @returns {Promise<{creados:number, actualizados:number, retirados:number, errores:object[]}>}
 */
export async function confirmarImportacionExcel(empresaCodigo, filasAceptadas) {
  const resultado = { creados: 0, actualizados: 0, retirados: 0, errores: [] };

  for (const fila of filasAceptadas) {
    try {
      switch (fila.clasificacion) {
        case "nuevo_ingreso":
          await registrarNuevoEmpleado({
            empresaCodigo,
            documento: fila.documento,
            nombreCompleto: fila.nombreCompleto,
            cargo: fila.cargo,
            centroCosto: fila.centroCosto,
            ciudad: fila.ciudad,
            salarioBase: fila.salarioBase,
            contrato: fila.contrato,
            riesgoArl: fila.riesgoArl,
            fechaInicio: fila.fechaInicio,
            tipoIngreso: "nuevo_ingreso",
            motivo: "Importado desde Excel — nuevo ingreso detectado automáticamente.",
            origen: "importacion",
          });
          resultado.creados++;
          break;

        case "cambio_cargo":
          await registrarCambioCargo(fila.plazaId, {
            cargoNuevo: fila.cargo,
            salarioNuevo: fila.salarioBase,
            motivo: `Detectado por importación de Excel: cargo cambió de "${fila.cargoAnterior || "—"}" a "${fila.cargo}".`,
            origen: "importacion",
          });
          resultado.actualizados++;
          break;

        case "cambio_salario":
          await registrarAjusteSalarial(fila.plazaId, {
            salarioNuevo: fila.salarioBase,
            motivo: `Detectado por importación de Excel: salario cambió de ${fila.salarioAnterior} a ${fila.salarioBase}.`,
            origen: "importacion",
          });
          resultado.actualizados++;
          break;

        case "retiro":
          await registrarSalidaEmpleado(fila.plazaId, {
            tipo: "fin_contrato",
            motivo: fila.motivoFin || "Detectado por importación de Excel: retiro reportado en el archivo.",
            fechaFin: fila.fechaFin,
            origen: "importacion",
          });
          resultado.retirados++;
          break;

        case "sin_cambio":
        default:
          // Nada que escribir.
          break;
      }
    } catch (err) {
      resultado.errores.push({ documento: fila.documento, error: err.message });
    }
  }

  return resultado;
}
