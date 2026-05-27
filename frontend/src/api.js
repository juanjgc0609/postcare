const API_BASE = "/api";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw { status: res.status, ...data };
  return data;
}

export const api = {
  // ── Onboarding (HU-01) ────────────────────────────────────────────────────
  verifyDocument: (document_number) =>
    request("/onboarding/verify", {
      method: "POST",
      body: JSON.stringify({ document_number }),
    }),

  confirmIdentity: (patient_id, confirmed) =>
    request("/onboarding/confirm", {
      method: "POST",
      body: JSON.stringify({ patient_id, confirmed }),
    }),

  // ── Cuestionario de síntomas (HU-02) ─────────────────────────────────────
  startQuestionnaire: (patient_id) =>
    request(`/symptoms/start/${patient_id}`, { method: "POST" }),

  submitAnswer: (record_id, question_id, answer_value) =>
    request("/symptoms/answer", {
      method: "POST",
      body: JSON.stringify({ record_id, question_id, answer_value }),
    }),

  getHistory: (patient_id) => request(`/symptoms/history/${patient_id}`),

  // ── S.O.S. (HU-03) ───────────────────────────────────────────────────────
  triggerSOS: (patient_id, message) =>
    request("/sos/trigger", {
      method: "POST",
      body: JSON.stringify({ patient_id, message }),
    }),

  cancelSOS: (alert_id, note) =>
    request(`/sos/cancel/${alert_id}`, {
      method: "POST",
      body: JSON.stringify({ note }),
    }),

  // ── Dashboard / pacientes (HU-09, HU-10, HU-11) ──────────────────────────
  getPatients: () => request("/dashboard/patients"),

  getPatient: (id) => request(`/dashboard/patients/${id}`),

  getAlerts: (status = "active") =>
    request(`/dashboard/alerts?status=${status}`),

  getAlert: (id) => request(`/dashboard/alerts/${id}`),

  resolveAlert: (id, { note, resolved_by, version }) =>
    request(`/dashboard/alerts/${id}/resolve`, {
      method: "POST",
      body: JSON.stringify({ note, resolved_by, version }),
    }),

  getAlertHistory: (patient_id) =>
    request(`/dashboard/alerts/history/${patient_id}`),

  getStats: () => request("/dashboard/stats"),

  // ── Mensajería bidireccional (HU-11) ─────────────────────────────────────
  sendMessage: (patient_id, sender, text) =>
    request("/messages/send", {
      method: "POST",
      body: JSON.stringify({ patient_id, sender, text }),
    }),

  getMessages: (patient_id, afterId = 0) =>
    request(`/messages/${patient_id}?after=${afterId}`),

  markMessagesRead: (patient_id) =>
    request(`/messages/${patient_id}/read`, { method: "POST" }),

  // ── Medicamentos (HU-04) ─────────────────────────────────────────────────
  getMedications: (patient_id) => request(`/medications/${patient_id}`),

  addMedication: (patient_id, name, dose, schedule_times) =>
    request("/medications/", {
      method: "POST",
      body: JSON.stringify({ patient_id, name, dose, schedule_times }),
    }),

  deleteMedication: (med_id) =>
    request(`/medications/${med_id}`, { method: "DELETE" }),

  getPendingReminders: (patient_id) =>
    request(`/medications/reminders/${patient_id}`),

  confirmTake: (reminder_id) =>
    request(`/medications/reminders/${reminder_id}/take`, { method: "POST" }),

  postponeReminder: (reminder_id) =>
    request(`/medications/reminders/${reminder_id}/postpone`, { method: "POST" }),

  getReminderHistory: (patient_id) =>
    request(`/medications/reminders/history/${patient_id}`),

  // ── Chat IA ───────────────────────────────────────────────────────────────
  chatWithAI: (patient_id, message, history) =>
    request("/chat/ai", {
      method: "POST",
      body: JSON.stringify({ patient_id, message, history }),
    }),

  // ── Registro de alta médica (HU-14) ──────────────────────────────────────
  createPatient: (patientData) =>
    request("/patients/", {
      method: "POST",
      body: JSON.stringify(patientData),
    }),

  // ── Protocolos quirúrgicos (HU-13 + HU-14) ───────────────────────────────
  getProtocols: () => request("/patients/protocols"),

  // ── Historial clínico paginado (HU-16) ───────────────────────────────────
  getPatientHistory: (patient_id, page = 1, only_alerts = false) =>
    request(
      `/dashboard/patients/${patient_id}/history?page=${page}&only_alerts=${only_alerts}`
    ),

  // ── Notificaciones del staff (HU-15) ─────────────────────────────────────
  // Usa getAlerts() con polling — no requiere endpoint adicional.
  // El contexto NotificationProvider (Layout.jsx) lo maneja internamente.

  // ── Fotos de herida (HU-05) ───────────────────────────────────────────────
  uploadWoundPhoto: (patient_id, file, record_id) => {
    const form = new FormData();
    form.append("patient_id", patient_id);
    form.append("photo", file);
    if (record_id) form.append("record_id", record_id);
    return fetch(`/api/wounds/upload`, { method: "POST", body: form })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw data;
        return data;
      });
  },

  getWoundPhotos: (patient_id) => request(`/wounds/patient/${patient_id}`),

  // ── Citas de control (HU-07) ──────────────────────────────────────────────
  getAppointments: (patient_id) => request(`/appointments/${patient_id}`),

  getUpcomingAppointment: (patient_id) => request(`/appointments/upcoming/${patient_id}`),

  createAppointment: (patient_id, appointment_at, location) =>
    request("/appointments/", {
      method: "POST",
      body: JSON.stringify({ patient_id, appointment_at, location }),
    }),

  confirmAppointment: (appt_id) =>
    request(`/appointments/${appt_id}/confirm`, { method: "POST" }),
};