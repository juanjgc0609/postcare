// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/SessionGuard.jsx
// HU-08: Timeout de sesión — expira a los 30 min de inactividad
//
// Cómo funciona:
//   • Escucha eventos de actividad del usuario (mouse, teclado, scroll, touch).
//   • En cada evento actualiza "pc_last_activity" en sessionStorage.
//   • Cada 60 s revisa si han pasado más de 30 min desde la última actividad.
//   • Si expiró → limpia la sesión, muestra modal y redirige a /login.
//   • Solo activo cuando role === "clinic" (los pacientes no tienen sesión).
//
// Uso en App.jsx:
//   <SessionGuard>
//     <Routes>…</Routes>
//   </SessionGuard>
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";

const TIMEOUT_MS    = 30 * 60 * 1000; // 30 minutos
const CHECK_INTERVAL = 60 * 1000;      // revisar cada 60 s
const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"];

export default function SessionGuard({ children }) {
  const navigate  = useNavigate();
  const location  = useLocation();
  const timerRef  = useRef(null);
  const [showModal, setShowModal] = useState(false);

  const isClinic = sessionStorage.getItem("role") === "clinic";

  // ── Actualizar timestamp en cada actividad ──────────────────────────────
  function refreshActivity() {
    sessionStorage.setItem("pc_last_activity", Date.now().toString());
  }

  // ── Cerrar sesión y redirigir ────────────────────────────────────────────
  function expireSession() {
    sessionStorage.removeItem("role");
    sessionStorage.removeItem("clinicUser");
    sessionStorage.removeItem("pc_token");
    sessionStorage.removeItem("pc_last_activity");
    setShowModal(true);
  }

  // ── Revisar si la sesión expiró ──────────────────────────────────────────
  function checkTimeout() {
    if (sessionStorage.getItem("role") !== "clinic") return;
    const last = parseInt(sessionStorage.getItem("pc_last_activity") || "0", 10);
    if (last && Date.now() - last > TIMEOUT_MS) {
      expireSession();
    }
  }

  useEffect(() => {
    if (!isClinic) return;

    // Inicializar timestamp si no existe
    if (!sessionStorage.getItem("pc_last_activity")) {
      refreshActivity();
    }

    // Registrar listeners de actividad
    ACTIVITY_EVENTS.forEach((evt) =>
      window.addEventListener(evt, refreshActivity, { passive: true })
    );

    // Arrancar el intervalo de chequeo
    timerRef.current = setInterval(checkTimeout, CHECK_INTERVAL);

    return () => {
      ACTIVITY_EVENTS.forEach((evt) =>
        window.removeEventListener(evt, refreshActivity)
      );
      clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]); // re-evaluar al cambiar de página

  function handleModalClose() {
    setShowModal(false);
    navigate("/login", { replace: true });
  }

  return (
    <>
      {children}

      {/* ── Modal de sesión expirada ──────────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl p-8 max-w-sm w-full mx-4 text-center">
            <div className="w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-4">
              <svg className="w-7 h-7 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
            </div>
            <h2 className="text-lg font-bold text-gray-900 mb-2">Sesión expirada</h2>
            <p className="text-sm text-gray-500 mb-6">
              Tu sesión cerró automáticamente por 30 minutos de inactividad.
              Vuelve a ingresar para continuar.
            </p>
            <button
              onClick={handleModalClose}
              className="w-full bg-primary text-white font-semibold py-2.5 rounded-xl hover:bg-primary-dark transition-colors"
            >
              Volver al inicio de sesión
            </button>
          </div>
        </div>
      )}
    </>
  );
}