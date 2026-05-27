import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import ChatButtons from "../components/ChatButtons";
import ChatMessage from "../components/ChatMessage";

const PHASES = {
  DOCUMENT_INPUT: "document_input",
  CONFIRM_IDENTITY: "confirm_identity",
  ONBOARDED: "onboarded",
  QUESTIONNAIRE: "questionnaire",
  COMPLETED: "completed",
  EMERGENCY: "emergency",
  ERROR: "error",
  PHOTO_UPLOAD: "photo_upload",
  TIPS_MENU: "tips_menu",
};

// HU-06: categorías de consejos de cuidado
const CARE_TIPS = {
  "🥗 Alimentación": "Consume alimentos nutritivos, ricos en proteínas y vitaminas para favorecer la cicatrización. Mantente bien hidratado/a (al menos 8 vasos de agua al día). Evita el alcohol y el tabaco durante toda la recuperación.",
  "🚶 Actividad física": "Evita esfuerzos físicos importantes durante las primeras semanas. Puedes comenzar a caminar suavemente a partir del día 3, si tu médico lo aprueba. No levantes objetos pesados hasta que te indiquen que puedes hacerlo.",
  "🩹 Cuidado de la herida": "Mantén la herida limpia y seca. Cambia el apósito o vendaje según las indicaciones de tu médico. No rasques ni toques la herida innecesariamente. Evita mojarla directamente en la ducha hasta que cicatrice.",
  "💊 Medicamentos": "Toma los medicamentos exactamente como se te indicaron y en los horarios programados. No suspendas ningún tratamiento sin consultarlo con tu médico. Si tienes dudas sobre algún medicamento, llama a la clínica.",
  "🚨 Señales de alarma": "Consulta de inmediato si presentas: fiebre mayor de 38°C, enrojecimiento o pus en la herida, dolor intenso o en aumento, sangrado excesivo, o dificultad para respirar. En caso de emergencia, usa el botón S.O.S.",
};

export default function PatientChat() {
  const navigate = useNavigate();
  const [showSOSConfirm, setShowSOSConfirm] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: "bot",
      text: "¡Hola! Soy tu asistente de seguimiento postquirúrgico. Por favor, ingresa tu número de documento para comenzar.",
    },
  ]);
  const [input, setInput] = useState("");
  const [phase, setPhase] = useState(PHASES.DOCUMENT_INPUT);
  const [patient, setPatient] = useState(null);
  const [buttons, setButtons] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [recordId, setRecordId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastMsgId, setLastMsgId] = useState(0);
  const [questionnaireStartedAt, setQuestionnaireStartedAt] = useState(null);
  const [aiHistory, setAiHistory] = useState([]);
  const [activeSOSAlertId, setActiveSOSAlertId] = useState(null);
  const [previousPhase, setPreviousPhase] = useState(null);
  const messagesEndRef = useRef(null);
  const seenReminderIds = useRef(new Set());
  const photoInputRef = useRef(null);
  const [pendingUploadRecordId, setPendingUploadRecordId] = useState(null);
  const [tipsCategory, setTipsCategory] = useState(null);
  const [upcomingAppt, setUpcomingAppt] = useState(null);
  const apptCheckedRef = useRef(false);

  useEffect(() => {
    if (!patient || apptCheckedRef.current) return;
    apptCheckedRef.current = true;
    api.getUpcomingAppointment(patient.id).then((res) => {
      if (res.within_24h && res.appointment) {
        setUpcomingAppt({ ...res.appointment, reschedule_contact: res.reschedule_contact });
      }
    }).catch(() => {});
  }, [patient]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, buttons]);

  useEffect(() => {
    if (!patient) return;

    const interval = setInterval(async () => {
      try {
        const newMsgs = await api.getMessages(patient.id, lastMsgId);
        const doctorMsgs = newMsgs.filter((m) => m.sender === "doctor");
        if (doctorMsgs.length > 0) {
          for (const msg of doctorMsgs) {
            addMessage("doctor", msg.text);
          }
          setLastMsgId(newMsgs[newMsgs.length - 1].id);
          api.markMessagesRead(patient.id);
        }
      } catch {
        /* polling error, skip */
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [patient, lastMsgId]);

  useEffect(() => {
    if (!patient) return;

    const interval = setInterval(async () => {
      try {
        const reminders = await api.getPendingReminders(patient.id);
        const newOnes = reminders.filter((r) => !seenReminderIds.current.has(r.id));
        if (newOnes.length > 0) {
          for (const r of newOnes) {
            addMessage(
              "medication",
              `Es hora de tu medicamento:\n${r.medication_name} - ${r.medication_dose}`,
            );
            seenReminderIds.current.add(r.id);
          }
          const last = newOnes[newOnes.length - 1];
          const btns = [
            { label: "Ya la tomé", value: `med_take_${last.id}` },
          ];
          if (!last.postponed) {
            btns.push({ label: "Posponer 1 hora", value: `med_postpone_${last.id}` });
          }
          if (phase !== PHASES.QUESTIONNAIRE && phase !== PHASES.EMERGENCY) {
            setButtons(btns);
          }
        }
      } catch {
        /* skip */
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [patient, phase]);

  useEffect(() => {
    if (!questionnaireStartedAt || phase !== PHASES.QUESTIONNAIRE) return;

    const timeout = setTimeout(() => {
      addMessage(
        "bot",
        "El cuestionario ha expirado por inactividad (más de 1 hora). Se ha marcado como incompleto."
      );
      setButtons(null);
      setCurrentQuestion(null);
      setPhase(PHASES.COMPLETED);
    }, 3600000);

    return () => clearTimeout(timeout);
  }, [questionnaireStartedAt, phase]);

  function addMessage(sender, text, list) {
    setMessages((prev) => [
      ...prev,
      { id: Date.now() + Math.random(), sender, text, list },
    ]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userInput = input.trim();
    setInput("");

    if (phase === PHASES.DOCUMENT_INPUT) {
      addMessage("user", userInput);
      setLoading(true);
      try {
        const data = await api.verifyDocument(userInput);
        setPatient(data.patient);
        addMessage(
          "bot",
          `He encontrado tu registro:\n\nNombre: ${data.patient.name}\nCirugía: ${data.patient.surgery_type}\nFecha: ${data.patient.surgery_date}\n\n¿Estos datos son correctos?`
        );
        setButtons([
          { label: "Sí, soy yo", value: "yes" },
          { label: "No, hay un error", value: "no" },
        ]);
        setPhase(PHASES.CONFIRM_IDENTITY);
      } catch (err) {
        if (err.status === 423) {
          addMessage("bot", err.message);
          setPhase(PHASES.ERROR);
        } else {
          addMessage(
            "bot",
            "No encuentro este documento. Comunícate con tu clínica."
          );
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    if (phase === PHASES.QUESTIONNAIRE && currentQuestion) {
      addMessage("user", userInput);
      addMessage(
        "bot",
        "Por favor usa las opciones proporcionadas para responder."
      );
      setButtons(
        currentQuestion.options.map((o) => ({ label: o.label, value: o.value }))
      );
      return;
    }

    // HU-06: activar menú de tips con la palabra "Menú"
    if (
      patient &&
      (phase === PHASES.ONBOARDED || phase === PHASES.COMPLETED) &&
      userInput.toLowerCase().trim() === "menú"
    ) {
      addMessage("user", userInput);
      addMessage("bot", "Aquí tienes las categorías de consejos de cuidado. ¿Sobre qué quieres leer?");
      setButtons(Object.keys(CARE_TIPS).map((k) => ({ label: k, value: `__tip_${k}` })));
      setPhase(PHASES.TIPS_MENU);
      return;
    }

    if (patient && (phase === PHASES.ONBOARDED || phase === PHASES.COMPLETED)) {
      addMessage("user", userInput);
      setLoading(true);
      try {
        const newHistory = [...aiHistory, { role: "user", content: userInput }];
        const data = await api.chatWithAI(patient.id, userInput, aiHistory);
        addMessage("bot", data.reply);
        setAiHistory([...newHistory, { role: "assistant", content: data.reply }]);
        if (data.suggest_sos) {
          setButtons([{ label: "🚨 Abrir S.O.S.", value: "__sos__" }]);
        }
        api.sendMessage(patient.id, "patient", userInput).catch(() => {});
      } catch (err) {
        addMessage("bot", err.error || "No pude procesar tu mensaje. Intenta de nuevo.");
      } finally {
        setLoading(false);
      }
      return;
    }
  }

  async function handleButtonSelect(option) {
    if (option.value === "__sos__") {
      setButtons(null);
      setShowSOSConfirm(true);
      return;
    }

    if (option.value === "__cancel_sos__") {
      addMessage("user", option.label);
      handleCancelFalseAlarm();
      return;
    }

    setButtons(null);
    addMessage("user", option.label);
    setLoading(true);

    try {
      if (phase === PHASES.CONFIRM_IDENTITY) {
        const confirmed = option.value === "yes";
        const data = await api.confirmIdentity(patient.id, confirmed);
        if (confirmed) {
          addMessage("bot", data.message, data.rules);
          setPhase(PHASES.ONBOARDED);
          setButtons([{ label: "Iniciar cuestionario diario", value: "start" }]);
        } else {
          addMessage("bot", data.message);
          setPhase(PHASES.ERROR);
        }
        return;
      }

      if (phase === PHASES.ONBOARDED && option.value === "start") {
        try {
          const data = await api.startQuestionnaire(patient.id);
          setRecordId(data.record_id);
          setQuestionnaireStartedAt(Date.now());
          if (data.message) addMessage("bot", data.message);
          if (data.question) {
            setCurrentQuestion(data.question);
            addMessage("bot", data.question.question_text);
            setButtons(data.question.options);
            setPhase(PHASES.QUESTIONNAIRE);
          }
        } catch {
          addMessage(
            "bot",
            "Ya completaste tu cuestionario de hoy. ¡Descansa y nos vemos mañana!"
          );
          setPhase(PHASES.COMPLETED);
        }
        return;
      }

      if (phase === PHASES.QUESTIONNAIRE && currentQuestion) {
        const data = await api.submitAnswer(
          recordId,
          currentQuestion.id,
          option.value
        );
        if (data.status === "completed") {
          addMessage("bot", data.message);
          setCurrentQuestion(null);
          setPhase(PHASES.COMPLETED);
        } else if (data.question) {
          setCurrentQuestion(data.question);
          addMessage("bot", data.question.question_text);
          setButtons(data.question.options);
        }
        return;
      }
      if (option.value?.startsWith("med_take_")) {
        const reminderId = parseInt(option.value.replace("med_take_", ""));
        const data = await api.confirmTake(reminderId);
        addMessage("bot", data.message);
        return;
      }

      if (option.value?.startsWith("med_postpone_")) {
        const reminderId = parseInt(option.value.replace("med_postpone_", ""));
        const data = await api.postponeReminder(reminderId);
        addMessage("bot", data.message);
        return;
      }

      // HU-06: mostrar contenido de consejo seleccionado
      if (option.value?.startsWith("__tip_")) {
        const category = option.value.replace("__tip_", "");
        setTipsCategory(category);
        addMessage("bot", `*${category}*\n\n${CARE_TIPS[category]}`);
        setButtons([{ label: "↩ Volver al menú", value: "__back_menu__" }]);
        return;
      }

      if (option.value === "__back_menu__") {
        addMessage("bot", "¿Sobre qué más quieres leer?");
        setButtons(Object.keys(CARE_TIPS).map((k) => ({ label: k, value: `__tip_${k}` })));
        setPhase(PHASES.TIPS_MENU);
        return;
      }

      if (option.value === "__exit_menu__") {
        setPhase(PHASES.COMPLETED);
        addMessage("bot", "¡Claro! Si necesitas más información, escribe \"Menú\" en cualquier momento.");
        return;
      }

      // HU-07: confirmar cita
      if (option.value?.startsWith("__confirm_appt_")) {
        const apptId = parseInt(option.value.replace("__confirm_appt_", ""));
        const data = await api.confirmAppointment(apptId);
        addMessage("bot", data.message);
        setUpcomingAppt(null);
        return;
      }

      if (option.value === "__reschedule_appt__") {
        addMessage("bot", `Para reagendar tu cita, comunícate con admisiones:\n📞 ${upcomingAppt?.reschedule_contact || "llama a tu clínica"}`);
        setUpcomingAppt(null);
        return;
      }

      // HU-05: usuario confirma enviar foto
      if (option.value === "__send_photo__") {
        photoInputRef.current?.click();
        return;
      }
    } catch (err) {
      addMessage("bot", err.error || "Ha ocurrido un error. Intenta de nuevo.");
      if (currentQuestion) {
        setButtons(currentQuestion.options);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handlePhotoSelect(e) {
    const file = e.target.files?.[0];
    if (!file || !patient) return;
    e.target.value = "";

    const allowed = ["image/jpeg", "image/jpg", "image/png"];
    if (!allowed.includes(file.type)) {
      addMessage("bot", "Solo se aceptan imágenes en formato JPG o PNG. Por favor intenta de nuevo.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      addMessage("bot", "La imagen supera el límite de 10 MB. Por favor usa una imagen más pequeña.");
      return;
    }

    addMessage("user", `📷 ${file.name}`);
    setLoading(true);
    try {
      const data = await api.uploadWoundPhoto(patient.id, file, pendingUploadRecordId);
      addMessage("bot", "✅ Foto recibida correctamente. El equipo médico la revisará pronto.");
      setPendingUploadRecordId(null);
      setPhase(PHASES.COMPLETED);
    } catch (err) {
      addMessage("bot", err.error || "No fue posible subir la foto. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSOS() {
    if (!patient) return;
    setShowSOSConfirm(false);
    setLoading(true);
    try {
      const data = await api.triggerSOS(patient.id);
      // HU 1: interrumpir flujo activo (cuestionario, recordatorios, AI chat).
      setPreviousPhase(phase);
      setPhase(PHASES.EMERGENCY);
      setCurrentQuestion(null);
      setQuestionnaireStartedAt(null);
      setActiveSOSAlertId(data.alert_id);
      addMessage("bot", data.message);
      setButtons([
        { label: "Cancelar falsa alarma", value: "__cancel_sos__" },
      ]);
    } catch {
      addMessage("bot", "Error al enviar la alerta. Llama al 123 de inmediato.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelFalseAlarm() {
    if (!activeSOSAlertId) return;
    setButtons(null);
    setLoading(true);
    try {
      const data = await api.cancelSOS(activeSOSAlertId, "Falsa alarma reportada por el paciente.");
      addMessage("bot", data.message);
      setActiveSOSAlertId(null);
      setPhase(previousPhase === PHASES.QUESTIONNAIRE ? PHASES.ONBOARDED : (previousPhase || PHASES.ONBOARDED));
      setPreviousPhase(null);
    } catch (err) {
      addMessage("bot", err.error || "No fue posible cancelar la alerta.");
      setButtons([{ label: "Cancelar falsa alarma", value: "__cancel_sos__" }]);
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem("role");
    navigate("/login");
  }

  const showInput =
    phase === PHASES.DOCUMENT_INPUT ||
    phase === PHASES.ONBOARDED ||
    phase === PHASES.COMPLETED ||
    (phase === PHASES.QUESTIONNAIRE && !buttons);

  const sosDisabled = phase === PHASES.EMERGENCY || loading;

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 to-white flex flex-col">
      <header className="bg-white shadow-sm border-b border-gray-200 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center">
              <span className="text-white font-bold text-lg">P</span>
            </div>
            <div>
              <h1 className="font-semibold text-gray-900">PostCare Bot</h1>
              <p className="text-xs text-green-500">En línea</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-600 hover:text-danger rounded-lg hover:bg-red-50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Salir
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-2xl mx-auto">
          {messages.map((msg) => (
            <ChatMessage key={msg.id} message={msg} />
          ))}
          {buttons && (
            <ChatButtons
              options={buttons}
              onSelect={handleButtonSelect}
              disabled={loading}
            />
          )}
          {loading && (
            <div className="flex justify-start mb-3">
              <div className="bg-white shadow-sm border border-gray-100 rounded-2xl px-4 py-3">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                  <span
                    className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                    style={{ animationDelay: "0.15s" }}
                  />
                  <span
                    className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                    style={{ animationDelay: "0.3s" }}
                  />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {showInput && (
        <div className="border-t border-gray-200 bg-white px-4 py-3">
          <form
            onSubmit={handleSubmit}
            className="max-w-2xl mx-auto flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                phase === PHASES.DOCUMENT_INPUT
                  ? "Ingresa tu número de documento..."
                  : "Escribe un mensaje..."
              }
              className="flex-1 rounded-full border border-gray-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-6 py-2 bg-primary text-white rounded-full text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50"
            >
              Enviar
            </button>
          </form>
        </div>
      )}

      {/* HU-05: hidden file input for photo upload */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/jpeg,image/png"
        className="hidden"
        onChange={handlePhotoSelect}
      />

      {/* HU-05: photo attachment button (visible when onboarded) */}
      {patient && (phase === PHASES.ONBOARDED || phase === PHASES.COMPLETED) && (
        <button
          onClick={() => {
            addMessage("bot", "Por favor adjunta una foto de la herida (JPG o PNG, máx 10 MB).");
            setButtons([{ label: "📷 Adjuntar foto", value: "__send_photo__" }]);
          }}
          title="Enviar foto de herida"
          className="fixed bottom-28 right-6 w-12 h-12 bg-white border border-gray-200 text-gray-600 rounded-full shadow hover:shadow-md hover:text-primary transition-all flex items-center justify-center z-40"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>
      )}

      {/* HU-07: appointment reminder banner */}
      {upcomingAppt && (
        <div className="fixed bottom-28 left-4 right-20 mx-auto max-w-lg bg-white border border-sky-200 rounded-xl shadow-lg p-4 z-40">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-sky-100 rounded-full flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900">Recordatorio de cita</p>
              <p className="text-xs text-gray-600 mt-0.5">
                {new Date(upcomingAppt.appointment_at).toLocaleString("es-CO", {
                  weekday: "long", day: "numeric", month: "long",
                  hour: "2-digit", minute: "2-digit",
                })} · {upcomingAppt.location}
              </p>
              <div className="flex gap-2 mt-2">
                <button
                  onClick={async () => {
                    setButtons(null);
                    try {
                      const data = await api.confirmAppointment(upcomingAppt.id);
                      addMessage("bot", data.message);
                      setUpcomingAppt(null);
                    } catch { addMessage("bot", "No fue posible confirmar. Intenta de nuevo."); }
                  }}
                  className="px-3 py-1 bg-primary text-white text-xs rounded-lg font-medium hover:bg-primary-dark transition-colors"
                >
                  Confirmar asistencia
                </button>
                <button
                  onClick={() => {
                    addMessage("bot", `Para reagendar tu cita, comunícate con admisiones:\n📞 ${upcomingAppt.reschedule_contact || "llama a tu clínica"}`);
                    setUpcomingAppt(null);
                  }}
                  className="px-3 py-1 border border-gray-300 text-gray-600 text-xs rounded-lg font-medium hover:bg-gray-50 transition-colors"
                >
                  Reagendar
                </button>
              </div>
            </div>
            <button onClick={() => setUpcomingAppt(null)} className="text-gray-400 hover:text-gray-600 flex-shrink-0">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {patient && phase !== PHASES.ERROR && (
        <button
          onClick={() => setShowSOSConfirm(true)}
          disabled={sosDisabled}
          className="fixed bottom-6 right-6 w-16 h-16 bg-danger text-white rounded-full shadow-lg shadow-red-300 hover:bg-danger-dark transition-all hover:scale-110 disabled:opacity-50 flex items-center justify-center z-50"
        >
          <div className="text-center leading-tight">
            <svg className="w-6 h-6 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-[10px] font-bold">S.O.S.</span>
          </div>
        </button>
      )}

      {showSOSConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-danger" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">
              Alerta de Emergencia
            </h3>
            <p className="text-sm text-gray-600 mb-6">
              Se enviará una alerta urgente al equipo médico. Si tu situación es
              grave, llama al <strong>123</strong> o dirígete a urgencias.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowSOSConfirm(false)}
                className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleSOS}
                className="flex-1 px-4 py-2.5 bg-danger text-white rounded-xl text-sm font-bold hover:bg-danger-dark transition-colors"
              >
                Enviar S.O.S.
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
