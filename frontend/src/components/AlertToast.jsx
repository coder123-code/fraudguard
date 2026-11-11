import { AnimatePresence, motion } from "framer-motion";
import { ShieldAlert, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAlerts } from "../context/AlertContext";
import { useAuth } from "../context/AuthContext";
import { decisionMeta, flag, money } from "../lib/format";

export default function AlertToastStack() {
  const { toasts, dismiss } = useAlerts();
  const { role } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="pointer-events-none fixed right-3 top-3 z-[1200] flex w-[min(380px,calc(100vw-24px))] flex-col gap-3 sm:right-5 sm:top-5">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          if (t.type !== "fraud") {
            return (
              <motion.div key={t.key} layout initial={{ opacity: 0, x: 80 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 80 }}
                className="glass-strong pointer-events-auto px-4 py-3 text-sm text-slate-200 shadow-2xl">{t.message}</motion.div>
            );
          }
          const a = t.alert;
          const txn = a.transaction || {};
          const m = decisionMeta(txn.decision);
          return (
            <motion.div
              key={t.key}
              layout
              initial={{ opacity: 0, x: 120, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 120, scale: 0.9, transition: { duration: 0.2 } }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              className="pointer-events-auto relative cursor-pointer overflow-hidden rounded-2xl border border-red-400/30 bg-gradient-to-br from-red-950/95 via-ink-900/95 to-ink-900/95 p-4 shadow-glow-red backdrop-blur-xl"
              onClick={() => { dismiss(t.key); navigate(role === "admin" ? "/admin/cases" : "/alerts"); }}
            >
              <motion.div className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-red-400" initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} transition={{ duration: 8, ease: "linear" }} />
              <div className="flex gap-3">
                <motion.div
                  animate={{ scale: [1, 1.15, 1] }}
                  transition={{ repeat: Infinity, duration: 1.4 }}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-500/20 text-red-300 ring-1 ring-red-400/40"
                >
                  <ShieldAlert size={20} />
                </motion.div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-white">
                      {role === "admin" ? `Fraud alert · ${a.user?.name || "Customer"}` : "Suspicious activity detected"}
                    </div>
                    <button aria-label="Dismiss" onClick={(e) => { e.stopPropagation(); dismiss(t.key); }} className="rounded p-0.5 text-slate-400 hover:text-white">
                      <X size={15} />
                    </button>
                  </div>
                  <div className="mt-0.5 truncate text-[13px] text-slate-300">
                    {money(txn.amount)} at {txn.merchant} · {flag(txn.country)} {txn.city}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-[11px]">
                    <span className="rounded-full px-2 py-0.5 font-semibold" style={{ color: m.color, background: `${m.color}22` }}>{m.label}</span>
                    <span className="text-slate-400">Risk {txn.risk_score}</span>
                    <span className="capitalize text-slate-500">· {a.severity}</span>
                  </div>
                  {txn.rules_fired?.[0] && <div className="mt-1.5 line-clamp-2 text-[12px] text-red-200/80">{txn.rules_fired[0].detail}</div>}
                </div>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
