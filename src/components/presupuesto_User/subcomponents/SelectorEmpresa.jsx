// ============================================================================
// 📄 Archivo: SelectorEmpresa.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/SelectorEmpresa.jsx
// ----------------------------------------------------------------------------
// ✅ Pastillas para cambiar de empresa. Al hacer clic, avisa al padre
//    (PresupuestoUser) quién debe encargarse de aplicar el tema y recargar
//    los datos de esa empresa.
// ============================================================================

import { EMPRESAS_CONFIG, ORDEN_EMPRESAS } from "../constants/empresasConfig";
import "../styles/presupuesto.css";

export default function SelectorEmpresa({ empresaActual, onCambiarEmpresa }) {
  return (
    <div className="presupuesto-selector-empresa">
      {ORDEN_EMPRESAS.map((codigo) => {
        const meta = EMPRESAS_CONFIG[codigo];
        const activa = codigo === empresaActual;
        return (
          <button
            key={codigo}
            type="button"
            className={`presupuesto-pill-empresa ${activa ? "activa" : ""}`}
            style={{ "--pill-color": meta.color }}
            onClick={() => onCambiarEmpresa(codigo)}
          >
            <span className="dot" style={{ background: meta.color }} />
            {meta.nombre}
          </button>
        );
      })}
    </div>
  );
}
