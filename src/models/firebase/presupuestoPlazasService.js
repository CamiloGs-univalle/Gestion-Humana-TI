// ============================================================================
// 📄 Archivo: presupuestoPlazasService.js
// 📍 Ruta: src/models/firebase/presupuestoPlazasService.js
// ----------------------------------------------------------------------------
// ✅ Su función es:
//   1️⃣ Leer/escribir las "plazas" del módulo de Presupuesto en Firestore.
//   2️⃣ Una "plaza" es el cargo (ej. "ANALISTA DE NÓMINA" en "DIR. OPERACIÓN").
//      La persona que la ocupa vive en una "asignación" aparte, para poder
//      guardar historial cuando alguien renuncia y entra otra persona.
//   3️⃣ Los "ajustes" (ascenso, revisión salarial) y "movimientos" (log para
//      el dashboard) también se manejan aquí.
// ----------------------------------------------------------------------------
// 🔧 Nomenclatura: todas las colecciones llevan el prefijo "presupuesto_" para
//    no chocar con asignacionesService.js/equiposService.js — esas son de
//    inventario de equipos TI, un dominio totalmente distinto.
// ============================================================================

import {
  collection, doc, addDoc, getDoc, getDocs, updateDoc,
  query, where, orderBy, serverTimestamp, onSnapshot,
} from "firebase/firestore";
import { db } from "./firebase";

const COL_PLAZAS = "presupuesto_plazas";
const COL_ASIGNACIONES = "presupuesto_asignaciones";
const COL_AJUSTES = "presupuesto_ajustes";
const COL_MOVIMIENTOS = "presupuesto_movimientos";

// ============================================================================
// 🏢 PLAZAS
// ============================================================================

/**
 * Crea una plaza nueva (un cargo dentro de un centro de costo).
 * @param {{empresaCodigo:string, cargoBase:string, centroCosto:string, ciudad:string, esManual?:boolean}} datos
 * @returns {Promise<string>} id de la plaza creada
 */
export async function crearPlaza(datos) {
  if (!datos.empresaCodigo || !datos.cargoBase) {
    throw new Error("empresaCodigo y cargoBase son requeridos para crear una plaza");
  }
  const ref = await addDoc(collection(db, COL_PLAZAS), {
    empresaCodigo: datos.empresaCodigo,
    cargoBase: datos.cargoBase,
    centroCosto: datos.centroCosto || "",
    ciudad: datos.ciudad || "",
    esManual: datos.esManual ?? true,
    creadoEn: serverTimestamp(),
  });
  return ref.id;
}

/**
 * Trae todas las plazas de una empresa (sin filtrar por periodo — el
 * periodo se resuelve mirando las asignaciones/ajustes de cada una).
 * @param {string} empresaCodigo
 */
export async function obtenerPlazasPorEmpresa(empresaCodigo) {
  const q = query(collection(db, COL_PLAZAS), where("empresaCodigo", "==", empresaCodigo));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Versión en tiempo real de obtenerPlazasPorEmpresa, para usar desde el hook.
 * @param {string} empresaCodigo
 * @param {(plazas: object[]) => void} onCambio
 * @returns {() => void} función para cancelar la suscripción
 */
export function suscribirsePlazasPorEmpresa(empresaCodigo, onCambio) {
  const q = query(collection(db, COL_PLAZAS), where("empresaCodigo", "==", empresaCodigo));
  return onSnapshot(q, (snapshot) => {
    onCambio(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

// ============================================================================
// 👤 ASIGNACIONES (quién ocupa la plaza, y desde/hasta cuándo)
// ============================================================================

/**
 * Crea la asignación de una persona a una plaza (nuevo ingreso, reemplazo,
 * o plaza nueva — la diferencia la da el llamador vía `motivoInicio`).
 * @param {object} datos
 */
export async function crearAsignacion(datos) {
  if (!datos.plazaId || !datos.documento || !datos.nombreCompleto) {
    throw new Error("plazaId, documento y nombreCompleto son requeridos");
  }
  const ref = await addDoc(collection(db, COL_ASIGNACIONES), {
    plazaId: datos.plazaId,
    documento: String(datos.documento).trim(),
    nombreCompleto: datos.nombreCompleto.toUpperCase(),
    cargo: datos.cargo || "",
    salarioBase: Number(datos.salarioBase) || 0,
    bono: Number(datos.bono) || 0,
    contrato: datos.contrato || "",
    riesgoArl: Number(datos.riesgoArl) || 1,
    fechaInicio: datos.fechaInicio || new Date().toISOString().slice(0, 10),
    fechaFin: null,
    motivoInicio: datos.motivoInicio || "",
    origen: datos.origen || "manual",
    creadoEn: serverTimestamp(),
  });
  return ref.id;
}

/**
 * Trae la asignación ACTIVA de una plaza (fechaFin == null).
 * Si hay más de una activa (no debería pasar), devuelve la primera.
 * @param {string} plazaId
 */
export async function obtenerAsignacionActivaPorPlaza(plazaId) {
  const q = query(
    collection(db, COL_ASIGNACIONES),
    where("plazaId", "==", plazaId),
    where("fechaFin", "==", null)
  );
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  const d = snapshot.docs[0];
  return { id: d.id, ...d.data() };
}

/**
 * Trae TODAS las asignaciones históricas de una plaza (para la línea de
 * tiempo / historial completo).
 * @param {string} plazaId
 */
export async function obtenerHistorialAsignaciones(plazaId) {
  const q = query(
    collection(db, COL_ASIGNACIONES),
    where("plazaId", "==", plazaId),
    orderBy("fechaInicio", "asc")
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Cierra una asignación activa: renuncia, despido o fin de contrato.
 * @param {string} asignacionId
 * @param {{tipo:string, motivo:string, fechaFin:string}} datosSalida
 */
export async function finalizarAsignacion(asignacionId, datosSalida) {
  if (!asignacionId) throw new Error("asignacionId requerido");
  const ref = doc(db, COL_ASIGNACIONES, asignacionId);
  await updateDoc(ref, {
    fechaFin: datosSalida.fechaFin || new Date().toISOString().slice(0, 10),
    motivoFin: datosSalida.motivo || "",
    tipoFin: datosSalida.tipo || "", // 🆕 "renuncia" | "despido" | "fin_contrato" — para el Gantt/detección
  });
  const plazaId = (await getDoc(ref)).data().plazaId;

  await registrarMovimiento({
    plazaId,
    tipo: datosSalida.tipo, // "renuncia" | "despido" | "fin_contrato"
    motivo: datosSalida.motivo || "",
    origen: datosSalida.origen || "manual",
  });

  // 🆕 Si se marcó "cerrar la plaza", queda un estado consultable (no solo un
  // evento en el log) para que el Gantt/Dashboard sepan mostrar "CERRADA".
  if (datosSalida.cerrarPlaza) {
    await updateDoc(doc(db, COL_PLAZAS, plazaId), { estadoPlaza: "cerrada" });
  }
}

// ============================================================================
// 📈 AJUSTES (cambio de cargo, ajuste salarial — con fecha y motivo)
// ============================================================================

/**
 * Registra un ajuste sobre una asignación activa (ascenso o revisión
 * salarial). No cierra la asignación, solo la modifica hacia adelante.
 * @param {string} asignacionId
 * @param {{tipo:string, cargoNuevo?:string, salarioNuevo?:number, motivo:string}} datosAjuste
 */
export async function registrarAjuste(asignacionId, datosAjuste) {
  if (!asignacionId || !datosAjuste.motivo) {
    throw new Error("asignacionId y motivo son requeridos para registrar un ajuste");
  }

  const asignacionRef = doc(db, COL_ASIGNACIONES, asignacionId);
  const actualizacion = {};
  if (datosAjuste.cargoNuevo) actualizacion.cargo = datosAjuste.cargoNuevo;
  if (datosAjuste.salarioNuevo != null) actualizacion.salarioBase = Number(datosAjuste.salarioNuevo);
  if (Object.keys(actualizacion).length > 0) {
    await updateDoc(asignacionRef, actualizacion);
  }

  const asignacionSnap = await getDoc(asignacionRef);

  await addDoc(collection(db, COL_AJUSTES), {
    asignacionId,
    periodo: datosAjuste.periodo || new Date().toISOString().slice(0, 7),
    tipo: datosAjuste.tipo, // "cambio_cargo" | "ajuste_salarial"
    cargoNuevo: datosAjuste.cargoNuevo || null,
    salarioNuevo: datosAjuste.salarioNuevo ?? null,
    motivo: datosAjuste.motivo,
    origen: datosAjuste.origen || "manual",
    creadoEn: serverTimestamp(),
  });

  await registrarMovimiento({
    plazaId: asignacionSnap.data().plazaId,
    tipo: datosAjuste.tipo,
    motivo: datosAjuste.motivo,
    origen: datosAjuste.origen || "manual",
  });
}

// ============================================================================
// 🗒️ MOVIMIENTOS (log plano para el dashboard/comparativo)
// ============================================================================

/**
 * Registra un evento en el log de movimientos. La llaman internamente
 * finalizarAsignacion/registrarAjuste — normalmente no hace falta llamarla
 * directo, salvo para "nuevo_ingreso" y "reemplazo" que se registran desde
 * el controller justo después de crearAsignacion().
 * @param {{plazaId:string, tipo:string, motivo?:string, origen?:string}} datos
 */
export async function registrarMovimiento(datos) {
  if (!datos.plazaId || !datos.tipo) {
    throw new Error("plazaId y tipo son requeridos para registrar un movimiento");
  }
  await addDoc(collection(db, COL_MOVIMIENTOS), {
    plazaId: datos.plazaId,
    periodo: datos.periodo || new Date().toISOString().slice(0, 7), // "2026-08"
    tipo: datos.tipo,
    motivo: datos.motivo || "",
    origen: datos.origen || "manual",
    creadoEn: serverTimestamp(),
  });
}

/**
 * Quita la marca de "cerrada" de una plaza (se llama al registrar un reemplazo).
 * @param {string} plazaId
 */
export async function reabrirPlaza(plazaId) {
  await updateDoc(doc(db, COL_PLAZAS, plazaId), { estadoPlaza: "activa" });
}

/**
 * Trae el historial completo (asignaciones + sus ajustes) de TODAS las
 * plazas de una empresa de una sola vez. Pensado para reconstruir el estado
 * histórico (Dashboard/Comparativo/Línea de tiempo con periodo elegible).
 * @param {string} empresaCodigo
 * @returns {Promise<Array<{plaza:object, asignaciones:object[]}>>}
 */
export async function obtenerHistorialCompletoEmpresa(empresaCodigo) {
  const plazas = await obtenerPlazasPorEmpresa(empresaCodigo);
  return Promise.all(
    plazas.map(async (plaza) => {
      const asignaciones = await obtenerHistorialAsignaciones(plaza.id);
      const asignacionesConAjustes = await Promise.all(
        asignaciones.map(async (a) => ({ ...a, ajustes: await obtenerAjustesPorAsignacion(a.id) }))
      );
      return { plaza, asignaciones: asignacionesConAjustes };
    })
  );
}
export async function obtenerAjustesPorAsignacion(asignacionId) {
  const q = query(
    collection(db, COL_AJUSTES),
    where("asignacionId", "==", asignacionId),
    orderBy("periodo", "asc")
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Trae todos los movimientos registrados para una plaza puntual (para su
 * historial completo), ordenados por periodo.
 * @param {string} plazaId
 */
export async function obtenerMovimientosPorPlaza(plazaId) {
  const q = query(
    collection(db, COL_MOVIMIENTOS),
    where("plazaId", "==", plazaId),
    orderBy("periodo", "asc")
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Arma el historial completo y ordenado cronológicamente de una plaza:
 * cada asignación (quién la ocupó y cuándo) con sus ajustes intercalados,
 * más los movimientos (entradas/salidas) para no perder el motivo.
 * Pensado para la "Línea de tiempo de plazas".
 * @param {string} plazaId
 */
export async function obtenerHistorialPlaza(plazaId) {
  const asignaciones = await obtenerHistorialAsignaciones(plazaId);
  const movimientos = await obtenerMovimientosPorPlaza(plazaId);

  const asignacionesConAjustes = await Promise.all(
    asignaciones.map(async (a) => ({
      ...a,
      ajustes: await obtenerAjustesPorAsignacion(a.id),
    }))
  );

  // Combinamos todo en una sola línea de tiempo ordenada por fecha.
  const eventos = [];
  asignacionesConAjustes.forEach((a) => {
    eventos.push({
      tipo: "inicio_asignacion",
      fecha: a.fechaInicio,
      detalle: `${a.nombreCompleto} — ${a.cargo} — $${Number(a.salarioBase).toLocaleString("es-CO")}/mes`,
      motivo: a.motivoInicio,
      origen: a.origen,
    });
    a.ajustes.forEach((adj) => {
      eventos.push({
        tipo: adj.tipo,
        fecha: adj.periodo,
        detalle:
          adj.tipo === "cambio_cargo"
            ? `Cambio de cargo${adj.cargoNuevo ? ` a "${adj.cargoNuevo}"` : ""}${adj.salarioNuevo ? ` — nuevo salario $${Number(adj.salarioNuevo).toLocaleString("es-CO")}` : ""}`
            : `Ajuste salarial — nuevo salario $${Number(adj.salarioNuevo).toLocaleString("es-CO")}`,
        motivo: adj.motivo,
        origen: adj.origen,
      });
    });
    if (a.fechaFin) {
      eventos.push({
        tipo: "fin_asignacion",
        fecha: a.fechaFin,
        detalle: `${a.nombreCompleto} deja la plaza`,
        motivo: a.motivoFin,
        origen: a.origen,
      });
    }
  });

  eventos.sort((e1, e2) => String(e1.fecha).localeCompare(String(e2.fecha)));
  return { asignaciones: asignacionesConAjustes, movimientos, eventos };
}

/**
 * Trae los movimientos de un conjunto de plazas (normalmente todas las de
 * una empresa) entre dos periodos "YYYY-MM" (inclusive). Pensado para el
 * Comparativo. Firestore permite hasta 30 valores en un "in" — si la empresa
 * llega a tener más de 30 plazas, esto se puede paginar más adelante.
 * @param {string[]} plazaIds
 * @param {string} periodoInicio - "YYYY-MM"
 * @param {string} periodoFin - "YYYY-MM"
 */
export async function obtenerMovimientosEntrePeriodos(plazaIds, periodoInicio, periodoFin) {
  if (!plazaIds.length) return [];
  const grupos = [];
  for (let i = 0; i < plazaIds.length; i += 30) grupos.push(plazaIds.slice(i, i + 30));

  const resultadosPorGrupo = await Promise.all(
    grupos.map(async (grupo) => {
      const q = query(
        collection(db, COL_MOVIMIENTOS),
        where("plazaId", "in", grupo),
        where("periodo", ">=", periodoInicio),
        where("periodo", "<=", periodoFin),
        orderBy("periodo", "asc")
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    })
  );

  return resultadosPorGrupo.flat().sort((a, b) => a.periodo.localeCompare(b.periodo));
}
 /* hoy. `centroCosto`/`ciudad`/`contrato`/`riesgoArl` viven en la plaza o en
 * la asignación activa según corresponda — esta función decide dónde va cada uno.
 * @param {string} plazaId
 * @param {{nombreCompleto?, centroCosto?, ciudad?, contrato?, riesgoArl?}} campos
 */
export async function actualizarDatosBasicosPlaza(plazaId, campos) {
  const actualizacionesPlaza = {};
  if (campos.centroCosto) actualizacionesPlaza.centroCosto = campos.centroCosto;
  if (campos.ciudad) actualizacionesPlaza.ciudad = campos.ciudad;
  if (Object.keys(actualizacionesPlaza).length > 0) {
    await updateDoc(doc(db, COL_PLAZAS, plazaId), actualizacionesPlaza);
  }

  const asignacionActiva = await obtenerAsignacionActivaPorPlaza(plazaId);
  if (asignacionActiva) {
    const actualizacionesAsignacion = {};
    if (campos.nombreCompleto) actualizacionesAsignacion.nombreCompleto = campos.nombreCompleto.toUpperCase();
    if (campos.contrato) actualizacionesAsignacion.contrato = campos.contrato;
    if (campos.riesgoArl) actualizacionesAsignacion.riesgoArl = Number(campos.riesgoArl);
    if (Object.keys(actualizacionesAsignacion).length > 0) {
      await updateDoc(doc(db, COL_ASIGNACIONES, asignacionActiva.id), actualizacionesAsignacion);
    }
  }
}
