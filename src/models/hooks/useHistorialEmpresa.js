// ============================================================================
// 📄 Archivo: useHistorialEmpresa.js
// 📍 Ruta: src/models/hooks/useHistorialEmpresa.js
// ----------------------------------------------------------------------------
// ✅ Trae el historial completo (asignaciones + ajustes) de todas las plazas
//    de una empresa. A diferencia de usePresupuestoPlazas (que es en tiempo
//    real con onSnapshot para el estado ACTUAL), este es de carga puntual —
//    lo usan las vistas que reconstruyen periodos pasados (Dashboard,
//    Comparativo, Línea de tiempo), donde una recarga manual tras cada
//    acción es suficiente y mucho más simple que sincronizar en tiempo real
//    varias subcolecciones a la vez.
// ============================================================================

import { useCallback, useEffect, useState } from "react";
import { obtenerHistorialCompletoEmpresa } from "../firebase/presupuestoPlazasService";

export function useHistorialEmpresa(empresaCodigo) {
  const [historial, setHistorial] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const recargar = useCallback(() => {
    if (!empresaCodigo) return;
    setCargando(true);
    setError(null);
    obtenerHistorialCompletoEmpresa(empresaCodigo)
      .then(setHistorial)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, [empresaCodigo]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { historial, cargando, error, recargar };
}
