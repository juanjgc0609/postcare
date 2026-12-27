import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api";

// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/Layout.jsx
// HU-15: Notificaciones de sistema para el staff
//
// Criterios cubiertos:
//   ✓ Pop-up visual inmediato al generarse alerta roja
//   ✓ Clic en notificación redirige al historial del paciente
//   ✓ Notificación desaparece sola tras 10 segundos
// ─────────────────────────────────────────────────────────────────────────────

export default function Layout() {
  const location = useLocation();
  const navigate  = useNavigate();

  // ── HU-15: estado de toasts activos ──────────────────────────────────────
  const [toasts, setToasts]     = useState([]);
  // IDs de alertas ya notificadas en esta sesión (evita repetir al recargar)
  const seenIdsRef              = useRef(
    new Set(JSON.parse(sessionStorage.getItem("pc_seen_alerts") || "[]"))
  );

  const dismissToast = useCallback((toastId) => {
    setToasts((prev) => prev.filter((t) => t.id !== toastId));
  }, []);

  // Polling de alertas activas cada 10 s
  useEffect(() => {
    async function checkAlerts() {
      try {
        const alerts = await api.getAlerts("active");
        const newAlerts = alerts.filter(
          (a) => a.severity === "critical" && !seenIdsRef.current.has(a.id)
        );

        if (newAlerts.length === 0) return;

        // Marcar como vistas
        newAlerts.forEach((a) => seenIdsRef.current.add(a.id));
        sessionStorage.setItem(
          "pc_seen_alerts",
          JSON.stringify([...seenIdsRef.current])
        );

        // Crear un toast por cada nueva alerta crítica
        setToasts((prev) => [
          ...prev,
          ...newAlerts.map((a) => ({
            id:         a.id,
            patientId:  a.patient_id,
            patientName: a.patient_name,
            message:    a.message,
            type:       a.alert_type,
          })),
        ]);

        // Auto-dismiss después de 10 s
        newAlerts.forEach((a) => {
          setTimeout(() => dismissToast(a.id), 10000);
        });
      } catch {
        // Fallo silencioso para no interrumpir la UI
      }
    }

    checkAlerts();
    const interval = setInterval(checkAlerts, 10000);
    return () => clearInterval(interval);
  }, [dismissToast]);

  function handleLogout() {
    sessionStorage.removeItem("role");
    sessionStorage.removeItem("pc_seen_alerts");
    navigate("/login");
  }

  const navLinks = [
    { to: "/dashboard",         label: "Panel general" },
    { to: "/dashboard/triage",  label: "Triaje" },
    { to: "/admin/patients/new", label: "Nuevo paciente" },
    { to: "/admin/protocols", label: "Protocolos" },
    { to: "/dashboard/compliance", label: "Cumplimiento" },
  ];

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Navbar ── */}
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">

            <div className="flex items-center gap-8">
              <Link to="/dashboard" className="text-xl font-bold text-primary">
                PostCare
              </Link>
              <div className="flex gap-1">
                {navLinks.map(({ to, label }) => (
                  <Link
                    key={to}
                    to={to}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      location.pathname === to
                        ? "bg-sky-50 text-primary"
                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                    }`}
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4">
              {/* Indicador de alertas activas (badge) */}
              {toasts.length > 0 && (
                <span className="flex items-center gap-1.5 px-3 py-1 bg-red-100 text-red-700 rounded-full text-xs font-medium animate-pulse">
                  <span className="w-2 h-2 bg-red-500 rounded-full" />
                  {toasts.length} alerta{toasts.length !== 1 ? "s" : ""}
                </span>
              )}
              <span className="text-sm text-gray-500">Panel clínico</span>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 text-sm text-gray-600 hover:text-danger rounded-lg hover:bg-red-50 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round"
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Cerrar sesión
              </button>
            </div>

          </div>
        </div>
      </nav>

      {/* ── Contenido principal ── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>

      {/* ── HU-15: Stack de notificaciones (esquina inferior derecha) ── */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-sm w-full">
        {toasts.map((toast) => (
          <ToastAlert
            key={toast.id}
            toast={toast}
            onDismiss={() => dismissToast(toast.id)}
            onNavigate={() => {
              navigate(`/dashboard/patient/${toast.patientId}`);
              dismissToast(toast.id);
            }}
          />
        ))}
      </div>

    </div>
  );
}

// ── Componente individual de notificación ─────────────────────────────────────
function ToastAlert({ toast, onDismiss, onNavigate }) {
  return (
    <div className="bg-white border-l-4 border-l-red-500 rounded-xl shadow-lg border border-gray-200 p-4 flex gap-3 items-start animate-slide-in">

      {/* Dot pulsante */}
      <span className="mt-1 w-2.5 h-2.5 flex-shrink-0 bg-red-500 rounded-full animate-pulse" />

      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-900 truncate">
          {toast.type === "sos" ? "⚠ S.O.S." : "Alerta crítica"} · {toast.patientName}
        </p>
        <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{toast.message}</p>
        <button
          onClick={onNavigate}
          className="mt-2 text-xs font-medium text-primary hover:text-primary-dark transition-colors"
        >
          Ver historial →
        </button>
      </div>

      {/* Cerrar manualmente */}
      <button
        onClick={onDismiss}
        className="flex-shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
        aria-label="Cerrar notificación"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

    </div>
  );
}