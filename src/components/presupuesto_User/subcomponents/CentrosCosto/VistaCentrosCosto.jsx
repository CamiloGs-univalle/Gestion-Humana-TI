// ============================================================================
// 📄 Archivo: VistaCentrosCosto.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/CentrosCosto/VistaCentrosCosto.jsx
// ----------------------------------------------------------------------------
// ✅ Agrupa las plazas ocupadas por centro de costo. No necesita Firestore
//    aparte — usa las mismas `plazas` que ya trajo el hook para el Dashboard.
// ============================================================================

import { useMemo } from "react";
import { calcularCosto } from "../../../../models/utils/motorCostoNomina";
import KpiCard from "../KpiCard";

export default function VistaCentrosCosto({ empresaNombre, plazas }) {
  const plazasOcupadas = useMemo(() => plazas.filter((p) => p.asignacionActiva), [plazas]);

  const porCentro = useMemo(() => {
    const mapa = new Map();
    plazasOcupadas.forEach((p) => {
      const costo = calcularCosto(
        p.asignacionActiva.salarioBase,
        p.asignacionActiva.riesgoArl,
        p.asignacionActiva.bono
      ).costoMensual;
      const centro = p.centroCosto || "SIN CENTRO ASIGNADO";
      if (!mapa.has(centro)) mapa.set(centro, { personas: 0, total: 0 });
      const acc = mapa.get(centro);
      acc.personas += 1;
      acc.total += costo;
    });
    return [...mapa.entries()].sort((a, b) => b[1].total - a[1].total);
  }, [plazasOcupadas]);

  const totalGeneral = porCentro.reduce((s, [, d]) => s + d.total, 0);

  return (
    <div>
      <div className="presupuesto-kpi-grid">
        <KpiCard label="Empresa" value={empresaNombre} />
        <KpiCard label="Empleados" value={plazasOcupadas.length} />
        <KpiCard label="Presupuesto total" value={"$" + Math.round(totalGeneral).toLocaleString("es-CO")} />
        <KpiCard label="Centros de costo" value={porCentro.length} />
      </div>

      <div className="presupuesto-cards-grid">
        {porCentro.map(([centro, datos]) => (
          <div key={centro} className="presupuesto-panel">
            <h4>{centro}</h4>
            <div className="presupuesto-breakdown-row">
              <span>Empleados</span><span>{datos.personas}</span>
            </div>
            <div className="presupuesto-breakdown-row">
              <span>Costo total mensual</span>
              <span>${Math.round(datos.total).toLocaleString("es-CO")}</span>
            </div>
            <div className="presupuesto-breakdown-row total">
              <span>% del presupuesto</span>
              <span>{totalGeneral ? ((datos.total / totalGeneral) * 100).toFixed(1) : "0.0"}%</span>
            </div>
          </div>
        ))}
        {porCentro.length === 0 && (
          <p className="presupuesto-vista-pendiente">Sin empleados activos todavía.</p>
        )}
      </div>
    </div>
  );
}
