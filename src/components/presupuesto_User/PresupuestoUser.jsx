// ============================================================================
// 📄 Archivo: PresupuestoUser.jsx
// 📍 Ruta: src/components/presupuesto_User/PresupuestoUser.jsx
// ----------------------------------------------------------------------------
// ✅ Su función es:
//   1️⃣ Contenedor principal del módulo — selector de empresa + pestañas.
//   2️⃣ Aplicar el tema de color corporativo al cambiar de empresa.
//   3️⃣ Dashboard conectado a Firestore (KPIs reales).
//   4️⃣ 🆕 Importar Excel: subir → parsear → clasificar → revisar → confirmar.
//      Las demás pestañas (Personas, Centros, Plazas, Comparativo, Simulador,
//      Reporte) siguen pendientes para la siguiente vuelta.
// ----------------------------------------------------------------------------
// 🔧 Se monta desde Home.jsx igual que UsuariosActivos/InventarioEquipos,
//    detrás del allowlist `superAdmin` (ver integración en Home.jsx).
// ============================================================================

import { useState, useEffect, useMemo } from "react";
import {
  EMPRESA_POR_DEFECTO,
  EMPRESAS_CONFIG,
  aplicarTemaEmpresa,
} from "./constants/empresasConfig";
import { usePresupuestoPlazas } from "../../models/hooks/usePresupuestoPlazas";
import { useHistorialEmpresa } from "../../models/hooks/useHistorialEmpresa";
import { calcularCosto } from "../../models/utils/motorCostoNomina";
import { parsearArchivoExcel } from "../../models/services/PresupuestoExcelService";
import { clasificarFilasImportadas } from "../../models/firebase/presupuestoImportacionService";
import { confirmarImportacionExcel } from "../../controllers/presupuestoController";
import SelectorEmpresa from "./subcomponents/SelectorEmpresa";
import DropzoneExcel from "./subcomponents/ImportarExcel/DropzoneExcel";
import TablaRevisionImportacion from "./subcomponents/ImportarExcel/TablaRevisionImportacion";
import VistaDashboard from "./subcomponents/Dashboard/VistaDashboard";
import VistaPersonas from "./subcomponents/Personas/VistaPersonas";
import VistaCentrosCosto from "./subcomponents/CentrosCosto/VistaCentrosCosto";
import VistaPlazas from "./subcomponents/Plazas/VistaPlazas";
import VistaComparativo from "./subcomponents/Comparativo/VistaComparativo";
import VistaSimulador from "./subcomponents/Simulador/VistaSimulador";
import VistaReporte from "./subcomponents/Reporte/VistaReporte";
import "./PresupuestoUser.css";
import "./styles/presupuesto.css";
import "./styles/tarjetas.css";
import "./styles/tablas.css";

const TABS = [
  { id: "dashboard", label: "Dashboard", subtitulo: "Vista ejecutiva del presupuesto por periodo, con histórico." },
  { id: "personas", label: "Presupuesto por persona", subtitulo: "Clic en una fila para ver el detalle y registrar movimientos." },
  { id: "centros", label: "Por centro de costo", subtitulo: "Distribución del presupuesto actual entre centros de costo." },
  { id: "plazas", label: "Línea de tiempo de plazas", subtitulo: "Historia completa de cada plaza, mes a mes." },
  { id: "comparativo", label: "Comparativo", subtitulo: "Compara cualquier par de periodos y detecta qué cambió." },
  { id: "simulador", label: "Simulador de contratación", subtitulo: "Calcula el impacto de un cargo hipotético antes de aprobarlo." },
  { id: "reporte", label: "Reporte ejecutivo", subtitulo: "Generado a partir del último escenario del simulador." },
  { id: "importar", label: "Importar Excel", subtitulo: "Sube el archivo mensual y deja que el sistema detecte los cambios." },
];

const ESTADO_IMPORTACION_INICIAL = {
  cargando: false,
  error: null,
  formato: null,
  nombreArchivo: null,
  filas: [],
  noEncontrados: [],
  confirmando: false,
  resultado: null,
};

export default function PresupuestoUser({ user }) {
  const [empresaActual, setEmpresaActual] = useState(EMPRESA_POR_DEFECTO);
  const [vistaActual, setVistaActual] = useState("dashboard");
  const [importacion, setImportacion] = useState(ESTADO_IMPORTACION_INICIAL);
  const [escenarioReporte, setEscenarioReporte] = useState(null);

  const { plazas, cargando, error } = usePresupuestoPlazas(empresaActual);
  const { historial, cargando: cargandoHistorial, recargar: recargarHistorial } = useHistorialEmpresa(empresaActual);

  useEffect(() => {
    aplicarTemaEmpresa(empresaActual);
  }, [empresaActual]);

  // Cualquier escritura (manual desde Personas, o vía importación) actualiza
  // `plazas` en tiempo real — cuando eso pasa, refrescamos también el
  // historial completo que usan Dashboard/Comparativo/Plazas.
  useEffect(() => {
    recargarHistorial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plazas]);

  // Al cambiar de empresa, cualquier importación en curso ya no aplica.
  useEffect(() => {
    setImportacion(ESTADO_IMPORTACION_INICIAL);
  }, [empresaActual]);

  const plazasOcupadas = useMemo(
    () => plazas.filter((p) => p.asignacionActiva),
    [plazas]
  );

  const costosPorPlaza = useMemo(
    () =>
      plazasOcupadas.map((p) => ({
        plaza: p,
        costo: calcularCosto(
          p.asignacionActiva.salarioBase,
          p.asignacionActiva.riesgoArl,
          p.asignacionActiva.bono
        ),
      })),
    [plazasOcupadas]
  );

  const totalMensual = costosPorPlaza.reduce((s, x) => s + x.costo.costoMensual, 0);

  // --------------------------------------------------------------------------
  // 📥 Importar Excel
  // --------------------------------------------------------------------------

  async function manejarArchivoSeleccionado(archivo) {
    setImportacion({ ...ESTADO_IMPORTACION_INICIAL, cargando: true, nombreArchivo: archivo.name });
    try {
      const { formato, filas } = await parsearArchivoExcel(archivo);

      // Aviso suave si el archivo parece ser de otra empresa distinta a la seleccionada.
      const nombreEmpresaActual = EMPRESAS_CONFIG[empresaActual].nombre.toUpperCase();
      const primeraFilaConEmpresa = filas.find((f) => f.empresaOrigen);
      if (
        primeraFilaConEmpresa &&
        !primeraFilaConEmpresa.empresaOrigen.toUpperCase().includes(nombreEmpresaActual.split(" ")[0])
      ) {
        // eslint-disable-next-line no-alert
        const continuar = confirm(
          `Este archivo parece ser de "${primeraFilaConEmpresa.empresaOrigen}", pero tienes seleccionada ${EMPRESAS_CONFIG[empresaActual].nombre}. ¿Continuar de todas formas?`
        );
        if (!continuar) {
          setImportacion(ESTADO_IMPORTACION_INICIAL);
          return;
        }
      }

      const { filasClasificadas, noEncontrados } = await clasificarFilasImportadas(empresaActual, filas);

      setImportacion({
        ...ESTADO_IMPORTACION_INICIAL,
        formato,
        nombreArchivo: archivo.name,
        filas: filasClasificadas.map((f) => ({ ...f, aceptada: true })),
        noEncontrados,
      });
    } catch (err) {
      setImportacion({ ...ESTADO_IMPORTACION_INICIAL, error: err.message });
    }
  }

  function alternarFilaAceptada(documento) {
    setImportacion((prev) => ({
      ...prev,
      filas: prev.filas.map((f) =>
        f.documento === documento ? { ...f, aceptada: !f.aceptada } : f
      ),
    }));
  }

  async function confirmarImportacion() {
    setImportacion((prev) => ({ ...prev, confirmando: true }));
    const filasAceptadas = importacion.filas.filter(
      (f) => f.aceptada && f.clasificacion !== "sin_cambio"
    );
    const resultado = await confirmarImportacionExcel(empresaActual, filasAceptadas);
    setImportacion((prev) => ({ ...prev, confirmando: false, resultado }));
    recargarHistorial();
  }

  return (
    <div className="presupuesto-modulo">
      <SelectorEmpresa empresaActual={empresaActual} onCambiarEmpresa={setEmpresaActual} />

      <nav className="presupuesto-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            className={vistaActual === tab.id ? "activa" : ""}
            onClick={() => setVistaActual(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="presupuesto-vista-header presupuesto-encabezado">
        <div>
          <h2>{TABS.find((t) => t.id === vistaActual)?.label}</h2>
          <p>{TABS.find((t) => t.id === vistaActual)?.subtitulo}</p>
        </div>
        {["dashboard", "comparativo", "plazas"].includes(vistaActual) && (
          <button className="presupuesto-refrescar" onClick={recargarHistorial}>
            🔄 Actualizar
          </button>
        )}
      </div>

      {vistaActual === "dashboard" && (
        <VistaDashboard historial={historial} cargandoHistorial={cargandoHistorial} />
      )}

      {vistaActual === "importar" && (
        <div>
          <p className="presupuesto-import-intro">
            Sube el Excel que descargas cada mes del sistema de nómina para{" "}
            <b>{EMPRESAS_CONFIG[empresaActual].nombre}</b>. Reconozco tanto el export de
            "activos" como la Planilla de Ingreso de Personal (IF8006) — no hace falta
            decir cuál es.
          </p>

          <DropzoneExcel
            onArchivoSeleccionado={manejarArchivoSeleccionado}
            deshabilitado={importacion.cargando}
          />

          {importacion.cargando && <p>Leyendo {importacion.nombreArchivo}…</p>}
          {importacion.error && (
            <p style={{ color: "#c0392b", marginTop: 12 }}>❌ {importacion.error}</p>
          )}

          {importacion.resultado && (
            <div className="presupuesto-resultado-importacion">
              ✅ Importación aplicada: {importacion.resultado.creados} ingresos nuevos,{" "}
              {importacion.resultado.actualizados} actualizaciones, {importacion.resultado.retirados} retiros.
              {importacion.resultado.errores.length > 0 && (
                <p style={{ color: "#c0392b" }}>
                  ⚠️ {importacion.resultado.errores.length} filas fallaron — revisa la consola.
                </p>
              )}
            </div>
          )}

          {importacion.filas.length > 0 && !importacion.resultado && (
            <TablaRevisionImportacion
              filas={importacion.filas}
              noEncontrados={importacion.noEncontrados}
              onAlternarFila={alternarFilaAceptada}
              onConfirmar={confirmarImportacion}
              confirmando={importacion.confirmando}
            />
          )}
        </div>
      )}

      {vistaActual === "personas" && (
        <VistaPersonas empresaActual={empresaActual} plazas={plazas} />
      )}

      {vistaActual === "centros" && (
        <VistaCentrosCosto empresaNombre={EMPRESAS_CONFIG[empresaActual].nombre} plazas={plazas} />
      )}

      {vistaActual === "plazas" && (
        <VistaPlazas historial={historial} cargandoHistorial={cargandoHistorial} onRecargar={recargarHistorial} />
      )}

      {vistaActual === "comparativo" && (
        <VistaComparativo historial={historial} cargandoHistorial={cargandoHistorial} />
      )}

      {vistaActual === "simulador" && (
        <VistaSimulador
          empresaNombre={EMPRESAS_CONFIG[empresaActual].nombre}
          totalMensualActual={totalMensual}
          onGenerarReporte={(escenario) => {
            setEscenarioReporte(escenario);
            setVistaActual("reporte");
          }}
        />
      )}

      {vistaActual === "reporte" && (
        <VistaReporte empresaNombre={EMPRESAS_CONFIG[empresaActual].nombre} escenario={escenarioReporte} />
      )}
    </div>
  );
}
