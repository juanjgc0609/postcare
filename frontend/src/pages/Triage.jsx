import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/pages/Triage.jsx
// HU-09: Triaje de Pacientes (Semáforo)
//
// Criterios de aceptación cubiertos:
//   ✓ Tabla con todos los pacientes activos
//   ✓ Pacientes Rojo siempre al tope
//   ✓ Fila parpadea al recibir nueva alerta (nuevo_rojo detectado por polling)
//   ✓ Filtro exclusivo para estado Rojo
//
// Agrega la ruta en App.jsx:
//   <Route path="/dashboard/triage" element={<Triage />} />
// ─────────────────────────────────────────────────────────────────────────────

// Orden de severidad: rojo=0, amarillo=1, verde=2
const STATUS_ORDER = { rojo: 0, amarillo: 1, verde: 2 };

const BADGE = {
  verde:    "bg-green-100 text-green-700",
  amarillo: "bg-amber-100 text-amber-700",
  rojo:     "bg-red-100 text-red-700",
};

const LABEL = { verde: "Verde", amarillo: "Amarillo", rojo: "Rojo" };

// Dot de semáforo
function StatusDot({ status }) {
  const colors = { verde: "bg-green-500", amarillo: "bg-amber-400", rojo: "bg-red-500" };
  return (
    <span
      className={`inline-block w-2.5 h-2.5 rounded-full mr-1.5 ${colors[status] ?? "bg-gray-400"} ${
        status === "rojo" ? "animate-pulse" : ""
      }`}
    />
  );
}

export default function Triage() {
  const [patients, setPatients]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [filterRojo, setFilterRojo] = useState(false);
  // IDs que acaban de pasar a rojo (para highlight de fila nueva)
  const [newRed, setNewRed]         = useState(new Set());
  const prevStatusRef               = useRef({});

  function sortPatients(list) {
    return [...list].sort(
      (a, b) =>
        (STATUS_ORDER[a.board_status] ?? 9) -
        (STATUS_ORDER[b.board_status] ?? 9)
    );
  }

  async function reload() {
    try {
      const data = await api.getPatients();
      const sorted = sortPatients(data);

      // Detectar nuevos rojos para activar el highlight
      const prev = prevStatusRef.current;
      const freshRed = new Set();
      sorted.forEach((p) => {
        if (p.board_status === "rojo" && prev[p.id] && prev[p.id] !== "rojo") {
          freshRed.add(p.id);
        }
        prev[p.id] = p.board_status;
      });
      prevStatusRef.current = prev;

      if (freshRed.size > 0) {
        setNewRed((existing) => new Set([...existing, ...freshRed]));
        // El highlight dura 8 segundos y luego se apaga
        setTimeout(
          () =>
            setNewRed((existing) => {
              const next = new Set(existing);
              freshRed.forEach((id) => next.delete(id));
              return next;
            }),
          8000
        );
      }

      setPatients(sorted);
    } catch (err) {
      console.error("Error cargando triaje:", err);
    }
  }

  useEffect(() => {
    reload().finally(() => setLoading(false));
    const interval = setInterval(reload, 10000);
    return () => clearInterval(interval);
  }, []);

  const displayed = filterRojo
    ? patients.filter((p) => p.board_status === "rojo")
    : patients;

  const countRojo    = patients.filter((p) => p.board_status === "rojo").length;
  const countAmarillo = patients.filter((p) => p.board_status === "amarillo").length;
  const countVerde   = patients.filter((p) => p.board_status === "verde").length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Encabezado */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Triaje de pacientes</h1>
          <p className="text-sm text-gray-500 mt-1">
            Actualización automática cada 10 s · {patients.length} paciente
            {patients.length !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Filtro Rojo */}
        <button
          onClick={() => setFilterRojo((v) => !v)}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
            filterRojo
              ? "bg-red-100 border-red-300 text-red-700"
              : "border-gray-300 text-gray-600 hover:bg-gray-50"
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              filterRojo ? "bg-red-500 animate-pulse" : "bg-gray-400"
            }`}
          />
          {filterRojo ? "Mostrando solo rojo" : "Filtrar por rojo"}
        </button>
      </div>

      {/* Contadores */}
      <div className="grid grid-cols-3 gap-4">
        <SummaryCard count={countRojo}    label="Rojo"    colorNum="text-red-600"   colorBg="bg-red-50 border-red-100" />
        <SummaryCard count={countAmarillo} label="Amarillo" colorNum="text-amber-600" colorBg="bg-amber-50 border-amber-100" />
        <SummaryCard count={countVerde}   label="Verde"   colorNum="text-green-600" colorBg="bg-green-50 border-green-100" />
      </div>

      {/* Tabla */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                Estado
              </th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                Paciente
              </th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                Documento
              </th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                Protocolo
              </th>
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                Cirugía
              </th>
              <th className="px-6 py-3" />
            </tr>
          </thead>
          <tbody>
            {displayed.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center text-sm text-gray-400">
                  {filterRojo
                    ? "No hay pacientes en estado rojo en este momento."
                    : "No hay pacientes registrados."}
                </td>
              </tr>
            )}

            {displayed.map((p) => (
              <tr
                key={p.id}
                className={`border-b border-gray-50 transition-colors ${
                  newRed.has(p.id)
                    ? "bg-red-50"                           // highlight de nuevo rojo
                    : p.board_status === "rojo"
                      ? "bg-red-50/60 hover:bg-red-50"     // rojo persistente suave
                      : "hover:bg-gray-50"
                }`}
              >
                {/* Semáforo */}
                <td className="px-6 py-4">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                      BADGE[p.board_status] ?? "bg-gray-100 text-gray-600"
                    }`}
                  >
                    <StatusDot status={p.board_status} />
                    {LABEL[p.board_status] ?? p.board_status}
                  </span>
                </td>

                <td className="px-6 py-4 text-sm font-medium text-gray-900">
                  {p.name}
                </td>
                <td className="px-6 py-4 text-sm text-gray-500">
                  {p.document_number}
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">
                  {p.surgery_type}
                </td>
                <td className="px-6 py-4 text-sm text-gray-500">
                  {new Date(p.surgery_date).toLocaleDateString("es-CO")}
                </td>
                <td className="px-6 py-4 text-right">
                  <Link
                    to={`/dashboard/patient/${p.id}`}
                    className="text-sm text-primary hover:text-primary-dark font-medium"
                  >
                    Ver detalle
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Tarjeta resumen por color ─────────────────────────────────────────────────
function SummaryCard({ count, label, colorNum, colorBg }) {
  return (
    <div className={`rounded-xl border p-4 text-center ${colorBg}`}>
      <p className={`text-3xl font-bold ${colorNum}`}>{count}</p>
      <p className="text-xs text-gray-500 mt-1 uppercase tracking-wide">{label}</p>
    </div>
  );
}