import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api, { setToken } from "../api/client";

const AuthContext = createContext(null);
const SESSION_KEY = "novabank_session";

function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  const [checking, setChecking] = useState(!!readSession());

  useEffect(() => {
    if (!session) return;
    api.get("/me")
      .then((r) => setSession((s) => (s ? { ...s, user: r.data.user } : s)))
      .catch(() => {})
      .finally(() => setChecking(false));
    // validate only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(async (username, password) => {
    const { data } = await api.post("/login", { username, password });
    setToken(data.token);
    const s = { token: data.token, role: data.role, user: data.user };
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /* ignore */ }
    setSession(s);
    return s;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post("/logout"); } catch { /* ignore */ }
    setToken(null);
    try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
    setSession(null);
  }, []);

  const updateUser = useCallback((user) => {
    setSession((s) => {
      if (!s) return s;
      const next = { ...s, user };
      try { localStorage.setItem(SESSION_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  return (
    <AuthContext.Provider value={{ session, user: session?.user, role: session?.role, token: session?.token, login, logout, checking, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
