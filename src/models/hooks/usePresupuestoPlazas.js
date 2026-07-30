// ============================================================================
// 📄 Archivo: usePresupuestoPlazas.js
// 📍 Ruta: src/models/hooks/usePresupuestoPlazas.js
// ----------------------------------------------------------------------------
// ✅ Su función es:
//   1️⃣ Suscribirse en tiempo real a las plazas de la empresa seleccionada.
//   2️⃣ Traer, para cada plaza, su asignación activa (quién la ocupa hoy).
//   3️⃣ Exponer {plazas, cargando, error} listo para pintar en la tabla/dashboard.
// ----------------------------------------------------------------------------
// 🔧 Se re-suscribe automáticamente cada vez que cambia `empresaCodigo`
//    (por ejemplo, al mover el selector de empresa).
// ============================================================================

import { useEffect, useState } from "react";
import {
  suscribirsePlazasPorEmpresa,
  obtenerAsignacionActivaPorPlaza,
} from "../firebase/presupuestoPlazasService";

/**
 * @param {string} empresaCodigo - "PROSERVIS" | "SIAMO" | "AFFINE"
 * @returns {{ plazas: object[], cargando: boolean, error: string|null }}
 *   Cada plaza viene con su asignación activa embebida en `plaza.asignacionActiva`
 *   (o `null` si está vacante).
 */
export function usePresupuestoPlazas(empresaCodigo) {
  const [plazas, setPlazas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!empresaCodigo) return;
    setCargando(true);
    setError(null);

    const cancelar = suscribirsePlazasPorEmpresa(empresaCodigo, async (plazasCrudas) => {
      try {
        const plazasConAsignacion = await Promise.all(
          plazasCrudas.map(async (plaza) => {
            const asignacionActiva = await obtenerAsignacionActivaPorPlaza(plaza.id);
            return { ...plaza, asignacionActiva };
          })
        );
        setPlazas(plazasConAsignacion);
        setCargando(false);
      } catch (err) {
        setError(err.message);
        setCargando(false);
      }
    });

    return () => cancelar();
  }, [empresaCodigo]);

  return { plazas, cargando, error };
}
