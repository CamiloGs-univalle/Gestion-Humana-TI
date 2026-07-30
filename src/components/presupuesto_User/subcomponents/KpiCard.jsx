// ============================================================================
// 📄 Archivo: KpiCard.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/KpiCard.jsx
// ============================================================================

import "../styles/tarjetas.css";

/**
 * @param {{label:string, value:string|number, delta?:string}} props
 */
export default function KpiCard({ label, value, delta }) {
  return (
    <div className="presupuesto-kpi">
      <div className="presupuesto-kpi-label">{label}</div>
      <div className="presupuesto-kpi-value">{value}</div>
      {delta && <div className="presupuesto-kpi-delta">{delta}</div>}
    </div>
  );
}
