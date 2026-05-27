import { useEffect, useState } from "react";
import { api } from "../api";

// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/pages/RegisterPatient.jsx
// HU-14: Registro de Alta Médica
// Agrega la ruta en App.jsx:
//   <Route path="/admin/patients/new" element={<RegisterPatient />} />
// ─────────────────────────────────────────────────────────────────────────────

const EMPTY_FORM = {
  document_number: "",
  name: "",
  phone: "",
  surgery_type: "",
  surgery_date: "",
  daily_questionnaire_time: "09:00",
};

export default function RegisterPatient() {
  const [form, setForm]           = useState(EMPTY_FORM);
  const [protocols, setProtocols] = useState([]);
  const [errors, setErrors]       = useState({});
  const [serverError, setServerError] = useState("");
  const [success, setSuccess]     = useState(null);
  const [loading, setLoading]     = useState(false);

  // Cargar protocolos desde la BD al montar (HU-13)
  useEffect(() => {
    api.getProtocols()
      .then((data) => setProtocols(data.protocols || []))
      .catch(() => setProtocols([]));
  }, []);

  // ── Validación en cliente ─────────────────────────────────────────────────
  function validate(f) {
    const e = {};
    if (!f.name.trim())
      e.name = "El nombre completo es obligatorio.";
    if (!f.document_number.trim())
      e.document_number = "El número de documento es obligatorio.";
    else if (!/^\d{5,15}$/.test(f.document_number.trim()))
      e.document_number = "Solo dígitos, entre 5 y 15 caracteres.";
    if (!f.phone.trim())
      e.phone = "El teléfono es obligatorio.";
    else if (!/^\+\d{1,4}\d{7,14}$/.test(f.phone.trim()))
      e.phone = "Incluye el indicativo sin espacios (ej: +573001234567).";
    if (!f.surgery_type)
      e.surgery_type = "Selecciona un protocolo quirúrgico.";
    if (!f.surgery_date)
      e.surgery_date = "La fecha de cirugía es obligatoria.";
    return e;
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
    setServerError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    setSuccess(null);

    const errs = validate(form);
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setLoading(true);
    try {
      const data = await api.createPatient(form);
      setSuccess(data.patient);
      setForm(EMPTY_FORM);
      setErrors({});
    } catch (err) {
      if (err.status === 409)
        setErrors({ document_number: err.error });
      else
        setServerError(err.error || "Error inesperado. Intente nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Registro de alta médica</h1>
        <p className="text-sm text-gray-500 mt-1">
          Complete todos los campos para activar el seguimiento postquirúrgico del paciente.
        </p>
      </div>

      {/* Banner de éxito */}
      {success && (
        <div className="flex items-start gap-3 bg-green-50 border border-green-200 rounded-xl p-4 text-sm text-green-800">
          <span className="font-bold text-green-600 mt-0.5">✓</span>
          <div>
            <span className="font-semibold">{success.name}</span> fue registrado/a exitosamente.
            <br />
            <span className="text-green-700 text-xs">
              Doc. {success.document_number} · Protocolo: {success.surgery_type} · Estado: Pendiente de onboarding
            </span>
          </div>
        </div>
      )}

      {/* Error general del servidor */}
      {serverError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          {serverError}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">

          {/* Nombre */}
          <Field
            label="Nombre completo"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Ej: María García López"
            error={errors.name}
            required
          />

          {/* Documento + Teléfono */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field
              label="Número de documento"
              name="document_number"
              value={form.document_number}
              onChange={handleChange}
              placeholder="Ej: 1020304050"
              error={errors.document_number}
              required
            />
            <Field
              label="Teléfono (con indicativo)"
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="+573001234567"
              hint="Incluye el código de país, sin espacios."
              error={errors.phone}
              required
            />
          </div>

          {/* Protocolo */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Protocolo quirúrgico <span className="text-danger">*</span>
            </label>
            <select
              name="surgery_type"
              value={form.surgery_type}
              onChange={handleChange}
              className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent ${
                errors.surgery_type
                  ? "border-red-400 bg-red-50"
                  : "border-gray-300"
              }`}
            >
              <option value="">Seleccionar protocolo…</option>
              {protocols.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            {errors.surgery_type && (
              <p className="text-xs text-red-600 mt-1">{errors.surgery_type}</p>
            )}
          </div>

          {/* Fecha + Hora cuestionario */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field
              label="Fecha de cirugía"
              name="surgery_date"
              type="date"
              value={form.surgery_date}
              onChange={handleChange}
              error={errors.surgery_date}
              required
            />
            <Field
              label="Hora del cuestionario diario"
              name="daily_questionnaire_time"
              type="time"
              value={form.daily_questionnaire_time}
              onChange={handleChange}
              hint="Hora en la que el bot enviará las preguntas."
            />
          </div>

          {/* Acciones */}
          <div className="flex gap-3 justify-end pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => { setForm(EMPTY_FORM); setErrors({}); setServerError(""); setSuccess(null); }}
              disabled={loading}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Limpiar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary-dark transition-colors disabled:opacity-50"
            >
              {loading ? "Registrando…" : "Registrar paciente"}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}

// ── Campo de texto reutilizable ───────────────────────────────────────────────
function Field({ label, name, value, onChange, placeholder, hint, error, required, type = "text" }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label} {required && <span className="text-danger">*</span>}
      </label>
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete="off"
        className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent ${
          error ? "border-red-400 bg-red-50" : "border-gray-300"
        }`}
      />
      {hint && !error && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}