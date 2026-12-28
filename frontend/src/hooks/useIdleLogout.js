import { useEffect, useRef } from "react";

const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];
const CHECK_INTERVAL_MS = 30 * 1000;

// HU-08: calls onExpire once the user has been inactive for `timeoutMinutes`.
export default function useIdleLogout(timeoutMinutes, onExpire, enabled = true) {
  const lastActivity = useRef(Date.now());
  const expired = useRef(false);

  useEffect(() => {
    if (!enabled || !timeoutMinutes) return undefined;
    expired.current = false;
    lastActivity.current = Date.now();

    const markActivity = () => {
      lastActivity.current = Date.now();
    };
    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, markActivity, { passive: true }));

    const timer = window.setInterval(() => {
      if (expired.current) return;
      if (Date.now() - lastActivity.current >= timeoutMinutes * 60 * 1000) {
        expired.current = true;
        onExpire();
      }
    }, CHECK_INTERVAL_MS);

    return () => {
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, markActivity));
      window.clearInterval(timer);
    };
  }, [timeoutMinutes, onExpire, enabled]);
}
