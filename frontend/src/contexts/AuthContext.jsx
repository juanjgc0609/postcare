import { createContext, useContext, useEffect, useState } from "react";
import { api, setUnauthorizedHandler } from "../api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(30);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    api
      .me()
      .then((data) => {
        setUser(data.user);
        if (data.session_timeout_minutes) setSessionTimeoutMinutes(data.session_timeout_minutes);
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const data = await api.login(email, password);
    setUser(data.user);
    if (data.session_timeout_minutes) setSessionTimeoutMinutes(data.session_timeout_minutes);
    return data.user;
  }

  async function logout() {
    try {
      await api.logout();
    } catch {
      /* ignorar */
    }
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, sessionTimeoutMinutes }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
