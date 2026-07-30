// ============================================================================
// 📄 Archivo: GraficaLinea.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/GraficaLinea.jsx
// ----------------------------------------------------------------------------
// ✅ Gráfica de línea en SVG puro (sin librería) — mismo trazo que el mock,
//    resaltando el punto del periodo seleccionado.
// ============================================================================

export default function GraficaLinea({ valores, etiquetas, color, esConteo, indiceResaltado }) {
  const w = 600, h = 150, padL = 8, padR = 8, padTop = 26, padBot = 22;
  if (!valores.length) return <svg viewBox={`0 0 ${w} ${h}`} />;

  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const rango = (max - min) || 1;

  const puntos = valores.map((v, i) => {
    const x = padL + (i * (w - padL - padR)) / Math.max(1, valores.length - 1);
    const y = h - padBot - ((v - min) / rango) * (h - padTop - padBot);
    return [x, y];
  });

  const poly = puntos.map((p) => p.join(",")).join(" ");
  const paso = Math.max(1, Math.ceil(valores.length / 8)); // no saturar de etiquetas

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: 150 }}>
      <polyline points={poly} fill="none" stroke={color} strokeWidth="2" />
      {puntos.map((p, i) => {
        const esResaltado = i === indiceResaltado;
        return (
          <circle
            key={i}
            cx={p[0]}
            cy={p[1]}
            r={esResaltado ? 5 : 2.6}
            fill={esResaltado ? "#E7EDF0" : color}
            stroke={esResaltado ? color : "none"}
            strokeWidth="2"
          />
        );
      })}
      {indiceResaltado != null && puntos[indiceResaltado] && (
        <text
          x={puntos[indiceResaltado][0]}
          y={Math.max(12, puntos[indiceResaltado][1] - 10)}
          fontSize="11"
          fill="#E7EDF0"
          textAnchor="middle"
        >
          {esConteo ? valores[indiceResaltado] : "$" + Math.round(valores[indiceResaltado]).toLocaleString("es-CO")}
        </text>
      )}
      {puntos.map((p, i) =>
        i % paso === 0 ? (
          <text key={"lbl" + i} x={p[0]} y={h - 4} fontSize="9.5" fill="#8a94a3" textAnchor="middle">
            {etiquetas[i]}
          </text>
        ) : null
      )}
    </svg>
  );
}
