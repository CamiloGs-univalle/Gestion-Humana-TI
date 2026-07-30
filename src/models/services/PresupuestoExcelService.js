// ============================================================================
// 📄 Archivo: PresupuestoExcelService.js
// 📍 Ruta: src/models/services/PresupuestoExcelService.js
// ----------------------------------------------------------------------------
// ✅ Su función es:
//   1️⃣ Leer el .xlsx que ella descarga cada mes de su sistema de nómina.
//   2️⃣ Reconocer cuál de los dos formatos es ("activo" o "planilla_if8006")
//      SIN que el usuario tenga que decirlo.
//   3️⃣ Mapear las columnas (que traen nombres distintos en cada formato) a
//      nuestro modelo interno común: documento, nombreCompleto, cargo,
//      centroCosto, ciudad, salarioBase, contrato, riesgoArl, fechaInicio,
//      fechaFin, motivoFin.
// ----------------------------------------------------------------------------
// 🔧 Requiere la librería `xlsx` (SheetJS) — no existía nada en el proyecto
//    para LEER Excel subido por el usuario (lo que ya había era para
//    ENVIAR datos a Google Sheets, un caso distinto). Agregar con:
//      npm install xlsx
// ============================================================================

import * as XLSX from "xlsx";
import { nivelRiesgoDesdeTarifa } from "../utils/motorCostoNomina";

// ----------------------------------------------------------------------------
// 🗺️ Mapas de columnas: nombre de columna en el Excel → campo interno.
//    Si el sistema de nómina cambia una columna, solo hay que tocar esto.
// ----------------------------------------------------------------------------

const COLUMNAS_ACTIVO = {
  documento: "NUMERO_DOCUMENTO",
  nombreCompleto: "NOMBRE",
  cargo: "CARGO",
  centroCosto: "CENTRO_COSTOS",
  ciudad: "CIUDAD_RECIDENCIA",
  salarioBase: "SALARIO",
  contrato: "TIPO_CONTRATO",
  fechaInicio: "FECHA_INGRESO",
  fechaFin: "FECHA_RETIRO",
  estadoOrigen: "ESTADO",
  empresaOrigen: "COMPAÑIA",
};

const COLUMNAS_PLANILLA = {
  documento: "NUMERO DE DOCUMENTO",
  nombreCompleto: "NOMBRE COMPLETO",
  cargo: "CARGO",
  centroCosto: "CENTRO DE COSTO",
  ciudad: "CIUDAD DE TRABAJO",
  salarioBase: "SUELDO",
  contrato: "TIPO DE CONTRATO",
  fechaInicio: "FECHA DE INGRESO",
  fechaFin: "FECHA DE RETIRO",
  motivoFin: "MOTIVO DE RETIRO",
  estadoOrigen: "ESTADO CONTRATO",
  empresaOrigen: "NOMBRE CLIENTE",
};

// ============================================================================
// 🔍 Detección de formato
// ============================================================================

/**
 * @param {any[][]} filasCrudas - resultado de sheet_to_json con header:1
 * @returns {"activo"|"planilla_if8006"|null}
 */
export function detectarFormato(filasCrudas) {
  if (!filasCrudas || filasCrudas.length === 0) return null;

  const primeraFila = (filasCrudas[0] || []).map((c) => String(c).trim());
  if (primeraFila.includes("NUMERO_DOCUMENTO") && primeraFila.includes("COMPAÑIA")) {
    return "activo";
  }

  // La planilla IF8006 trae 5 filas de metadata antes del encabezado real,
  // así que buscamos la columna "SUELDO" en cualquiera de las primeras filas.
  const tieneFilaSueldo = filasCrudas
    .slice(0, 15)
    .some((fila) => fila.some((c) => String(c).trim().toUpperCase() === "SUELDO"));
  if (tieneFilaSueldo) return "planilla_if8006";

  return null;
}

// ============================================================================
// 🧱 Utilidades de bajo nivel
// ============================================================================

function filaAObjeto(headers, filaArray) {
  const obj = {};
  headers.forEach((h, i) => {
    obj[String(h).trim()] = filaArray[i];
  });
  return obj;
}

function filaTieneDatos(fila) {
  return fila.some((c) => c !== "" && c != null);
}

/**
 * Convierte una fecha que puede venir como objeto Date (Excel con formato
 * de fecha) o como texto "DD/MM/YYYY" (formato "activo") a "YYYY-MM-DD".
 */
export function normalizarFecha(valor) {
  if (!valor) return null;
  if (valor instanceof Date) {
    if (isNaN(valor.getTime())) return null;
    return valor.toISOString().slice(0, 10);
  }
  const texto = String(valor).trim();
  if (!texto) return null;

  const matchDDMMYYYY = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (matchDDMMYYYY) {
    const [, dd, mm, yyyy] = matchDDMMYYYY;
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }

  const fecha = new Date(texto);
  if (!isNaN(fecha.getTime())) return fecha.toISOString().slice(0, 10);
  return null;
}

function mapearObjeto(objetoCrudo, mapaColumnas) {
  const resultado = {};
  for (const [campoInterno, nombreColumna] of Object.entries(mapaColumnas)) {
    resultado[campoInterno] = objetoCrudo[nombreColumna];
  }
  return resultado;
}

// ============================================================================
// 🧩 Mapeo por formato
// ============================================================================

function mapearFormatoActivo(filasCrudas) {
  const headers = filasCrudas[0].map((h) => String(h).trim());
  const filasDatos = filasCrudas.slice(1).filter(filaTieneDatos);

  return filasDatos
    .map((fila) => filaAObjeto(headers, fila))
    .map((obj) => {
      const mapeado = mapearObjeto(obj, COLUMNAS_ACTIVO);
      mapeado.riesgoArl = Number(obj["NIVEL_RIESGO"]) || 1;
      return mapeado;
    })
    .map((f) => normalizarCamposComunes(f))
    .filter((f) => f.documento);
}

function mapearFormatoPlanilla(filasCrudas) {
  const indiceHeader = filasCrudas.findIndex((fila) =>
    fila.some((c) => String(c).trim().toUpperCase() === "SUELDO")
  );
  if (indiceHeader < 0) {
    throw new Error('No encontré la fila de encabezados (buscando la columna "SUELDO").');
  }
  const headers = filasCrudas[indiceHeader].map((h) => String(h).trim());
  const filasDatos = filasCrudas.slice(indiceHeader + 1).filter(filaTieneDatos);

  return filasDatos
    .map((fila) => filaAObjeto(headers, fila))
    .map((obj) => {
      const mapeado = mapearObjeto(obj, COLUMNAS_PLANILLA);
      mapeado.riesgoArl = nivelRiesgoDesdeTarifa(obj["TARIFA %ARL"]);
      return mapeado;
    })
    .map((f) => normalizarCamposComunes(f))
    .filter((f) => f.documento);
}

function normalizarCamposComunes(fila, extra = {}) {
  return {
    documento: String(fila.documento ?? "").trim(),
    nombreCompleto: String(fila.nombreCompleto ?? "").trim().toUpperCase(),
    cargo: String(fila.cargo ?? "").trim().toUpperCase(),
    centroCosto: String(fila.centroCosto ?? "").trim().toUpperCase(),
    ciudad: String(fila.ciudad ?? "").trim().toUpperCase(),
    salarioBase: Number(fila.salarioBase) || 0,
    contrato: String(fila.contrato ?? "").trim().toUpperCase(),
    riesgoArl: Number(fila.riesgoArl) || 1, // 🔧 antes se perdía para el formato "planilla"
    fechaInicio: normalizarFecha(fila.fechaInicio),
    fechaFin: normalizarFecha(fila.fechaFin),
    motivoFin: fila.motivoFin ? String(fila.motivoFin).trim() : "",
    estadoOrigen: String(fila.estadoOrigen ?? "").trim().toUpperCase(),
    empresaOrigen: String(fila.empresaOrigen ?? "").trim(),
    ...extra,
  };
}

// ============================================================================
// 🚀 Función principal — la que se llama desde la UI
// ============================================================================

/**
 * Lee y parsea el archivo Excel que el usuario subió.
 * @param {File} archivo
 * @returns {Promise<{formato:string, filas:object[]}>}
 */
export async function parsearArchivoExcel(archivo) {
  const buffer = await archivo.arrayBuffer();
  const libro = XLSX.read(buffer, { type: "array", cellDates: true });
  const hoja = libro.Sheets[libro.SheetNames[0]];
  const filasCrudas = XLSX.utils.sheet_to_json(hoja, { header: 1, defval: "" });

  const formato = detectarFormato(filasCrudas);
  if (!formato) {
    throw new Error(
      "No reconozco el formato de este archivo. Debe ser el export de \"activos\" o la Planilla de Ingreso de Personal (IF8006)."
    );
  }

  const filas =
    formato === "activo" ? mapearFormatoActivo(filasCrudas) : mapearFormatoPlanilla(filasCrudas);

  if (filas.length === 0) {
    throw new Error("El archivo se leyó pero no tiene filas con datos (¿archivo vacío?).");
  }

  return { formato, filas };
}
