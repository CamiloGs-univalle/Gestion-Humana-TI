// ============================================================================
// 📄 Archivo: VistaPlazas.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/Plazas/VistaPlazas.jsx
// ----------------------------------------------------------------------------
// ✅ Cuadrícula tipo Gantt igual a la del mock: una fila por plaza, una
// columna por mes del rango real de datos, reconstruyendo cada celda con
// reconstruccionHistorica.js y etiquetando el mes con el movimiento exacto
// que ocurrió (del log de movimientos), no solo el estado.
// ============================================================================

import { useEffect, useMemo, useState } from "react";
import {
  calcularRangoDisponible,
  construirEstadoPlazaEnPeriodo,
} from "../../../../models/utils/reconstruccionHistorica";
import * as PlazasService from "../../../../models/firebase/presupuestoPlazasService";
import * as PresupuestoController from "../../../../controllers/presupuestoController";

const ETIQUETAS_EVENTO = {
  nuevo_ingreso: "Nuevo ingreso",
  plaza_nueva: "Plaza nueva",
  reemplazo: "Reemplazo",
  cambio_cargo: "Cambio de cargo",
  ajuste_salarial: "Ajuste salarial",
  renuncia: "Renuncia",
  despido: "Despido",
  fin_contrato: "Fin de contrato",
  plaza_cerrada: "Plaza cerrada",
};

export default function VistaPlazas({ historial, cargandoHistorial, onRecargar }) {
  const rango = useMemo(() => calcularRangoDisponible(historial), [historial]);
  const [movimientosPorPlazaYPeriodo, setMovimientosPorPlazaYPeriodo] = useState({});
  const [plazaSeleccionadaId, setPlazaSeleccionadaId] = useState(null);

  useEffect(() => {
    if (!historial.length || !rango.length) return;
    const plazaIds = historial.map((h) => h.plaza.id);
    PlazasService.obtenerMovimientosEntrePeriodos(plazaIds, rango[0], rango[rango.length - 1]).then((movs) => {
      const mapa = {};
      movs.forEach((m) => {
        mapa[m.plazaId] = mapa[m.plazaId] || {};
        mapa[m.plazaId][m.periodo] = mapa[m.plazaId][m.periodo] || [];
        mapa[m.plazaId][m.periodo].push(m);
      });
      setMovimientosPorPlazaYPeriodo(mapa);
    });
  }, [historial, rango]);

  if (cargandoHistorial) return <p>Cargando historial…</p>;
  if (!rango.length) return <p className="presupuesto-vista-pendiente">Sin datos todavía.</p>;

  const plazaSeleccionada = historial.find((h) => h.plaza.id === plazaSeleccionadaId) || null;

  return (
    <div>
      <div className="presupuesto-leyenda-gantt">
        <span><span className="dot ocupada" /> Ocupada</span>
        <span><span className="dot vacante" /> Vacante</span>
        <span><span className="dot cerrada" /> Cerrada</span>
        <span><span className="dot noexiste" /> — Plaza aún no creada</span>
      </div>

      <div className="presupuesto-gantt-wrap">
        <table className="presupuesto-tabla presupuesto-gantt">
          <thead>
            <tr>
              <th>Plaza</th><th>Centro</th>
              {rango.map((p) => <th key={p}>{p}</th>)}
            </tr>
          </thead>
          <tbody>
            {historial.map((h) => (
              <tr key={h.plaza.id} onClick={() => setPlazaSeleccionadaId(h.plaza.id)}>
                <td>{h.plaza.cargoBase}</td>
                <td>{h.plaza.centroCosto}</td>
                {rango.map((periodo) => {
                  const snap = construirEstadoPlazaEnPeriodo(h, periodo);
                  const eventos = (movimientosPorPlazaYPeriodo[h.plaza.id]?.[periodo] || []);
                  return (
                    <td key={periodo}>
                      <CeldaGantt snapshot={snap} eventos={eventos} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {plazaSeleccionada && (
        <div className="presupuesto-detalle-panel" style={{ marginTop: 18 }}>
          <div className="presupuesto-detalle-header">
            <h3>{plazaSeleccionada.plaza.cargoBase} — {plazaSeleccionada.plaza.centroCosto}</h3>
            <button className="presupuesto-btn-ghost" onClick={() => setPlazaSeleccionadaId(null)}>✕</button>
          </div>
          {plazaSeleccionada.plaza.estadoPlaza !== "cerrada" &&
            construirEstadoPlazaEnPeriodo(plazaSeleccionada, rango[rango.length - 1]).estado === "vacante" && (
              <FormularioReemplazo plazaId={plazaSeleccionada.plaza.id} cargoBase={plazaSeleccionada.plaza.cargoBase} onListo={onRecargar} />
          )}
        </div>
      )}
    </div>
  );
}

function CeldaGantt({ snapshot, eventos }) {
  if (snapshot.estado === "noexiste") {
    return <div className="presupuesto-celda noexiste">—</div>;
  }
  if (snapshot.estado === "vacante") {
    return <div className="presupuesto-celda vacante"><div className="nm">VACANTE</div></div>;
  }
  if (snapshot.estado === "cerrada") {
    return <div className="presupuesto-celda cerrada"><div className="nm">CERRADA</div></div>;
  }
  return (
    <div className="presupuesto-celda ocupada">
      <div className="nm">{snapshot.empleado}</div>
      <div className="sal">${Math.round(snapshot.salarioBase).toLocaleString("es-CO")}</div>
      {eventos.length > 0 && (
        <div className="flag">{eventos.map((e) => ETIQUETAS_EVENTO[e.tipo] || e.tipo).join(" · ")}</div>
      )}
    </div>
  );
}

function FormularioReemplazo({ plazaId, cargoBase, onListo }) {
  const [mostrar, setMostrar] = useState(false);
  const [form, setForm] = useState({
    documento: "", nombreCompleto: "", cargo: cargoBase, salarioBase: "", bono: 0,
    contrato: "CONTRATO TERMINO INDEFINIDO", riesgoArl: 1,
    fechaInicio: new Date().toISOString().slice(0, 10), motivo: "",
  });
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState(null);

  if (!mostrar) {
    return <button className="presupuesto-btn-primario" onClick={() => setMostrar(true)}>+ Registrar reemplazo</button>;
  }

  async function guardar() {
    setProcesando(true);
    setError(null);
    try {
      await PresupuestoController.registrarReemplazo(plazaId, form);
      setMostrar(false);
      onListo?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcesando(false);
    }
  }

  return (
    <div className="presupuesto-subform">
      <label>Cédula<input value={form.documento} onChange={(e) => setForm({ ...form, documento: e.target.value })} /></label>
      <label>Nombre completo<input value={form.nombreCompleto} onChange={(e) => setForm({ ...form, nombreCompleto: e.target.value })} /></label>
      <label>Salario mensual<input type="number" value={form.salarioBase} onChange={(e) => setForm({ ...form, salarioBase: e.target.value })} /></label>
      <label>Motivo<textarea rows={2} value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} /></label>
      {error && <p style={{ color: "#DD5C53" }}>{error}</p>}
      <div className="presupuesto-form-acciones">
        <button disabled={procesando} onClick={guardar}>Guardar</button>
        <button className="presupuesto-btn-ghost" onClick={() => setMostrar(false)} disabled={procesando}>Cancelar</button>
      </div>
    </div>
  );
}
