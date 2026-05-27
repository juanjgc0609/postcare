import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";

// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/pages/PatientDetail.jsx
// HU-16: Historial Clínico Digital del Paciente
//
// Criterios cubiertos:
//   ✓ Interacciones de más reciente a más antigua
//   ✓ Filtro (interruptor) para mostrar solo alertas
//   ✓ Fotos como miniaturas ampliables (preparado para HU-05)
//   ✓ Máx 20 registros iniciales + "Cargar más" para los siguientes
// ─────────────────────────────────────────────────────────────────────────────

export default function PatientDetail() {
  const { id } = useParams();

  // Datos base del paciente
  const [data, setData]           = useState(null);
  const [loading, setLoading]     = useState(true);

  // HU-16: historial paginado
  const [history, setHistory]     = useState([]);
  const [histPage, setHistPage]   = useState(1);
  const [histHasMore, setHistHasMore] = useState(false);
  const [histLoading, setHistLoading] = useState(false);
  const [onlyAlerts, setOnlyAlerts]   = useState(false);

  // HU-16: lightbox de fotos
  const [lightbox, setLightbox]   = useState(null);

  // Mensajería (HU-11)
  const [messages, setMessages]   = useState([]);
  const [msgText, setMsgText]     = useState("");
  const [sending, setSending]     = useState(false);
  const messagesEndRef            = useRef(null);

  // Medicamentos (HU-04)
  const [medications, setMedications]     = useState([]);
  const [reminderHistory, setReminderHistory] = useState([]);
  const [medForm, setMedForm]             = useState({ name: "", dose: "", times: "" });
  const [addingMed, setAddingMed]         = useState(false);

  // Citas (HU-07)
  const [appointments, setAppointments]   = useState([]);
  const [apptForm, setApptForm]           = useState({ appointment_at: "", location: "" });
  const [addingAppt, setAddingAppt]       = useState(false);

  // ── Carga inicial ─────────────────────────────────────────────────────────
  useEffect(() => {
    Promise.all([
      api.getPatient(id),
      api.getMessages(id),
      api.getMedications(id),
      api.getReminderHistory(id),
      api.getAppointments(id),
    ])
      .then(([patData, msgs, meds, remHistory, appts]) => {
        setData(patData);
        setMessages(msgs);
        setMedications(meds);
        setReminderHistory(remHistory);
        setAppointments(appts);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  // ── HU-16: cargar página de historial ────────────────────────────────────
  async function loadHistory(page, alertsOnly, reset = false) {
    setHistLoading(true);
    try {
      const res = await api.getPatientHistory(id, page, alertsOnly);
      setHistory((prev) => (reset ? res.items : [...prev, ...res.items]));
      setHistPage(page);
      setHistHasMore(res.has_more);
    } catch (err) {
      console.error("Error cargando historial:", err);
    } finally {
      setHistLoading(false);
    }
  }

  // Cargar historial al montar y cuando cambia el filtro
  useEffect(() => {
    loadHistory(1, onlyAlerts, true);
  }, [id, onlyAlerts]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Polling de mensajes cada 4 s ─────────────────────────────────────────
  useEffect(() => {
    const interval = setInterval(() => {
      const lastId = messages.length > 0 ? messages[messages.length - 1].id : 0;
      api.getMessages(id, lastId)
        .then((newMsgs) => {
          if (newMsgs.length > 0) setMessages((prev) => [...prev, ...newMsgs]);
        })
        .catch(console.error);
    }, 4000);
    return () => clearInterval(interval);
  }, [id, messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Enviar mensaje (HU-11) ────────────────────────────────────────────────
  async function handleSend(e) {
    e.preventDefault();
    if (!msgText.trim() || sending) return;
    setSending(true);
    try {
      const msg = await api.sendMessage(id, "doctor", msgText.trim());
      setMessages((prev) => [...prev, msg]);
      setMsgText("");
    } catch (err) { console.error(err); }
    finally { setSending(false); }
  }

  // ── Agregar medicamento ───────────────────────────────────────────────────
  async function handleAddMed(e) {
    e.preventDefault();
    if (!medForm.name || !medForm.dose || !medForm.times) return;
    setAddingMed(true);
    try {
      const times = medForm.times.split(",").map((t) => t.trim());
      const med   = await api.addMedication(id, medForm.name, medForm.dose, times);
      setMedications((prev) => [...prev, med]);
      setMedForm({ name: "", dose: "", times: "" });
    } catch (err) { console.error(err); }
    finally { setAddingMed(false); }
  }

  async function handleDeleteMed(medId) {
    try {
      await api.deleteMedication(medId);
      setMedications((prev) => prev.filter((m) => m.id !== medId));
    } catch (err) { console.error(err); }
  }

  async function handleAddAppt(e) {
    e.preventDefault();
    if (!apptForm.appointment_at || !apptForm.location) return;
    setAddingAppt(true);
    try {
      const appt = await api.createAppointment(id, apptForm.appointment_at, apptForm.location);
      setAppointments((prev) => [...prev, appt]);
      setApptForm({ appointment_at: "", location: "" });
    } catch (err) { console.error(err); }
    finally { setAddingAppt(false); }
  }

  // ── Guards ────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (!data) return <p className="text-gray-500">Paciente no encontrado.</p>;

  const { patient, alerts } = data;

  const reminderColor = {
    taken:   "bg-green-100 text-green-700",
    omitted: "bg-red-100 text-red-700",
    pending: "bg-amber-100 text-amber-700",
  };
  const reminderLabel = { taken: "Tomada", omitted: "Omitida", pending: "Pendiente" };

  return (
    <div className="space-y-8">

      {/* Breadcrumb */}
      <div className="flex items-center gap-4">
        <Link to="/dashboard" className="text-sm text-gray-500 hover:text-primary">
          &larr; Volver
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">{patient.name}</h1>
      </div>

      {/* Info + alertas activas */}
      <div className="grid md:grid-cols-2 gap-6">

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Información del paciente</h2>
          <dl className="space-y-3">
            {[
              ["Documento",       patient.document_number],
              ["Teléfono",        patient.phone],
              ["Cirugía",         patient.surgery_type],
              ["Fecha de cirugía", new Date(patient.surgery_date).toLocaleDateString("es-CO")],
              ["Estado",          patient.status === "active" ? "Activo" : "Pendiente"],
              ["Onboarding",      patient.onboarded ? "Completado" : "Pendiente"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-sm text-gray-500">{label}</dt>
                <dd className="text-sm font-medium text-gray-900">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Alertas ({alerts.length})
          </h2>
          {alerts.length === 0 ? (
            <p className="text-sm text-gray-500">Sin alertas registradas.</p>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`p-3 rounded-lg border-l-4 ${
                    alert.status === "active"
                      ? "border-l-danger bg-red-50"
                      : "border-l-gray-300 bg-gray-50"
                  }`}
                >
                  <span className={`text-xs font-medium ${alert.status === "active" ? "text-red-700" : "text-gray-500"}`}>
                    {alert.alert_type === "sos" ? "S.O.S." : "Alerta"} ·{" "}
                    {alert.status === "active" ? "Activa" : alert.status === "cancelled" ? "Cancelada" : "Resuelta"}
                  </span>
                  <p className="text-sm text-gray-700">{alert.message}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {new Date(alert.created_at).toLocaleString("es-CO")}
                  </p>
                  {alert.resolved_at && (
                    <div className="mt-2 pt-2 border-t border-gray-200 text-xs text-gray-600 space-y-0.5">
                      <p><strong>Cerrada por:</strong> {alert.resolved_by || "—"}</p>
                      <p><strong>Cuándo:</strong> {new Date(alert.resolved_at).toLocaleString("es-CO")}</p>
                      {alert.resolution_note && (
                        <p><strong>Nota:</strong> {alert.resolution_note}</p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── HU-16: Historial clínico paginado ───────────────────────────── */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">

        {/* Encabezado con filtro */}
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-gray-900">Historial clínico</h2>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <span className="text-sm text-gray-600">Solo alertas</span>
            <div
              onClick={() => setOnlyAlerts((v) => !v)}
              className={`relative w-10 h-5 rounded-full transition-colors ${
                onlyAlerts ? "bg-primary" : "bg-gray-200"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                  onlyAlerts ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </div>
          </label>
        </div>

        {/* Lista de registros */}
        {history.length === 0 && !histLoading && (
          <p className="text-sm text-gray-500 py-6 text-center">
            {onlyAlerts ? "Sin alertas en el historial." : "Aún no hay registros de seguimiento."}
          </p>
        )}

        <div className="space-y-4">
          {history.map((item) =>
            onlyAlerts
              ? <AlertHistoryRow key={item.id} item={item} />
              : <RecordHistoryRow key={item.id} item={item} onPhotoClick={setLightbox} />
          )}
        </div>

        {/* Cargar más */}
        {histHasMore && (
          <div className="mt-6 text-center">
            <button
              onClick={() => loadHistory(histPage + 1, onlyAlerts)}
              disabled={histLoading}
              className="px-5 py-2 border border-gray-300 rounded-xl text-sm text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              {histLoading ? "Cargando…" : "Cargar más registros"}
            </button>
          </div>
        )}
        {histLoading && history.length === 0 && (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {/* Medicamentos */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Medicamentos</h2>

        {medications.length > 0 && (
          <table className="w-full mb-6">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left text-xs font-medium text-gray-500 uppercase pb-2">Medicamento</th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase pb-2">Dosis</th>
                <th className="text-left text-xs font-medium text-gray-500 uppercase pb-2">Horarios</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {medications.map((med) => (
                <tr key={med.id} className="border-b border-gray-50">
                  <td className="py-3 text-sm font-medium text-gray-900">{med.name}</td>
                  <td className="py-3 text-sm text-gray-600">{med.dose}</td>
                  <td className="py-3 text-sm text-gray-600">{med.schedule_times.join(", ")}</td>
                  <td className="py-3 text-right">
                    <button
                      onClick={() => handleDeleteMed(med.id)}
                      className="text-xs text-gray-400 hover:text-danger transition-colors"
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <form onSubmit={handleAddMed} className="flex flex-wrap gap-3 items-end">
          {[
            { key: "name",  label: "Nombre",    placeholder: "Ej: Acetaminofén" },
            { key: "dose",  label: "Dosis",     placeholder: "Ej: 500 mg"      },
            { key: "times", label: "Horarios (separados por coma)", placeholder: "Ej: 08:00, 16:00" },
          ].map(({ key, label, placeholder }) => (
            <div key={key} className="flex-1 min-w-[130px]">
              <label className="block text-xs text-gray-500 mb-1">{label}</label>
              <input
                type="text"
                value={medForm[key]}
                onChange={(e) => setMedForm({ ...medForm, [key]: e.target.value })}
                placeholder={placeholder}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>
          ))}
          <button
            type="submit"
            disabled={addingMed || !medForm.name || !medForm.dose || !medForm.times}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50"
          >
            Agregar
          </button>
        </form>
      </div>

      {/* Historial de adherencia a medicamentos */}
      {reminderHistory.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Historial de medicación</h2>
          <div className="space-y-2">
            {reminderHistory.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2 border-b border-gray-50">
                <div>
                  <span className="text-sm font-medium text-gray-900">{r.medication_name}</span>
                  <span className="text-sm text-gray-500 ml-2">{r.medication_dose}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-400">
                    {new Date(r.scheduled_at).toLocaleString("es-CO", {
                      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
                    })}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${reminderColor[r.status] || "bg-gray-100 text-gray-600"}`}>
                    {reminderLabel[r.status] || r.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Citas de control (HU-07) */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Citas de control</h2>

        {appointments.length > 0 && (
          <div className="space-y-2 mb-5">
            {appointments.map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2 border-b border-gray-50">
                <div>
                  <span className="text-sm font-medium text-gray-900">
                    {new Date(a.appointment_at).toLocaleString("es-CO", {
                      weekday: "short", day: "numeric", month: "short",
                      hour: "2-digit", minute: "2-digit",
                    })}
                  </span>
                  <span className="text-sm text-gray-500 ml-2">· {a.location}</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                  a.confirmed
                    ? "bg-green-100 text-green-700"
                    : "bg-amber-100 text-amber-700"
                }`}>
                  {a.confirmed ? "Confirmada" : "Pendiente"}
                </span>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddAppt} className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs text-gray-500 mb-1">Fecha y hora</label>
            <input
              type="datetime-local"
              value={apptForm.appointment_at}
              onChange={(e) => setApptForm({ ...apptForm, appointment_at: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs text-gray-500 mb-1">Lugar</label>
            <input
              type="text"
              value={apptForm.location}
              onChange={(e) => setApptForm({ ...apptForm, location: e.target.value })}
              placeholder="Ej: Consultorio 301"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
          <button
            type="submit"
            disabled={addingAppt || !apptForm.appointment_at || !apptForm.location}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50"
          >
            Agendar cita
          </button>
        </form>
      </div>

      {/* Mensajes al paciente (HU-11) */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Mensajes al paciente</h2>
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <div className="h-72 overflow-y-auto bg-gray-50 p-4 space-y-3">
            {messages.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-8">
                No hay mensajes aún. Escribe una instrucción para el paciente.
              </p>
            )}
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.sender === "doctor" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                  msg.sender === "doctor"
                    ? "bg-primary text-white"
                    : "bg-white border border-gray-200 text-gray-800"
                }`}>
                  <p className={`text-xs font-semibold mb-0.5 ${msg.sender === "doctor" ? "text-sky-100" : "text-primary"}`}>
                    {msg.sender === "doctor" ? "Médico" : "Paciente"}
                  </p>
                  <p className="text-sm">{msg.text}</p>
                  <p className={`text-[10px] mt-1 ${msg.sender === "doctor" ? "text-sky-200" : "text-gray-400"}`}>
                    {new Date(msg.created_at).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
          <form onSubmit={handleSend} className="flex border-t border-gray-200">
            <input
              type="text"
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder="Escribe una instrucción para el paciente..."
              className="flex-1 px-4 py-3 text-sm focus:outline-none"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={sending || !msgText.trim()}
              className="px-6 py-3 bg-primary text-white text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50"
            >
              Enviar
            </button>
          </form>
        </div>
      </div>

      {/* ── Lightbox de fotos (HU-05, preparado) ─────────────────────────── */}
      {lightbox && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="relative max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
            <img src={lightbox} alt="Foto de herida" className="w-full rounded-xl shadow-2xl" />
            <button
              onClick={() => setLightbox(null)}
              className="absolute top-3 right-3 bg-white/90 hover:bg-white rounded-full p-1.5 shadow transition-colors"
            >
              <svg className="w-5 h-5 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

// ── Fila de registro de síntomas (con soporte de fotos) ───────────────────────
function RecordHistoryRow({ item, onPhotoClick }) {
  const photos = item.photos ?? [];

  return (
    <div className="border border-gray-100 rounded-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-gray-900">
          {new Date(item.date).toLocaleDateString("es-CO", {
            weekday: "short", day: "numeric", month: "long",
          })}
        </span>
        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
          item.status === "completed" ? "bg-green-100 text-green-700"
          : item.status === "incomplete" ? "bg-red-100 text-red-700"
          : "bg-amber-100 text-amber-700"
        }`}>
          {item.status === "completed" ? "Completado"
            : item.status === "incomplete" ? "Incompleto"
            : "En progreso"}
        </span>
      </div>

      {item.answers?.length > 0 && (
        <div className="space-y-2">
          {item.answers.map((answer) => (
            <div key={answer.id} className="flex justify-between text-sm">
              <span className="text-gray-600">{answer.question_text}</span>
              <span className="font-medium text-gray-900">{answer.answer_value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Miniaturas de fotos (HU-05) */}
      {photos.length > 0 && (
        <div className="flex gap-2 mt-3 flex-wrap">
          {photos.map((p) => (
            <button
              key={p.id}
              onClick={() => onPhotoClick(p.url)}
              className="w-16 h-16 rounded-lg overflow-hidden border border-gray-200 hover:border-primary transition-colors focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <img src={p.url} alt="Herida" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Fila de alerta en el historial ────────────────────────────────────────────
function AlertHistoryRow({ item }) {
  return (
    <div className="border-l-4 border-gray-300 pl-3 py-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-gray-500">
          {item.alert_type === "sos" ? "S.O.S." : "Alerta"} ·{" "}
          {item.status === "cancelled" ? "Cancelada" : "Resuelta"}
        </span>
        <span className="text-xs text-gray-400">
          {item.resolved_at && new Date(item.resolved_at).toLocaleString("es-CO")}
        </span>
      </div>
      <p className="text-sm text-gray-700 mt-1">{item.message}</p>
      <p className="text-xs text-gray-600 mt-1">
        Cerrada por <strong>{item.resolved_by || "—"}</strong>
      </p>
      {item.resolution_note && (
        <p className="text-xs text-gray-500 mt-0.5 italic">"{item.resolution_note}"</p>
      )}
    </div>
  );
}