// ============================================================================
// 📄 Archivo: DropzoneExcel.jsx
// 📍 Ruta: src/components/presupuesto_User/subcomponents/ImportarExcel/DropzoneExcel.jsx
// ----------------------------------------------------------------------------
// ✅ Zona para soltar o seleccionar el .xlsx. Solo se encarga de entregar
//    el File al padre — el parseo lo hace PresupuestoExcelService.
// ============================================================================

import { useRef, useState } from "react";
import "../../styles/presupuesto.css";

export default function DropzoneExcel({ onArchivoSeleccionado, deshabilitado }) {
  const inputRef = useRef(null);
  const [arrastrando, setArrastrando] = useState(false);

  const manejarArchivo = (archivo) => {
    if (!archivo) return;
    const esExcel = /\.xlsx?$/i.test(archivo.name);
    if (!esExcel) {
      alert("Sube un archivo .xlsx o .xls");
      return;
    }
    onArchivoSeleccionado(archivo);
  };

  return (
    <div
      className={`presupuesto-dropzone ${arrastrando ? "arrastrando" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setArrastrando(true);
      }}
      onDragLeave={() => setArrastrando(false)}
      onDrop={(e) => {
        e.preventDefault();
        setArrastrando(false);
        manejarArchivo(e.dataTransfer.files?.[0]);
      }}
      onClick={() => !deshabilitado && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls"
        style={{ display: "none" }}
        disabled={deshabilitado}
        onChange={(e) => manejarArchivo(e.target.files?.[0])}
      />
      <p>
        <strong>Haz clic aquí</strong> o arrastra el Excel que descargaste
        del sistema de nómina (formato "activos" o Planilla IF8006).
      </p>
    </div>
  );
}
