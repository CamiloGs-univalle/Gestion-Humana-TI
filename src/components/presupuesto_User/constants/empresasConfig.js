// ============================================================================
// 📄 Archivo: empresasConfig.js
// 📍 Ruta: src/components/presupuesto_User/constants/empresasConfig.js
// ----------------------------------------------------------------------------
// ✅ Su función es:
//   1️⃣ Definir las empresas que maneja el módulo de Presupuesto (Proservis
//      gestiona la nómina de sus empresas cliente además de la suya propia).
//   2️⃣ Centralizar el color corporativo de cada una para que TODO el módulo
//      (botones, gráficas, chips, reporte) cambie de tema al cambiar de empresa.
// ----------------------------------------------------------------------------
// 🔧 Si se agrega una empresa nueva, solo hay que añadir una entrada aquí —
//    ningún otro archivo del módulo debería tener el nombre de una empresa
//    escrito a mano.
// ============================================================================

export const EMPRESAS_CONFIG = {
  PROSERVIS: {
    codigo: "PROSERVIS",
    nombre: "PROSERVIS TEMPORALES",
    color: "#0F8034",
    colorDim: "rgba(15,128,52,.16)",
    lightTint: "#E4F3E9",
  },
  SIAMO: {
    codigo: "SIAMO",
    nombre: "SIAMO",
    color: "#174D98",
    colorDim: "rgba(23,77,152,.16)",
    lightTint: "#E3EBF7",
  },
  AFFINE: {
    codigo: "AFFINE",
    nombre: "AFFINE S.A.S.",
    color: "#B71F48",
    colorDim: "rgba(183,31,72,.16)",
    lightTint: "#F7E4EA",
  },
};

// Empresa que se muestra por defecto al abrir el módulo.
// Proservis es quien opera el sistema, así que arranca en su propia empresa.
export const EMPRESA_POR_DEFECTO = "PROSERVIS";

// Lista en el orden en que deben aparecer las pastillas del selector.
export const ORDEN_EMPRESAS = ["PROSERVIS", "SIAMO", "AFFINE"];

/**
 * Aplica el color corporativo de la empresa como variables CSS globales.
 * Se llama cada vez que el usuario cambia de empresa en el selector.
 * @param {string} codigoEmpresa - "PROSERVIS" | "SIAMO" | "AFFINE"
 */
export function aplicarTemaEmpresa(codigoEmpresa) {
  const meta = EMPRESAS_CONFIG[codigoEmpresa];
  if (!meta) return;
  document.documentElement.style.setProperty("--presupuesto-color", meta.color);
  document.documentElement.style.setProperty("--presupuesto-color-dim", meta.colorDim);
}
