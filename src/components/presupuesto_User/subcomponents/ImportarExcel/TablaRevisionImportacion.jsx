// ============================================================================
// 📄 Archivo: TablaRevisionImportacion.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/ImportarExcel/TablaRevisionImportacion.jsx
// ----------------------------------------------------------------------------
// ✅ Muestra el resumen de lo detectado + la tabla fila por fila, con
//    checkbox para que el usuario desmarque lo que no quiera aplicar.
//    Nada se escribe en Firestore hasta que se confirme desde aquí.
// ============================================================================

const ETIQUETAS = {
  nuevo_ingreso: { texto: "Nuevo ingreso", clase: "money" },
  sin_cambio: { texto: "Sin cambio", clase: "gray" },
  cambio_cargo: { texto: "Cambio de cargo", clase: "blue" },
  cambio_salario: { texto: "Ajuste salarial", clase: "amber" },
  retiro: { texto: "Retiro", clase: "red" },
};

export default function TablaRevisionImportacion({
  filas,
  noEncontrados,
  onAlternarFila,
  onConfirmar,
  confirmando,
}) {
  const filasConCambio = filas.filter((f) => f.clasificacion !== "sin_cambio");
  const totalAceptadas = filasConCambio.filter((f) => f.aceptada).length;

  return (
    <div>
      <div className="presupuesto-resumen-importacion">
        {Object.entries(
          filas.reduce((acc, f) => {
            acc[f.clasificacion] = (acc[f.clasificacion] || 0) + 1;
            return acc;
          }, {})
        ).map(([clasificacion, cantidad]) => (
          <span key={clasificacion} className={`presupuesto-chip ${ETIQUETAS[clasificacion]?.clase || "gray"}`}>
            {cantidad} {ETIQUETAS[clasificacion]?.texto || clasificacion}
          </span>
        ))}
        {noEncontrados.length > 0 && (
          <span className="presupuesto-chip red">
            ⚠ {noEncontrados.length} no aparecen en el archivo nuevo
          </span>
        )}
      </div>

      {noEncontrados.length > 0 && (
        <div className="presupuesto-aviso-no-encontrados">
          <p>
            Estas personas estaban activas en el sistema pero <b>no vienen en el archivo que subiste</b>.
            Puede ser que se hayan retirado y el archivo no lo reporte, o que falten en el export.
            Revísalo aparte — esta importación no les hace nada automáticamente.
          </p>
          <ul>
            {noEncontrados.map((n) => (
              <li key={n.documento}>
                {n.nombreCompleto} — {n.cargo} (cédula {n.documento})
              </li>
            ))}
          </ul>
        </div>
      )}

      {filasConCambio.length === 0 ? (
        <p className="presupuesto-vista-pendiente">
          No detecté ningún cambio frente a lo que ya está en el sistema — todo sigue igual.
        </p>
      ) : (
        <>
          <table className="presupuesto-tabla">
            <thead>
              <tr>
                <th></th>
                <th>Cédula</th>
                <th>Nombre</th>
                <th>Cargo</th>
                <th>Detección</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {filasConCambio.map((fila) => (
                <tr key={fila.documento} className={fila.aceptada ? "" : "descartada"}>
                  <td>
                    <input
                      type="checkbox"
                      checked={fila.aceptada}
                      onChange={() => onAlternarFila(fila.documento)}
                    />
                  </td>
                  <td>{fila.documento}</td>
                  <td>{fila.nombreCompleto}</td>
                  <td>{fila.cargo}</td>
                  <td>
                    <span className={`presupuesto-chip ${ETIQUETAS[fila.clasificacion]?.clase || "gray"}`}>
                      {ETIQUETAS[fila.clasificacion]?.texto}
                    </span>
                  </td>
                  <td className="detalle">
                    {fila.clasificacion === "cambio_cargo" &&
                      `${fila.cargoAnterior || "—"} → ${fila.cargo}`}
                    {fila.clasificacion === "cambio_salario" &&
                      `$${Number(fila.salarioAnterior).toLocaleString("es-CO")} → $${Number(fila.salarioBase).toLocaleString("es-CO")}`}
                    {fila.clasificacion === "retiro" &&
                      (fila.motivoFin || "Retiro reportado en el archivo")}
                    {fila.clasificacion === "nuevo_ingreso" &&
                      `${fila.centroCosto} · ${fila.ciudad} · $${Number(fila.salarioBase).toLocaleString("es-CO")}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="presupuesto-acciones-importacion">
            <button onClick={onConfirmar} disabled={confirmando || totalAceptadas === 0}>
              {confirmando ? "Aplicando…" : `Confirmar importación (${totalAceptadas} cambios)`}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
