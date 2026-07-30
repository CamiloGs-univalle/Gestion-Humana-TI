// ============================================================================
// 📄 Archivo: VistaDashboard.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/Dashboard/VistaDashboard.jsx
// ----------------------------------------------------------------------------
// ✅ Reconstruye el estado de la empresa en el periodo elegido (usando
//    reconstruccionHistorica.js sobre el historial completo) y muestra:
//    KPIs con variación vs mes anterior / mismo mes año anterior, gráficas
//    de headcount y costo a lo largo de TODO el rango disponible (no fijo
//    a 24 meses como el mock — se ajusta a los datos reales), top centros,
//    top cargos, y los movimientos exactos de ese mes.
// ============================================================================

import { useEffect, useMemo, useState } from "react";
import { calcularCosto } from "../../../../models/utils/motorCostoNomina";
import {
  calcularRangoDisponible,
  construirEstadoEmpresaEnPeriodo,
} from "../../../../models/utils/reconstruccionHistorica";
import * as PlazasService from "../../../../models/firebase/presupuestoPlazasService";
import GraficaLinea from "../GraficaLinea";
import KpiCard from "../KpiCard";

const ETIQUETAS_EVENTO = {
  nuevo_ingreso: "Nuevo ingreso",
  reemplazo: "Reemplazo",
  cambio_cargo: "Cambio de cargo",
  ajuste_salarial: "Ajuste salarial",
  renuncia: "Renuncia",
  despido: "Despido",
  fin_contrato: "Fin de contrato",
  plaza_cerrada: "Plaza cerrada",
};

function totalYHeadcount(historialCompleto, periodo) {
  const estados = construirEstadoEmpresaEnPeriodo(historialCompleto, periodo);
  const ocupadas = estados.filter((e) => e.snapshot.estado === "ocupada");
  const total = ocupadas.reduce(
    (s, e) => s + calcularCosto(e.snapshot.salarioBase, e.snapshot.riesgoArl, e.snapshot.bono).costoMensual,
    0
  );
  return { total, headcount: ocupadas.length, ocupadas };
}

function mesAnterior(periodo) {
  const [y, m] = periodo.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function mismoMesAnioAnterior(periodo) {
  const [y, m] = periodo.split("-").map(Number);
  return `${y - 1}-${String(m).padStart(2, "0")}`;
}

export default function VistaDashboard({ historial, cargandoHistorial }) {
  const rango = useMemo(() => calcularRangoDisponible(historial), [historial]);
  const [periodo, setPeriodo] = useState(null);
  const [movimientos, setMovimientos] = useState(null);

  useEffect(() => {
    if (rango.length && !periodo) setPeriodo(rango[rango.length - 1]); // mes más reciente por defecto
  }, [rango, periodo]);

  useEffect(() => {
    if (!periodo) return;
    const plazaIds = historial.map((h) => h.plaza.id);
    PlazasService.obtenerMovimientosEntrePeriodos(plazaIds, periodo, periodo).then(setMovimientos);
  }, [periodo, historial]);

  if (cargandoHistorial || !periodo) return <p>Cargando historial…</p>;

  const idx = rango.indexOf(periodo);
  const { total, headcount, ocupadas } = totalYHeadcount(historial, periodo);
  const anteriorPeriodo = mesAnterior(periodo);
  const { total: totalAnterior } = rango.includes(anteriorPeriodo)
    ? totalYHeadcount(historial, anteriorPeriodo)
    : { total: null };
  const anioPeriodo = mismoMesAnioAnterior(periodo);
  const { total: totalAnio } = rango.includes(anioPeriodo)
    ? totalYHeadcount(historial, anioPeriodo)
    : { total: null };

  const varMes = totalAnterior ? (total - totalAnterior) / totalAnterior : null;
  const varAnio = totalAnio ? (total - totalAnio) / totalAnio : null;
  const promedio = headcount ? total / headcount : 0;

  const serieHeadcount = rango.map((p) => totalYHeadcount(historial, p).headcount);
  const serieCosto = rango.map((p) => totalYHeadcount(historial, p).total);

  const porCentro = {};
  const costosPorCargo = [];
  ocupadas.forEach((e) => {
    const costo = calcularCosto(e.snapshot.salarioBase, e.snapshot.riesgoArl, e.snapshot.bono).costoMensual;
    const centro = e.plaza.centroCosto || "SIN CENTRO";
    porCentro[centro] = (porCentro[centro] || 0) + costo;
    costosPorCargo.push({ cargo: e.snapshot.cargo, costo });
  });
  const topCentros = Object.entries(porCentro).sort((a, b) => b[1] - a[1]);
  const topCargos = costosPorCargo.sort((a, b) => b.costo - a.costo).slice(0, 6);
  const maxCentro = Math.max(1, ...topCentros.map(([, v]) => v));
  const maxCargo = Math.max(1, ...topCargos.map((c) => c.costo));

  return (
    <div>
      <div className="presupuesto-toolbar">
        <label>
          Periodo
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            {rango.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      </div>

      <div className="presupuesto-kpi-grid">
        <KpiCard
          label="Presupuesto total del periodo"
          value={"$" + Math.round(total).toLocaleString("es-CO")}
          delta={varMes != null ? `${varMes >= 0 ? "+" : ""}${(varMes * 100).toFixed(1)}% vs mes anterior` : "sin dato del mes anterior"}
        />
        <KpiCard
          label="Variación vs mismo mes año anterior"
          value={varAnio != null ? `${varAnio >= 0 ? "+" : ""}${(varAnio * 100).toFixed(1)}%` : "N/D"}
          delta={varAnio != null ? `comparado con ${anioPeriodo}` : "sin dato — fuera del rango"}
        />
        <KpiCard label="Empleados activos" value={headcount} />
        <KpiCard label="Costo promedio / empleado" value={"$" + Math.round(promedio).toLocaleString("es-CO")} />
      </div>

      <div className="presupuesto-cards-grid" style={{ marginBottom: 20 }}>
        <div className="presupuesto-panel">
          <h4>Empleados activos <span style={{ color: "#8a94a3", fontWeight: 400 }}>· {rango[0]} – {rango[rango.length - 1]}</span></h4>
          <GraficaLinea valores={serieHeadcount} etiquetas={rango} color="var(--presupuesto-color)" esConteo indiceResaltado={idx} />
        </div>
        <div className="presupuesto-panel">
          <h4>Costo total de nómina</h4>
          <GraficaLinea valores={serieCosto} etiquetas={rango} color="#E8A23D" indiceResaltado={idx} />
        </div>
      </div>

      <div className="presupuesto-cards-grid" style={{ marginBottom: 20 }}>
        <div className="presupuesto-panel">
          <h4>Top centros de costo</h4>
          {topCentros.map(([centro, valor]) => (
            <div key={centro} className="presupuesto-bar-row">
              <span className="nombre">{centro}</span>
              <span className="pista"><span className="relleno" style={{ width: `${(valor / maxCentro) * 100}%` }} /></span>
              <span className="valor">${Math.round(valor).toLocaleString("es-CO")}</span>
            </div>
          ))}
          {topCentros.length === 0 && <p className="presupuesto-vista-pendiente">Sin datos.</p>}
        </div>
        <div className="presupuesto-panel">
          <h4>Top cargos por costo</h4>
          {topCargos.map((c, i) => (
            <div key={i} className="presupuesto-bar-row">
              <span className="nombre">{c.cargo}</span>
              <span className="pista"><span className="relleno" style={{ width: `${(c.costo / maxCargo) * 100}%` }} /></span>
              <span className="valor">${Math.round(c.costo).toLocaleString("es-CO")}</span>
            </div>
          ))}
          {topCargos.length === 0 && <p className="presupuesto-vista-pendiente">Sin datos.</p>}
        </div>
      </div>

      <div className="presupuesto-panel">
        <h4>Movimientos de {periodo}</h4>
        {!movimientos && <p>Cargando…</p>}
        {movimientos && movimientos.length === 0 && (
          <p className="presupuesto-vista-pendiente">Sin movimientos registrados en {periodo}.</p>
        )}
        {movimientos && movimientos.length > 0 && (
          <table className="presupuesto-tabla">
            <thead><tr><th>Movimiento</th><th>Motivo</th></tr></thead>
            <tbody>
              {movimientos.map((m) => (
                <tr key={m.id}>
                  <td>{ETIQUETAS_EVENTO[m.tipo] || m.tipo}</td>
                  <td className="detalle">{m.motivo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
