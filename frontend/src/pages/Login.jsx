import { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function Login() {
  const navigate = useNavigate();

  // ── Estado para flujo de paciente ────────────────────────────────────────
  const [patientLoading, setPatientLoading] = useState(false);

  // ── Estado para flujo del personal clínico ───────────────────────────────
  const [showClinicForm, setShowClinicForm] = useState(false);
  const [username, setUsername]             = useState("");
  const [password, setPassword]             = useState("");
  const [name, setName]                     = useState("");
  const [showPassword, setShowPassword]     = useState(false);
  const [error, setError]                   = useState("");
  const [clinicLoading, setClinicLoading]   = useState(false);

  // ── Acceso rápido como paciente ───────────────────────────────────────────
  function handlePatient() {
    setPatientLoading(true);
    sessionStorage.setItem("role", "patient");
    sessionStorage.removeItem("clinicUser");
    sessionStorage.removeItem("pc_token");
    navigate("/chat");
  }

  // ── Envío de credenciales clínicas ────────────────────────────────────────
  async function handleClinicSubmit(e) {
    e.preventDefault();
    if (!username.trim() || !password.trim()) return;

    setError("");
    setClinicLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          username: username.trim(),
          password: password.trim(),
          name:     name.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Error al iniciar sesión.");
        return;
      }

      // Guardar token y datos de sesión
      sessionStorage.setItem("role",       "clinic");
      sessionStorage.setItem("clinicUser", data.user);
      sessionStorage.setItem("pc_token",   data.token);
      // Registrar timestamp de última actividad para el timeout de 30 min
      sessionStorage.setItem("pc_last_activity", Date.now().toString());

      navigate("/dashboard");
    } catch {
      setError("No se pudo conectar con el servidor. Intenta de nuevo.");
    } finally {
      setClinicLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-sky-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md">

        {/* Logo + título */}
        <div className="text-center mb-10">
          <div className="w-20 h-20 rounded-2xl bg-primary mx-auto flex items-center justify-center mb-6 shadow-lg shadow-sky-200">
            <span className="text-white font-bold text-3xl">P</span>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">PostCare</h1>
          <p className="text-gray-500">Plataforma de seguimiento postquirúrgico</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 space-y-4">
          <p className="text-sm text-gray-600 text-center mb-2">
            Selecciona cómo deseas ingresar
          </p>

          {/* ── Botón de paciente ─────────────────────────────────────────── */}
          <button
            onClick={handlePatient}
            disabled={patientLoading}
            className="w-full flex items-center gap-4 px-6 py-4 rounded-xl border-2 border-gray-100 hover:border-primary hover:bg-sky-50 transition-all group disabled:opacity-60"
          >
            <div className="w-12 h-12 rounded-full bg-sky-100 flex items-center justify-center shrink-0 group-hover:bg-sky-200 transition-colors">
              <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div className="text-left">
              <p className="font-semibold text-gray-900">Soy Paciente</p>
              <p className="text-xs text-gray-500">Accede a tu seguimiento postquirúrgico</p>
            </div>
          </button>

          {/* ── Panel clínico ─────────────────────────────────────────────── */}
          {!showClinicForm ? (
            <button
              onClick={() => { setShowClinicForm(true); setError(""); }}
              className="w-full flex items-center gap-4 px-6 py-4 rounded-xl border-2 border-gray-100 hover:border-primary hover:bg-sky-50 transition-all group"
            >
              <div className="w-12 h-12 rounded-full bg-sky-100 flex items-center justify-center shrink-0 group-hover:bg-sky-200 transition-colors">
                <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
                </svg>
              </div>
              <div className="text-left">
                <p className="font-semibold text-gray-900">Panel Clínico</p>
                <p className="text-xs text-gray-500">Monitorea pacientes y alertas</p>
              </div>
            </button>
          ) : (
            <form onSubmit={handleClinicSubmit} className="space-y-4 pt-2">

              {/* Alerta de error */}
              {error && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                  <svg className="w-4 h-4 text-red-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  </svg>
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              )}

              {/* Nombre para mostrar */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombre completo <span className="text-gray-400 text-xs font-normal">(se registra en el historial)</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Enf. Laura Pérez"
                  autoFocus
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                />
              </div>

              {/* Usuario */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Usuario <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => { setUsername(e.target.value); setError(""); }}
                  placeholder="admin"
                  required
                  autoComplete="username"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                />
              </div>

              {/* Contraseña */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Contraseña <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(""); }}
                    placeholder="••••••••"
                    required
                    autoComplete="current-password"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  >
                    {showPassword ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  Demo — usuario: <code className="bg-gray-100 px-1 rounded">admin</code> / contraseña: <code className="bg-gray-100 px-1 rounded">postcare2024</code>
                </p>
              </div>

              {/* Acciones */}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => { setShowClinicForm(false); setError(""); setUsername(""); setPassword(""); setName(""); }}
                  disabled={clinicLoading}
                  className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  Atrás
                </button>
                <button
                  type="submit"
                  disabled={clinicLoading || !username.trim() || !password.trim()}
                  className="flex-1 px-4 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary-dark transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {clinicLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Verificando…
                    </>
                  ) : "Ingresar"}
                </button>
              </div>

            </form>
          )}
        </div>

        <p className="text-center text-xs text-gray-400 mt-8">
          Seguimiento postquirúrgico ambulatorio seguro · Sesión expira a los 30 min de inactividad
        </p>
      </div>
    </div>
  );
}
