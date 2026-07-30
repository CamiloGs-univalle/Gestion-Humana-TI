// ============================================================================
// 📄 Archivo: FormularioNuevoEmpleado.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/Personas/FormularioNuevoEmpleado.jsx
// ============================================================================

import { useState } from "react";

const CONTRATOS = [
  "CONTRATO TERMINO INDEFINIDO",
  "CONTRATO OBRA O LABOR",
  "CONTRATO TERMINO FIJO",
  "CONTRATO ESPECIAL A TERMINO FIJO",
];

export default function FormularioNuevoEmpleado({ centrosExistentes, ciudadesExistentes, onGuardar, onCancelar }) {
  const [form, setForm] = useState({
    documento: "",
    nombreCompleto: "",
    cargo: "",
    centroCosto: centrosExistentes[0] || "",
    ciudad: ciudadesExistentes[0] || "",
    contrato: CONTRATOS[0],
    riesgoArl: 1,
    salarioBase: "",
    bono: 0,
    fechaInicio: new Date().toISOString().slice(0, 10),
    motivo: "",
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  function actualizar(campo, valor) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  async function manejarGuardar() {
    if (!form.documento || !form.nombreCompleto || !form.cargo || !form.salarioBase) {
      setError("Completa al menos cédula, nombre, cargo y salario.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await onGuardar({
        ...form,
        tipoIngreso: "nuevo_ingreso",
        motivo: form.motivo || "Nuevo ingreso registrado manualmente.",
      });
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  }

  return (
    <div className="presupuesto-form-panel">
      <h3>Registrar nuevo empleado</h3>
      <div className="presupuesto-form-grid">
        <label>
          Cédula
          <input value={form.documento} onChange={(e) => actualizar("documento", e.target.value)} />
        </label>
        <label>
          Nombre completo
          <input value={form.nombreCompleto} onChange={(e) => actualizar("nombreCompleto", e.target.value)} />
        </label>
        <label>
          Cargo
          <input value={form.cargo} onChange={(e) => actualizar("cargo", e.target.value)} />
        </label>
        <label>
          Centro de costo
          <input
            value={form.centroCosto}
            onChange={(e) => actualizar("centroCosto", e.target.value)}
            list="centros-existentes"
          />
          <datalist id="centros-existentes">
            {centrosExistentes.map((c) => <option key={c} value={c} />)}
          </datalist>
        </label>
        <label>
          Ciudad
          <input
            value={form.ciudad}
            onChange={(e) => actualizar("ciudad", e.target.value)}
            list="ciudades-existentes"
          />
          <datalist id="ciudades-existentes">
            {ciudadesExistentes.map((c) => <option key={c} value={c} />)}
          </datalist>
        </label>
        <label>
          Tipo de contrato
          <select value={form.contrato} onChange={(e) => actualizar("contrato", e.target.value)}>
            {CONTRATOS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label>
          Nivel de riesgo ARL
          <select value={form.riesgoArl} onChange={(e) => actualizar("riesgoArl", Number(e.target.value))}>
            <option value={1}>I — 0.522%</option>
            <option value={2}>II — 1.044%</option>
            <option value={3}>III — 2.436%</option>
            <option value={4}>IV — 4.350%</option>
            <option value={5}>V — 6.960%</option>
          </select>
        </label>
        <label>
          Salario mensual
          <input type="number" value={form.salarioBase} onChange={(e) => actualizar("salarioBase", e.target.value)} />
        </label>
        <label>
          Bonificación (opcional)
          <input type="number" value={form.bono} onChange={(e) => actualizar("bono", e.target.value)} />
        </label>
        <label>
          Fecha de ingreso
          <input type="date" value={form.fechaInicio} onChange={(e) => actualizar("fechaInicio", e.target.value)} />
        </label>
      </div>
      <label className="presupuesto-form-full">
        Motivo / nota (opcional)
        <textarea rows={2} value={form.motivo} onChange={(e) => actualizar("motivo", e.target.value)} />
      </label>

      {error && <p style={{ color: "#DD5C53" }}>{error}</p>}

      <div className="presupuesto-form-acciones">
        <button className="presupuesto-btn-primario" onClick={manejarGuardar} disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar empleado"}
        </button>
        <button className="presupuesto-btn-ghost" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
