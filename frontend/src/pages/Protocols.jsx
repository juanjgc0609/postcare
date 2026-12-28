import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../contexts/AuthContext";

function plural(count, singular, pluralForm) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function ProtocolCard({ protocol }) {
  const [open, setOpen] = useState(false);
  const [questions, setQuestions] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    if (questions || error) {
      setOpen((value) => !value);
      return;
    }
    setOpen(true);
    setLoading(true);
    try {
      setQuestions(await api.getProtocolQuestions(protocol.surgery_type));
    } catch (err) {
      setError(err.error || "No fue posible cargar las preguntas.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
      <button
        onClick={toggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between px-6 py-5 hover:bg-gray-50 transition-colors text-left"
      >
        <div>
          <p className="font-semibold text-gray-900">{protocol.surgery_type}</p>
          <p className="text-xs text-gray-500 mt-0.5">
            {plural(protocol.question_count, "pregunta", "preguntas")} ·{" "}
            <span className={protocol.patient_count > 0 ? "text-primary font-medium" : ""}>
              {plural(protocol.patient_count, "paciente activo", "pacientes activos")}
            </span>
          </p>
        </div>
        <svg
          className={`w-5 h-5 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="border-t border-gray-100 px-6 pb-5">
          {loading && <p className="py-4 text-sm text-gray-400">Cargando preguntas…</p>}
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
          {questions && (
            <ol className="mt-4 space-y-4">
              {questions.map((question) => (
                <li key={question.id} className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-gray-100 text-xs text-gray-500 font-semibold flex items-center justify-center shrink-0">
                    {question.order}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm text-gray-800">{question.question_text}</p>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {question.options.map((option) => (
                        <span key={option.value} className="text-xs px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">
                          {option.label}
                        </span>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

export default function Protocols() {
  const { user } = useAuth();
  const [protocols, setProtocols] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .listProtocols()
      .then(setProtocols)
      .catch((err) => setError(err.error || "No fue posible cargar los protocolos."))
      .finally(() => setLoading(false));
  }, []);

  const canAdmit = user && ["admissions", "admin"].includes(user.role);

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Protocolos</h1>
          <p className="text-sm text-gray-500">Preguntas del seguimiento diario por tipo de cirugía</p>
        </div>
        {canAdmit && (
          <Link
            to="/admissions"
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
          >
            Nuevo paciente
          </Link>
        )}
      </div>

      {loading && <p className="py-12 text-center text-sm text-gray-400">Cargando protocolos…</p>}
      {error && <p className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-danger">{error}</p>}
      {!loading && !error && protocols.length === 0 && (
        <p className="py-12 text-center text-sm text-gray-400">No hay protocolos registrados.</p>
      )}
      {protocols.map((protocol) => (
        <ProtocolCard key={protocol.surgery_type} protocol={protocol} />
      ))}
    </div>
  );
}
