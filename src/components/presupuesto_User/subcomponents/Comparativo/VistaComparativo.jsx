// ============================================================================
// 📄 Archivo: VistaComparativo.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/Comparativo/VistaComparativo.jsx
// ----------------------------------------------------------------------------
// ✅ Equivalente al comparativo del mock: dos selectores de periodo (A y B)
//    sobre el rango real de datos, botones rápidos "vs mes anterior" / "vs
//    mismo mes año anterior", y una tabla con TODAS las plazas mostrando
//    costoA, costoB, variación y detección — reconstruyendo el estado exacto
//    de cada plaza en A y en B con reconstruccionHistorica.js.
// ============================================================================

import { useMemo, useState } from "react";
import { calcularCosto } from "../../../../models/utils/motorCostoNomina";
import {
  calcularRangoDisponible,
  construirEstadoPlazaEnPeriodo,
} from "../../../../models/utils/reconstruccionHistorica";

function costoDe(snapshot) {
  if (snapshot.estado !== "ocupada") return null;
  return calcularCosto(snapshot.salarioBase, snapshot.riesgoArl, snapshot.bono).costoMensual;
}

/** Réplica de detectarCambio() del mock, sobre snapshots reconstruidos. */
function detectarCambio(snapA, snapB) {
  if (snapA.estado !== "ocupada" && snapB.estado === "ocupada") {
    return { chips: [["Nuevo en el periodo", "money"]], motivo: `Pasó de ${snapA.estado} a ocupada.` };
  }
  if (snapA.estado === "ocupada" && snapB.estado !== "ocupada") {
    return { chips: [["Salida en el periodo", "red"]], motivo: `Pasó de ocupada a ${snapB.estado}.` };
  }
  if (snapA.estado === "ocupada" && snapB.estado === "ocupada") {
    if (snapA.empleado !== snapB.empleado) {
      return { chips: [["Reemplazo en el periodo", "blue"]], motivo: `${snapA.empleado} → ${snapB.empleado}` };
    }
    if (snapA.cargo !== snapB.cargo) {
      return { chips: [["Cambio de cargo", "blue"]], motivo: `${snapA.cargo} → ${snapB.cargo}` };
    }
    if (Number(snapA.salarioBase) !== Number(snapB.salarioBase)) {
      return {
        chips: [["Ajuste salarial", "amber"]],
        motivo: `$${Number(snapA.salarioBase).toLocaleString("es-CO")} → $${Number(snapB.salarioBase).toLocaleString("es-CO")}`,
      };
    }
  }
  return { chips: [["Sin cambio", "gray"]], motivo: null };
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

export default function VistaComparativo({ historial, cargandoHistorial }) {
  const rango = useMemo(() => calcularRangoDisponible(historial), [historial]);
  const [periodoB, setPeriodoB] = useState(null);
  const [periodoA, setPeriodoA] = useState(null);

  if (cargandoHistorial) return <p>Cargando historial…</p>;
  if (!rango.length) return <p className="presupuesto-vista-pendiente">Sin datos todavía.</p>;

  const b = periodoB || rango[rango.length - 1];
  const a = periodoA || (rango.includes(mesAnterior(b)) ? mesAnterior(b) : rango[0]);

  function irVsMesAnterior() {
    setPeriodoA(mesAnterior(b));
  }
  function irVsAnioAnterior() {
    const objetivo = mismoMesAnioAnterior(b);
    setPeriodoA(rango.includes(objetivo) ? objetivo : rango[0]);
  }

  const filas = historial
    .map((h) => {
      const snapA = construirEstadoPlazaEnPeriodo(h, a);
      const snapB = construirEstadoPlazaEnPeriodo(h, b);
      if (snapA.estado === "noexiste" && snapB.estado === "noexiste") return null;
      const det = detectarCambio(snapA, snapB);
      return {
        plaza: h.plaza,
        nombre: snapB.empleado || snapA.empleado || "—",
        cargo: snapB.cargo || snapA.cargo || h.plaza.cargoBase,
        costoA: costoDe(snapA),
        costoB: costoDe(snapB),
        det,
      };
    })
    .filter(Boolean);

  const totalA = filas.reduce((s, f) => s + (f.costoA || 0), 0);
  const totalB = filas.reduce((s, f) => s + (f.costoB || 0), 0);

  return (
    <div>
      <div className="presupuesto-toolbar">
        <label>Periodo A (base)
          <select value={a} onChange={(e) => setPeriodoA(e.target.value)}>
            {rango.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label>Periodo B (comparado)
          <select value={b} onChange={(e) => setPeriodoB(e.target.value)}>
            {rango.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <button className="presupuesto-btn-ghost" onClick={irVsMesAnterior}>vs mes anterior</button>
        <button className="presupuesto-btn-ghost" onClick={irVsAnioAnterior}>vs mismo mes año anterior</button>
      </div>

      <div className="presupuesto-resumen-importacion">
        <span className="presupuesto-chip-resumen">{a}: ${Math.round(totalA).toLocaleString("es-CO")}</span>
        <span className="presupuesto-chip-resumen">{b}: ${Math.round(totalB).toLocaleString("es-CO")}</span>
        <span className="presupuesto-chip-resumen" style={{ borderColor: totalB >= totalA ? "var(--presupuesto-amber)" : "var(--presupuesto-color)" }}>
          {totalB >= totalA ? "+" : ""}${Math.round(totalB - totalA).toLocaleString("es-CO")}
          {totalA ? ` (${(((totalB - totalA) / totalA) * 100).toFixed(1)}%)` : ""}
        </span>
      </div>

      <table className="presupuesto-tabla">
        <thead>
          <tr>
            <th>Nombre</th><th>Cargo</th>
            <th style={{ textAlign: "right" }}>{a}</th>
            <th style={{ textAlign: "right" }}>{b}</th>
            <th style={{ textAlign: "right" }}>Variación</th>
            <th>Detección</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.plaza.id}>
              <td>{f.nombre}</td>
              <td>{f.cargo}</td>
              <td style={{ textAlign: "right" }}>{f.costoA != null ? "$" + Math.round(f.costoA).toLocaleString("es-CO") : "—"}</td>
              <td style={{ textAlign: "right" }}>{f.costoB != null ? "$" + Math.round(f.costoB).toLocaleString("es-CO") : "—"}</td>
              <td style={{ textAlign: "right" }}>
                {f.costoA != null && f.costoB != null
                  ? (f.costoB - f.costoA >= 0 ? "+" : "") + "$" + Math.round(f.costoB - f.costoA).toLocaleString("es-CO")
                  : "—"}
              </td>
              <td>
                {f.det.chips.map(([label, color], i) => (
                  <span key={i} className={`presupuesto-chip ${color}`}>{label}</span>
                ))}
                {f.det.motivo && <div className="detalle">{f.det.motivo}</div>}
              </td>
            </tr>
          ))}
          {filas.length === 0 && (
            <tr><td colSpan={6} className="presupuesto-vista-pendiente">Sin datos para este par de periodos.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
