import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import api from "../api/client";
import { connectSocket, disconnectSocket } from "../api/socket";
import { useAuth } from "./AuthContext";

const AlertContext = createContext(null);

function playChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [880, 660].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.16;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
    setTimeout(() => ctx.close(), 800);
  } catch { /* audio blocked until user gesture */ }
}

export function AlertProvider({ children }) {
  const { token, role } = useAuth();
  const [toasts, setToasts] = useState([]);
  const [unread, setUnread] = useState(0);
  const [connected, setConnected] = useState(false);
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem("novabank_muted") === "1"; } catch { return false; }
  });
  const listeners = useRef({});
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const subscribe = useCallback((event, fn) => {
    (listeners.current[event] ||= new Set()).add(fn);
    return () => listeners.current[event]?.delete(fn);
  }, []);
  const fire = (event, data) => listeners.current[event]?.forEach((fn) => fn(data));

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.key !== id)), []);

  const pushToast = useCallback((toast) => {
    const key = `${Date.now()}-${Math.random()}`;
    setToasts((t) => [{ ...toast, key }, ...t].slice(0, 4));
    setTimeout(() => setToasts((t) => t.filter((x) => x.key !== key)), toast.duration || 8000);
  }, []);

  const refreshCount = useCallback(async () => {
    if (!token) return;
    try {
      if (role === "admin") {
        const { data } = await api.get("/admin/alerts", { params: { status: "open,investigating" } });
        setUnread(data.length);
      } else {
        const { data } = await api.get("/alerts");
        setUnread(data.filter((a) => a.status === "open" && !a.user_response).length);
      }
    } catch { /* ignore */ }
  }, [token, role]);

  useEffect(() => {
    if (!token) {
      disconnectSocket();
      setConnected(false);
      setUnread(0);
      return;
    }
    refreshCount();
    const s = connectSocket(token);
    s.on("connect", () => setConnected(true));
    s.on("disconnect", () => setConnected(false));
    s.on("fraud_alert", (alert) => {
      setUnread((n) => n + 1);
      pushToast({ type: "fraud", alert });
      if (!mutedRef.current) playChime();
      fire("fraud_alert", alert);
    });
    ["new_transaction", "alert_updated", "transaction_updated"].forEach((ev) =>
      s.on(ev, (d) => fire(ev, d))
    );
    return () => disconnectSocket();
  }, [token, refreshCount, pushToast]);

  const toggleMute = () => {
    setMuted((m) => {
      try { localStorage.setItem("novabank_muted", m ? "0" : "1"); } catch { /* ignore */ }
      return !m;
    });
  };

  return (
    <AlertContext.Provider value={{ toasts, dismiss, pushToast, unread, setUnread, refreshCount, connected, subscribe, muted, toggleMute }}>
      {children}
    </AlertContext.Provider>
  );
}

export const useAlerts = () => useContext(AlertContext);

/** Subscribe to a socket event for the lifetime of a component. */
export function useSocketEvent(event, handler) {
  const { subscribe } = useAlerts();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => subscribe(event, (d) => ref.current(d)), [event, subscribe]);
}
