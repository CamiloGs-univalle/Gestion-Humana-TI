// ============================================================================
// 📄 Archivo: VistaSimulador.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/Simulador/VistaSimulador.jsx
// ----------------------------------------------------------------------------
// ✅ Calcula el costo de un cargo hipotético y su impacto % sobre el
//    presupuesto actual. No escribe nada en Firestore — es 100% simulación.
//    Al confirmar un escenario, se lo pasa al padre para generar el Reporte.
// ============================================================================

import { useState } from "react";
import { calcularCosto } from "../../../../models/utils/motorCostoNomina";

export default function VistaSimulador({ empresaNombre, totalMensualActual, onGenerarReporte }) {
  const [cargo, setCargo] = useState("ANALISTA DE SOPORTE TI");
  const [salario, setSalario] = useState(2600000);
  const [bono, setBono] = useState(0);
  const [riesgoArl, setRiesgoArl] = useState(1);
  const [centroCosto, setCentroCosto] = useState("");
  const [contrato, setContrato] = useState("CONTRATO TERMINO INDEFINIDO");

  const costo = calcularCosto(Number(salario) || 0, riesgoArl, Number(bono) || 0);
  const pct = totalMensualActual ? costo.costoMensual / totalMensualActual : 1;

  return (
    <div className="presupuesto-sim-grid">
      <div className="presupuesto-panel">
        <h4>Datos del cargo a simular</h4>
        <label>Centro de costo<input value={centroCosto} onChange={(e) => setCentroCosto(e.target.value)} /></label>
        <label>Cargo<input value={cargo} onChange={(e) => setCargo(e.target.value)} /></label>
        <label>Salario mensual<input type="number" value={salario} onChange={(e) => setSalario(e.target.value)} /></label>
        <label>
          Tipo de contrato
          <select value={contrato} onChange={(e) => setContrato(e.target.value)}>
            <option>CONTRATO TERMINO INDEFINIDO</option>
            <option>CONTRATO OBRA O LABOR</option>
            <option>CONTRATO TERMINO FIJO</option>
          </select>
        </label>
        <label>
          Nivel de riesgo ARL
          <select value={riesgoArl} onChange={(e) => setRiesgoArl(Number(e.target.value))}>
            <option value={1}>I — 0.522%</option><option value={2}>II — 1.044%</option>
            <option value={3}>III — 2.436%</option><option value={4}>IV — 4.350%</option>
            <option value={5}>V — 6.960%</option>
          </select>
        </label>
        <label>Bonificación mensual (opcional)<input type="number" value={bono} onChange={(e) => setBono(e.target.value)} /></label>
      </div>

      <div className="presupuesto-panel">
        <h4>Resultado de la simulación</h4>
        <div className="presupuesto-breakdown-row"><span>Devengado</span><span>${Math.round(costo.devengado).toLocaleString("es-CO")}</span></div>
        <div className="presupuesto-breakdown-row"><span>Prestaciones sociales</span><span>${Math.round(costo.prestaciones).toLocaleString("es-CO")}</span></div>
        <div className="presupuesto-breakdown-row"><span>Seguridad social</span><span>${Math.round(costo.segSocial).toLocaleString("es-CO")}</span></div>
        <div className="presupuesto-breakdown-row"><span>Parafiscales</span><span>${Math.round(costo.parafiscales).toLocaleString("es-CO")}</span></div>
        <div className="presupuesto-breakdown-row total"><span>Costo mensual total</span><span>${Math.round(costo.costoMensual).toLocaleString("es-CO")}</span></div>
        <div className="presupuesto-breakdown-row"><span>Costo anual proyectado</span><span>${Math.round(costo.costoAnual).toLocaleString("es-CO")}</span></div>

        <div className="presupuesto-impact-bar-wrap">
          <div className="presupuesto-impact-bar">
            <div style={{ width: `${Math.max(0, 100 - pct * 100)}%`, background: "var(--presupuesto-color)" }} />
            <div style={{ width: `${Math.min(100, pct * 100)}%`, background: "#E8A23D" }} />
          </div>
          <p>+{(pct * 100).toFixed(1)}% sobre el presupuesto actual de {empresaNombre}</p>
        </div>

        <button
          className="presupuesto-btn-primario"
          onClick={() => onGenerarReporte({ cargo, centroCosto, contrato, salario: Number(salario), costo, pct, totalActual: totalMensualActual })}
        >
          Generar reporte ejecutivo →
        </button>
      </div>
    </div>
  );
}
