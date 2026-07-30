// ============================================================================
// 📄 Archivo: DetallePersona.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/Personas/DetallePersona.jsx
// ----------------------------------------------------------------------------
// ✅ Muestra el costeo completo de la plaza seleccionada + los 4 subformularios
//    de acción (cambio de cargo, ajuste salarial, salida, editar datos).
//    Cada acción llama directo al controller — no hay estado intermedio,
//    Firestore actualiza y el hook onSnapshot refresca solo.
// ============================================================================

import { useState } from "react";
import { calcularCosto } from "../../../../models/utils/motorCostoNomina";
import * as PresupuestoController from "../../../../controllers/presupuestoController";

const SUBFORMS = { NINGUNO: null, CARGO: "cargo", SALARIO: "salario", SALIDA: "salida", DATOS: "datos" };

export default function DetallePersona({ plaza, onCerrar }) {
  const [subformAbierto, setSubformAbierto] = useState(SUBFORMS.NINGUNO);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState(null);

  const asignacion = plaza.asignacionActiva;
  const costo = calcularCosto(asignacion.salarioBase, asignacion.riesgoArl, asignacion.bono);

  async function ejecutar(fn) {
    setProcesando(true);
    setError(null);
    try {
      await fn();
      setSubformAbierto(SUBFORMS.NINGUNO);
    } catch (err) {
      setError(err.message);
    } finally {
      setProcesando(false);
    }
  }

  return (
    <div>
      <div className="presupuesto-detalle-header">
        <div>
          <h3>{asignacion.nombreCompleto}</h3>
          <p className="sub">{asignacion.cargo} · {plaza.centroCosto} · {plaza.ciudad} · {asignacion.contrato}</p>
        </div>
        <button className="presupuesto-btn-ghost" onClick={onCerrar}>✕</button>
      </div>

      <div className="presupuesto-breakdown">
        <Fila label="Auxilio de transporte" valor={costo.auxT} />
        <Fila label="Devengado" valor={costo.devengado} />
        <Fila label="Prestaciones sociales" valor={costo.prestaciones} />
        <Fila label="Seguridad social (empleador)" valor={costo.segSocial} />
        <Fila label="Parafiscales" valor={costo.parafiscales} />
        <Fila label="Costo total mensual" valor={costo.costoMensual} total />
        <Fila label="Costo total anual" valor={costo.costoAnual} />
      </div>

      <div className="presupuesto-action-row">
        <button onClick={() => setSubformAbierto(SUBFORMS.CARGO)}>⬆ Cambio de cargo</button>
        <button onClick={() => setSubformAbierto(SUBFORMS.SALARIO)}>$ Ajuste salarial</button>
        <button onClick={() => setSubformAbierto(SUBFORMS.SALIDA)} className="peligro">🚪 Registrar salida</button>
        <button onClick={() => setSubformAbierto(SUBFORMS.DATOS)}>✏ Editar datos</button>
      </div>

      {error && <p style={{ color: "#DD5C53" }}>{error}</p>}

      {subformAbierto === SUBFORMS.CARGO && (
        <SubformCambioCargo
          asignacion={asignacion}
          procesando={procesando}
          onCancelar={() => setSubformAbierto(SUBFORMS.NINGUNO)}
          onGuardar={(datos) =>
            ejecutar(() => PresupuestoController.registrarCambioCargo(plaza.id, datos))
          }
        />
      )}
      {subformAbierto === SUBFORMS.SALARIO && (
        <SubformAjusteSalarial
          asignacion={asignacion}
          procesando={procesando}
          onCancelar={() => setSubformAbierto(SUBFORMS.NINGUNO)}
          onGuardar={(datos) =>
            ejecutar(() => PresupuestoController.registrarAjusteSalarial(plaza.id, datos))
          }
        />
      )}
      {subformAbierto === SUBFORMS.SALIDA && (
        <SubformSalida
          procesando={procesando}
          onCancelar={() => setSubformAbierto(SUBFORMS.NINGUNO)}
          onGuardar={(datos) =>
            ejecutar(() => PresupuestoController.registrarSalidaEmpleado(plaza.id, datos)).then(onCerrar)
          }
        />
      )}
      {subformAbierto === SUBFORMS.DATOS && (
        <SubformEditarDatos
          plaza={plaza}
          asignacion={asignacion}
          procesando={procesando}
          onCancelar={() => setSubformAbierto(SUBFORMS.NINGUNO)}
          onGuardar={(datos) =>
            ejecutar(() => PresupuestoController.actualizarDatosBasicos(plaza.id, datos))
          }
        />
      )}
    </div>
  );
}

function Fila({ label, valor, total }) {
  return (
    <div className={`presupuesto-breakdown-row ${total ? "total" : ""}`}>
      <span>{label}</span>
      <span>${Math.round(valor || 0).toLocaleString("es-CO")}</span>
    </div>
  );
}

function SubformCambioCargo({ asignacion, onGuardar, onCancelar, procesando }) {
  const [cargoNuevo, setCargoNuevo] = useState(asignacion.cargo);
  const [salarioNuevo, setSalarioNuevo] = useState(asignacion.salarioBase);
  const [motivo, setMotivo] = useState("");
  return (
    <div className="presupuesto-subform">
      <label>Nuevo cargo<input value={cargoNuevo} onChange={(e) => setCargoNuevo(e.target.value)} /></label>
      <label>Nuevo salario (opcional)<input type="number" value={salarioNuevo} onChange={(e) => setSalarioNuevo(e.target.value)} /></label>
      <label>Motivo<textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. ascenso, +10% salarial." /></label>
      <div className="presupuesto-form-acciones">
        <button disabled={procesando || !motivo} onClick={() => onGuardar({ cargoNuevo, salarioNuevo, motivo })}>
          Guardar cambio de cargo
        </button>
        <button className="presupuesto-btn-ghost" onClick={onCancelar} disabled={procesando}>Cancelar</button>
      </div>
    </div>
  );
}

function SubformAjusteSalarial({ asignacion, onGuardar, onCancelar, procesando }) {
  const [salarioNuevo, setSalarioNuevo] = useState(asignacion.salarioBase);
  const [motivo, setMotivo] = useState("");
  return (
    <div className="presupuesto-subform">
      <label>Nuevo salario mensual<input type="number" value={salarioNuevo} onChange={(e) => setSalarioNuevo(e.target.value)} /></label>
      <label>Motivo<textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. revisión salarial anual." /></label>
      <div className="presupuesto-form-acciones">
        <button disabled={procesando || !motivo} onClick={() => onGuardar({ salarioNuevo, motivo })}>
          Guardar ajuste salarial
        </button>
        <button className="presupuesto-btn-ghost" onClick={onCancelar} disabled={procesando}>Cancelar</button>
      </div>
    </div>
  );
}

function SubformSalida({ onGuardar, onCancelar, procesando }) {
  const [tipo, setTipo] = useState("renuncia");
  const [motivo, setMotivo] = useState("");
  const [cerrarPlaza, setCerrarPlaza] = useState(false);
  return (
    <div className="presupuesto-subform">
      <label>
        Tipo de salida
        <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="renuncia">Renuncia</option>
          <option value="despido">Despido</option>
          <option value="fin_contrato">Fin de contrato</option>
        </select>
      </label>
      <label>Motivo<textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
      <label className="presupuesto-checkbox-line">
        <input type="checkbox" checked={cerrarPlaza} onChange={(e) => setCerrarPlaza(e.target.checked)} />
        Cerrar la plaza (no se va a reemplazar)
      </label>
      <div className="presupuesto-form-acciones">
        <button className="peligro" disabled={procesando || !motivo} onClick={() => onGuardar({ tipo, motivo, cerrarPlaza })}>
          Registrar salida
        </button>
        <button className="presupuesto-btn-ghost" onClick={onCancelar} disabled={procesando}>Cancelar</button>
      </div>
    </div>
  );
}

function SubformEditarDatos({ plaza, asignacion, onGuardar, onCancelar, procesando }) {
  const [nombreCompleto, setNombreCompleto] = useState(asignacion.nombreCompleto);
  const [centroCosto, setCentroCosto] = useState(plaza.centroCosto);
  const [ciudad, setCiudad] = useState(plaza.ciudad);
  const [contrato, setContrato] = useState(asignacion.contrato);
  const [riesgoArl, setRiesgoArl] = useState(asignacion.riesgoArl);
  return (
    <div className="presupuesto-subform">
      <label>Nombre completo<input value={nombreCompleto} onChange={(e) => setNombreCompleto(e.target.value)} /></label>
      <label>Centro de costo<input value={centroCosto} onChange={(e) => setCentroCosto(e.target.value)} /></label>
      <label>Ciudad<input value={ciudad} onChange={(e) => setCiudad(e.target.value)} /></label>
      <label>Tipo de contrato<input value={contrato} onChange={(e) => setContrato(e.target.value)} /></label>
      <label>
        Nivel de riesgo ARL
        <select value={riesgoArl} onChange={(e) => setRiesgoArl(Number(e.target.value))}>
          <option value={1}>I</option><option value={2}>II</option><option value={3}>III</option>
          <option value={4}>IV</option><option value={5}>V</option>
        </select>
      </label>
      <div className="presupuesto-form-acciones">
        <button disabled={procesando} onClick={() => onGuardar({ nombreCompleto, centroCosto, ciudad, contrato, riesgoArl })}>
          Guardar datos
        </button>
        <button className="presupuesto-btn-ghost" onClick={onCancelar} disabled={procesando}>Cancelar</button>
      </div>
    </div>
  );
}
