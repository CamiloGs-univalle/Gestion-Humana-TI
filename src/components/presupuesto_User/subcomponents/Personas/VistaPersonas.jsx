// ============================================================================
// 📄 Archivo: VistaPersonas.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/Personas/VistaPersonas.jsx
// ----------------------------------------------------------------------------
// ✅ Su función es:
//   1️⃣ Listar las plazas ocupadas de la empresa (con filtro por nombre/cargo/
//      centro/ciudad), calculando el costo de cada una con motorCostoNomina.
//   2️⃣ Al hacer clic en una fila, mostrar el detalle con las 4 acciones que
//      ya construimos en el controller: cambio de cargo, ajuste salarial,
//      registrar salida, editar datos básicos.
//   3️⃣ Un botón "+ Nuevo empleado" que abre el formulario de alta.
// ============================================================================

import { useMemo, useState } from "react";
import { calcularCosto } from "../../../../models/utils/motorCostoNomina";
import * as PresupuestoController from "../../../../controllers/presupuestoController";
import FormularioNuevoEmpleado from "./FormularioNuevoEmpleado";
import DetallePersona from "./DetallePersona";
import "../../styles/tablas.css";

export default function VistaPersonas({ empresaActual, plazas }) {
  const [busqueda, setBusqueda] = useState("");
  const [filtroCentro, setFiltroCentro] = useState("");
  const [filtroCiudad, setFiltroCiudad] = useState("");
  const [plazaSeleccionadaId, setPlazaSeleccionadaId] = useState(null);
  const [mostrarFormNuevo, setMostrarFormNuevo] = useState(false);

  const plazasOcupadas = useMemo(() => plazas.filter((p) => p.asignacionActiva), [plazas]);
  const plazasVacantes = useMemo(
    () => plazas.filter((p) => !p.asignacionActiva),
    [plazas]
  );

  const centros = useMemo(() => [...new Set(plazas.map((p) => p.centroCosto).filter(Boolean))], [plazas]);
  const ciudades = useMemo(() => [...new Set(plazas.map((p) => p.ciudad).filter(Boolean))], [plazas]);

  const filasFiltradas = plazasOcupadas.filter((p) => {
    const s = p.asignacionActiva;
    const texto = busqueda.toLowerCase();
    const matchTexto =
      !texto || s.nombreCompleto.toLowerCase().includes(texto) || s.cargo.toLowerCase().includes(texto);
    const matchCentro = !filtroCentro || p.centroCosto === filtroCentro;
    const matchCiudad = !filtroCiudad || p.ciudad === filtroCiudad;
    return matchTexto && matchCentro && matchCiudad;
  });

  const plazaSeleccionada = plazas.find((p) => p.id === plazaSeleccionadaId) || null;

  async function manejarGuardarNuevoEmpleado(datos) {
    await PresupuestoController.registrarNuevoEmpleado({ ...datos, empresaCodigo: empresaActual });
    setMostrarFormNuevo(false);
  }

  return (
    <div>
      <div className="presupuesto-toolbar">
        <input
          type="text"
          placeholder="Buscar por nombre o cargo…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <select value={filtroCentro} onChange={(e) => setFiltroCentro(e.target.value)}>
          <option value="">Todos los centros de costo</option>
          {centros.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={filtroCiudad} onChange={(e) => setFiltroCiudad(e.target.value)}>
          <option value="">Todas las ciudades</option>
          {ciudades.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <button className="presupuesto-btn-primario" onClick={() => setMostrarFormNuevo(true)}>
          + Nuevo empleado
        </button>
      </div>

      {mostrarFormNuevo && (
        <FormularioNuevoEmpleado
          centrosExistentes={centros}
          ciudadesExistentes={ciudades}
          onGuardar={manejarGuardarNuevoEmpleado}
          onCancelar={() => setMostrarFormNuevo(false)}
        />
      )}

      <div className="presupuesto-split">
        <table className="presupuesto-tabla">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Cargo</th>
              <th>Centro de costo</th>
              <th>Ciudad</th>
              <th style={{ textAlign: "right" }}>Costo mensual</th>
            </tr>
          </thead>
          <tbody>
            {filasFiltradas.map((p) => {
              const costo = calcularCosto(
                p.asignacionActiva.salarioBase,
                p.asignacionActiva.riesgoArl,
                p.asignacionActiva.bono
              );
              return (
                <tr
                  key={p.id}
                  className={p.id === plazaSeleccionadaId ? "seleccionada" : ""}
                  onClick={() => setPlazaSeleccionadaId(p.id)}
                >
                  <td>{p.asignacionActiva.nombreCompleto}</td>
                  <td>{p.asignacionActiva.cargo}</td>
                  <td>{p.centroCosto}</td>
                  <td>{p.ciudad}</td>
                  <td style={{ textAlign: "right" }}>
                    ${Math.round(costo.costoMensual).toLocaleString("es-CO")}
                  </td>
                </tr>
              );
            })}
            {filasFiltradas.length === 0 && (
              <tr>
                <td colSpan={5} className="presupuesto-vista-pendiente">
                  Nadie coincide con el filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="presupuesto-detalle-panel">
          {plazaSeleccionada ? (
            <DetallePersona
              plaza={plazaSeleccionada}
              onCerrar={() => setPlazaSeleccionadaId(null)}
            />
          ) : (
            <p className="presupuesto-vista-pendiente">
              Selecciona una persona de la tabla para ver su detalle.
            </p>
          )}
        </div>
      </div>

      {plazasVacantes.length > 0 && (
        <div className="presupuesto-plazas-vacantes">
          <h4>Plazas vacantes ({plazasVacantes.length})</h4>
          <ul>
            {plazasVacantes.map((p) => (
              <li key={p.id}>
                {p.cargoBase} — {p.centroCosto} — usa "Línea de tiempo de plazas" para registrar un reemplazo.
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
