import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, KeyRound, Loader2, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import api, { errMsg } from "../api/client";
import { decisionMeta, money, ruleLabel } from "../lib/format";
import RiskGauge from "./RiskGauge";
import { DecisionBadge, Modal } from "./ui";

function OtpInput({ onSubmit, busy, error }) {
  const [digits, setDigits] = useState(Array(6).fill(""));
  const refs = useRef([]);
  useEffect(() => { refs.current[0]?.focus(); }, []);
  useEffect(() => {
    if (error) { setDigits(Array(6).fill("")); refs.current[0]?.focus(); }
  }, [error]);

  const set = (i, v) => {
    const clean = v.replace(/\D/g, "");
    if (clean.length > 1) {
      const next = clean.slice(0, 6).split("");
      setDigits([...next, ...Array(6 - next.length).fill("")]);
      refs.current[Math.min(5, next.length)]?.focus();
      if (next.length === 6) onSubmit(next.join(""));
      return;
    }
    const next = [...digits];
    next[i] = clean;
    setDigits(next);
    if (clean && i < 5) refs.current[i + 1]?.focus();
    if (next.every(Boolean)) onSubmit(next.join(""));
  };

  return (
    <motion.div animate={error ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.4 }} className="flex justify-center gap-2">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          value={d}
          disabled={busy}
          inputMode="numeric"
          maxLength={6}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => set(i, e.target.value)}
          onKeyDown={(e) => e.key === "Backspace" && !d && i > 0 && refs.current[i - 1]?.focus()}
          className={`h-14 w-11 rounded-xl border bg-ink-900/80 text-center font-mono text-2xl font-semibold text-white outline-none transition focus:border-amber-400/70 focus:ring-4 focus:ring-amber-500/15 sm:w-12 ${error ? "border-red-400/60" : "border-white/10"}`}
        />
      ))}
    </motion.div>
  );
}

const ICONS = { allow: ShieldCheck, otp: ShieldAlert, block: ShieldX };

export default function TxnResultModal({ open, result, onClose, onUpdated }) {
  const [phase, setPhase] = useState("scanning");
  const [state, setState] = useState(null);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpMsg, setOtpMsg] = useState("");
  const [otpErr, setOtpErr] = useState(0);

  useEffect(() => {
    if (!open || !result) return;
    setState(result);
    setPhase("scanning");
    setOtpMsg("");
    const t = setTimeout(() => setPhase("result"), 1300);
    return () => clearTimeout(t);
  }, [open, result]);

  if (!result) return null;
  const s = state || result;
  const decision = s.decision;
  const meta = decisionMeta(decision);
  const Icon = ICONS[meta.tone];
  const pending = decision === "OTP_REQUIRED";

  const verify = async (otp) => {
    setOtpBusy(true);
    try {
      const { data } = await api.post(`/transactions/${s.transaction.id}/verify-otp`, { otp });
      setOtpMsg(data.message);
      if (!data.ok && data.decision === "OTP_REQUIRED") setOtpErr((n) => n + 1);
      setState((prev) => ({ ...prev, decision: data.decision, transaction: data.transaction, message: data.message }));
      if (data.decision !== "OTP_REQUIRED") onUpdated?.(data);
    } catch (e) {
      setOtpMsg(errMsg(e));
      setOtpErr((n) => n + 1);
    } finally {
      setOtpBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} width="max-w-xl" closable={phase === "result"}>
      <AnimatePresence mode="wait">
        {phase === "scanning" ? (
          <motion.div key="scan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center px-8 py-16 text-center">
            <div className="relative grid h-24 w-24 place-items-center">
              {[0, 1, 2].map((i) => (
                <motion.span key={i} className="absolute inset-0 rounded-full border border-indigo-400/50"
                  animate={{ scale: [0.6, 1.6], opacity: [0.8, 0] }} transition={{ repeat: Infinity, duration: 1.6, delay: i * 0.5 }} />
              ))}
              <div className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 shadow-glow">
                <Loader2 className="animate-spin text-white" size={28} />
              </div>
            </div>
            <div className="mt-6 font-display text-lg font-semibold text-white">Screening transaction</div>
            <div className="mt-1 text-sm text-slate-400">Running 10 fraud rules in real time…</div>
          </motion.div>
        ) : (
          <motion.div key="res" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}
                className="grid h-11 w-11 place-items-center rounded-xl" style={{ background: `${meta.color}22`, color: meta.color }}>
                <Icon size={22} />
              </motion.div>
              <div>
                <div className="font-display text-xl font-bold text-white">
                  {decision === "ALLOW" && "Payment approved"}
                  {decision === "APPROVED_AFTER_OTP" && "Verified & approved"}
                  {decision === "OTP_REQUIRED" && "Verification needed"}
                  {decision === "BLOCKED" && "Payment blocked"}
                  {decision === "OTP_FAILED" && "Verification failed"}
                </div>
                <div className="text-sm text-slate-400">{money(s.transaction.amount)} · {s.transaction.merchant}</div>
              </div>
              <DecisionBadge decision={decision} className="ml-auto hidden sm:inline-flex" />
            </div>

            <div className="mt-6"><RiskGauge score={s.risk_score} /></div>

            <p className="mt-4 text-center text-sm text-slate-300">{s.message}</p>

            {s.rules_fired?.length > 0 ? (
              <div className="mt-5">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Why — rules that fired</div>
                <div className="space-y-2">
                  {s.rules_fired.map((h, i) => (
                    <motion.div key={h.rule_code} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.12 }}
                      className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2.5">
                      <span className="mt-0.5 rounded-md bg-red-500/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-red-300">+{h.weight}</span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-white">{ruleLabel(h.rule_code)}</div>
                        <div className="text-[13px] text-slate-400">{h.detail}</div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-emerald-400/15 bg-emerald-500/[0.07] px-4 py-3 text-sm text-emerald-200">
                <CheckCircle2 size={16} /> No risk signals detected
              </div>
            )}
            {s.block_reason && decision === "BLOCKED" && (
              <div className="mt-3 rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">Reason: {s.block_reason}</div>
            )}

            {pending && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
                className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-5">
                <div className="mb-1 flex items-center justify-center gap-2 text-sm font-semibold text-amber-200"><KeyRound size={16} /> Enter your one-time passcode</div>
                <div className="mb-4 text-center text-xs text-slate-400">Demo code: <span className="font-mono font-semibold text-amber-200">123456</span></div>
                <OtpInput onSubmit={verify} busy={otpBusy} error={otpErr} />
                {otpMsg && <div className="mt-3 text-center text-sm text-red-300">{otpMsg}</div>}
              </motion.div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              {pending ? (
                <button className="btn-ghost" onClick={onClose}>Verify later</button>
              ) : (
                <button className="btn-primary" onClick={onClose}>Done</button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}
