// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/pages/Protocols.jsx
// HU-13: Gestión de protocolos postquirúrgicos
//
// Criterios de aceptación cubiertos:
//   ✓ Lista todos los protocolos con resumen (nombre, N° preguntas, pacientes activos)
//   ✓ Expandir protocolo muestra todas sus preguntas con orden, texto y tipo
//   ✓ Estado de carga y manejo de errores
//   ✓ Botón "nuevo paciente" lleva a /patients/new (HU-14)
//
// Endpoints usados:
//   GET /api/patients/protocols/summary
//   GET /api/patients/protocols/<surgery_type>/questions
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { useNavigate }         from "react-router-dom";

// ── Ícono por tipo de pregunta ───────────────────────────────────────────────
const TYPE_META = {
  scale:    { label: "Escala",       color: "bg-sky-100 text-sky-700"    },
  boolean:  { label: "Sí / No",      color: "bg-violet-100 text-violet-700" },
  text:     { label: "Texto libre",  color: "bg-amber-100 text-amber-700" },
  number:   { label: "Numérico",     color: "bg-green-100 text-green-700" },
  default:  { label: "Otro",         color: "bg-gray-100 text-gray-600"   },
};

function typeMeta(t) {
  return TYPE_META[t] || TYPE_META.default;
}

// ─────────────────────────────────────────────────────────────────────────────
// ProtocolCard — fila de protocolo expandible
// ─────────────────────────────────────────────────────────────────────────────
function ProtocolCard({ protocol }) {
  const [open,      setOpen]      = useState(false);
  const [questions, setQuestions] = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");

  async function loadQuestions() {
    if (questions) { setOpen((v) => !v); return; }
    setOpen(true);
    setLoading(true);
    setError("");
    try {
      const token = sessionStorage.getItem("pc_token") || "";
      const res   = await fetch(
        `/api/patients/protocols/${encodeURIComponent(protocol.surgery_type)}/questions`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Error al cargar las preguntas."); return; }
      setQuestions(data.questions || []);
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">

      {/* ── Cabecera del protocolo ─────────────────────────────────────────── */}
      <button
        onClick={loadQuestions}
        className="w-full flex items-center justify-between px-6 py-5 hover:bg-gray-50/60 transition-colors text-left"
      >
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-sky-50 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div>
            <p className="font-semibold text-gray-900">{protocol.surgery_type}</p>
            <div className="flex items-center gap-3 mt-0.5">
              <span className="text-xs text-gray-500">
                {protocol.question_count} pregunta{protocol.question_count !== 1 ? "s" : ""}
              </span>
              <span className="text-gray-200">·</span>
              <span className={`text-xs font-medium ${
                protocol.patient_count > 0 ? "text-sky-600" : "text-gray-400"
              }`}>
                {protocol.patient_count} paciente{protocol.patient_count !== 1 ? "s" : ""} activo{protocol.patient_count !== 1 ? "s" : ""}
              </span>
            </div>
          </div>
        </div>

        <svg
          className={`w-5 h-5 text-gray-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* ── Lista de preguntas ────────────────────────────────────────────── */}
      {open && (
        <div className="border-t border-gray-50 px-6 pb-5">
          {loading && (
            <div className="flex items-center gap-2 py-4 text-sm text-gray-400">
              <span className="w-4 h-4 border-2 border-gray-300 border-t-primary rounded-full animate-spin" />
              Cargando preguntas…
            </div>
          )}

          {error && (
            <p className="mt-3 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-2">
              {error}
            </p>
          )}

          {!loading && !error && questions?.length === 0 && (
            <p className="text-sm text-gray-400 py-4">
              Este protocolo no tiene preguntas registradas.
            </p>
          )}

          {!loading && !error && questions?.length > 0 && (
            <ol className="mt-4 space-y-3">
              {questions.map((q) => {
                const meta = typeMeta(q.question_type);
                return (
                  <li key={q.id} className="flex items-start gap-3">
                    {/* Número de orden */}
                    <span className="w-6 h-6 rounded-full bg-gray-100 text-xs text-gray-500 font-semibold flex items-center justify-center shrink-0 mt-0.5">
                      {q.order}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800">{q.text}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${meta.color}`}>
                          {meta.label}
                        </span>
                        {q.required && (
                          <span className="text-xs text-red-500 font-medium">Obligatoria</span>
                        )}
                        {q.alert_threshold != null && (
                          <span className="text-xs text-amber-600">
                            Alerta si ≥ {q.alert_threshold}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Protocols — página principal
// ─────────────────────────────────────────────────────────────────────────────
export default function Protocols() {
  const navigate = useNavigate();

  const [protocols, setProtocols] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState("");

  useEffect(() => {
    async function load() {
      try {
        const token = sessionStorage.getItem("pc_token") || "";
        const res   = await fetch("/api/patients/protocols/summary", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) { setError(data.error || "Error al cargar los protocolos."); return; }
        setProtocols(data.protocols || []);
      } catch {
        setError("No se pudo conectar con el servidor.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/dashboard")}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Volver"
          >
            <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <div>
            <h1 className="text-lg font-bold text-gray-900">Protocolos</h1>
            <p className="text-xs text-gray-500">HU-13 · Preguntas postquirúrgicas por tipo de cirugía</p>
          </div>
        </div>

        <button
          onClick={() => navigate("/admin/patients/new")}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Nuevo paciente
        </button>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-4">

        {/* ── Cargando ─────────────────────────────────────────────────────── */}
        {loading && (
          <div className="flex items-center justify-center py-20 gap-3 text-gray-400">
            <span className="w-5 h-5 border-2 border-gray-300 border-t-primary rounded-full animate-spin" />
            <span className="text-sm">Cargando protocolos…</span>
          </div>
        )}

        {/* ── Error ────────────────────────────────────────────────────────── */}
        {error && !loading && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* ── Sin protocolos ───────────────────────────────────────────────── */}
        {!loading && !error && protocols.length === 0 && (
          <div className="text-center py-20 text-gray-400">
            <svg className="w-12 h-12 mx-auto mb-3 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="text-sm">No hay protocolos registrados en el sistema.</p>
          </div>
        )}

        {/* ── Lista ────────────────────────────────────────────────────────── */}
        {!loading && !error && protocols.length > 0 && (
          <>
            <p className="text-sm text-gray-500">
              {protocols.length} protocolo{protocols.length !== 1 ? "s" : ""} registrado{protocols.length !== 1 ? "s" : ""}.
              Haz clic en uno para ver sus preguntas.
            </p>
            {protocols.map((p) => (
              <ProtocolCard key={p.surgery_type} protocol={p} />
            ))}
          </>
        )}
      </main>
    </div>
  );
}