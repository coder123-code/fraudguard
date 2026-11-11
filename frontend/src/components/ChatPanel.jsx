import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Send, Sparkles, Trash2, X } from "lucide-react";
import api, { errMsg } from "../api/client";

const SUGGESTIONS = [
  "Why was my payment blocked?",
  "How much did I spend on food this month?",
  "Freeze my card",
  "What's my balance?",
  "How do travel notices work?",
];

function renderText(text) {
  // light markdown: **bold** and "- " bullets
  return text.split("\n").map((line, i) => {
    const bullet = /^\s*[-•*]\s+/.test(line);
    const parts = line.replace(/^\s*[-•*]\s+/, "").split(/(\*\*[^*]+\*\*)/g).map((p, j) =>
      p.startsWith("**") && p.endsWith("**") ? <strong key={j} className="font-semibold text-white">{p.slice(2, -2)}</strong> : p
    );
    if (bullet) return <div key={i} className="flex gap-2 pl-1"><span className="text-indigo-300">•</span><span>{parts}</span></div>;
    return line.trim() ? <p key={i}>{parts}</p> : <div key={i} className="h-2" />;
  });
}

export default function ChatPanel({ open, onClose }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const scroller = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open || loaded) return;
    api.get("/chat/history")
      .then(({ data }) => { setMessages(data.messages); setConfigured(data.configured); })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [open, loaded]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 300); }, [open]);

  const send = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || busy) return;
    setInput("");
    setMessages((m) => [...m, { id: `u${Date.now()}`, role: "user", content: msg }]);
    setBusy(true);
    try {
      const { data } = await api.post("/chat", { message: msg });
      setConfigured(data.configured !== false);
      setMessages((m) => [...m, { id: `a${Date.now()}`, role: "assistant", content: data.reply, tools: data.tools_used }]);
    } catch (e) {
      setMessages((m) => [...m, { id: `e${Date.now()}`, role: "assistant", content: errMsg(e, "Sorry, I couldn't respond just now."), error: true }]);
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    try { await api.delete("/chat/history"); setMessages([]); } catch { /* ignore */ }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-[950] bg-black/40 backdrop-blur-[2px] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            initial={{ x: "105%" }} animate={{ x: 0 }} exit={{ x: "105%" }}
            transition={{ type: "spring", stiffness: 300, damping: 34 }}
            className="fixed bottom-0 right-0 top-0 z-[960] flex w-full flex-col border-l border-white/10 bg-ink-900/95 shadow-2xl backdrop-blur-2xl sm:w-[420px]"
          >
            <div className="flex items-center gap-3 border-b border-white/[0.07] px-5 py-4">
              <div className="relative grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white shadow-glow">
                <Bot size={20} />
              </div>
              <div className="flex-1">
                <div className="font-display font-semibold text-white">Nova assistant</div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <span className={`h-1.5 w-1.5 rounded-full ${configured ? "bg-emerald-400" : "bg-amber-400"}`} />
                  {configured ? "Can read your account · can't move money" : "Not configured"}
                </div>
              </div>
              <button onClick={clear} title="Clear conversation" className="rounded-lg p-2 text-slate-500 hover:bg-white/10 hover:text-slate-200"><Trash2 size={16} /></button>
              <button onClick={onClose} aria-label="Close assistant" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"><X size={18} /></button>
            </div>

            <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
              {!configured && (
                <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-4 py-3 text-[13px] text-amber-100">
                  Chatbot not configured. Add <code className="rounded bg-black/30 px-1">GEMINI_API_KEY</code> to <code className="rounded bg-black/30 px-1">backend/.env</code> and restart the backend.
                </div>
              )}
              {messages.length === 0 && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="pt-6 text-center">
                  <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-gradient-to-br from-indigo-500/20 to-cyan-500/10 text-indigo-200">
                    <Sparkles size={24} />
                  </div>
                  <div className="font-display text-lg font-semibold text-white">Hi, I'm Nova</div>
                  <p className="mx-auto mt-1 max-w-[280px] text-sm text-slate-400">I can check balances, explain alerts, summarise spending and freeze your card.</p>
                </motion.div>
              )}
              {messages.map((m) => (
                <motion.div key={m.id} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] space-y-1 rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
                    m.role === "user"
                      ? "rounded-br-md bg-gradient-to-br from-indigo-500 to-violet-600 text-white"
                      : m.error ? "rounded-bl-md border border-red-400/20 bg-red-500/10 text-red-100"
                      : "rounded-bl-md border border-white/[0.07] bg-white/[0.05] text-slate-200"}`}>
                    {renderText(m.content)}
                    {m.tools?.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1.5">
                        {[...new Set(m.tools)].map((t) => (
                          <span key={t} className="rounded-md bg-black/25 px-1.5 py-0.5 font-mono text-[10px] text-indigo-200/80">{t}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
              {busy && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex">
                  <div className="flex gap-1.5 rounded-2xl rounded-bl-md border border-white/[0.07] bg-white/[0.05] px-4 py-3.5">
                    {[0, 1, 2].map((i) => (
                      <motion.span key={i} className="h-2 w-2 rounded-full bg-indigo-300"
                        animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 0.9, delay: i * 0.15 }} />
                    ))}
                  </div>
                </motion.div>
              )}
            </div>

            <div className="border-t border-white/[0.07] p-4">
              <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} disabled={busy}
                    className="shrink-0 rounded-full border border-indigo-400/20 bg-indigo-500/[0.08] px-3 py-1.5 text-xs text-indigo-200 transition hover:bg-indigo-500/20 disabled:opacity-50">
                    {s}
                  </button>
                ))}
              </div>
              <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2">
                <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your money…" className="input" maxLength={2000} />
                <button type="submit" disabled={busy || !input.trim()} className="btn-primary !px-3.5" aria-label="Send"><Send size={17} /></button>
              </form>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
