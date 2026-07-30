// ============================================================================
// 📄 Archivo: VistaReporte.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/Reporte/VistaReporte.jsx
// ----------------------------------------------------------------------------
// ✅ Genera el texto del reporte ejecutivo a partir del último escenario
//    simulado. Si no hay escenario, invita a ir al Simulador primero.
// ============================================================================

export default function VistaReporte({ empresaNombre, escenario }) {
  if (!escenario) {
    return (
      <p className="presupuesto-vista-pendiente">
        Primero configura un escenario en "Simulador de contratación" y da clic en
        "Generar reporte ejecutivo".
      </p>
    );
  }

  const nuevoTotal = escenario.totalActual + escenario.costo.costoMensual;
  const pctTexto = (escenario.pct * 100).toFixed(1) + "%";

  let recomendacion;
  if (escenario.pct <= 0.03) {
    recomendacion = `Se recomienda aprobar la contratación de ${escenario.cargo}. El incremento representa únicamente el ${pctTexto} del presupuesto mensual vigente, un impacto marginal.`;
  } else if (escenario.pct <= 0.08) {
    recomendacion = `Se recomienda evaluar con el área solicitante antes de aprobar. El incremento del ${pctTexto} es moderado.`;
  } else {
    recomendacion = `Se recomienda no aprobar en el estado actual. El incremento del ${pctTexto} es significativo y requiere aprobación de gerencia financiera.`;
  }

  return (
    <div className="presupuesto-report-doc">
      <h2>Reporte Ejecutivo — Impacto de Contratación</h2>
      <p className="fecha">{new Date().toLocaleDateString("es-CO")} · {empresaNombre}</p>

      <h4>Resumen ejecutivo</h4>
      <p>
        Este reporte evalúa el impacto presupuestal de contratar <b>{escenario.cargo}</b>
        {escenario.centroCosto ? ` en ${escenario.centroCosto}` : ""}, bajo modalidad{" "}
        {escenario.contrato}, con salario de ${Math.round(escenario.salario).toLocaleString("es-CO")}.
      </p>

      <h4>Situación actual</h4>
      <p>
        El presupuesto mensual vigente es de{" "}
        <b>${Math.round(escenario.totalActual).toLocaleString("es-CO")}</b>.
      </p>

      <h4>Comparativo presupuestal</h4>
      <p>
        Presupuesto actual: ${Math.round(escenario.totalActual).toLocaleString("es-CO")} →{" "}
        Presupuesto con la nueva contratación:{" "}
        <b>${Math.round(nuevoTotal).toLocaleString("es-CO")}</b> (+
        ${Math.round(escenario.costo.costoMensual).toLocaleString("es-CO")} mensual, {pctTexto}).
      </p>

      <h4>Costos proyectados</h4>
      <p>
        Costo mensual: ${Math.round(escenario.costo.costoMensual).toLocaleString("es-CO")} · Costo anual
        proyectado: <b>${Math.round(escenario.costo.costoAnual).toLocaleString("es-CO")}</b>.
      </p>

      <h4>Recomendación</h4>
      <div className="recomendacion">{recomendacion}</div>

      <div className="presupuesto-report-acciones">
        <button onClick={() => window.print()}>Imprimir / Exportar PDF</button>
      </div>
    </div>
  );
}
