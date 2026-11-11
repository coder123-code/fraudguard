import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Ban, Check, Clock, CreditCard, Gauge, Globe, Loader2, MapPinned, Moon, Smartphone, SlidersHorizontal, Store, TrendingUp, UserPlus,
} from "lucide-react";
import api, { errMsg } from "../../api/client";
import { Card, ErrorBanner, PageHeader, Skeleton, Toggle } from "../../components/ui";
import { useSocketEvent } from "../../context/AlertContext";

const ICONS = {
  AMOUNT_SPIKE: TrendingUp, VELOCITY: Gauge, IMPOSSIBLE_TRAVEL: MapPinned, CARD_TESTING: CreditCard, NEW_DEVICE: Smartphone,
  ODD_HOURS: Moon, HIGH_RISK_MERCHANT: Store, NEW_PAYEE_LARGE: UserPlus, COUNTRY_MISMATCH: Globe, BLACKLIST: Ban,
};
const THRESHOLD_LABELS = {
  multiplier: "× 30-day average", min_history: "min. past txns", count: "transactions", window_minutes: "minute window",
  km: "km distance", max_amount: "$ max amount", start_hour: "start hour", end_hour: "end hour", hours: "hours payee age",
  amount: "$ amount over", categories: "categories",
};

function RuleCard({ rule, onSaved, index }) {
  const [weight, setWeight] = useState(rule.weight);
  const [threshold, setThreshold] = useState(rule.threshold || {});
  const [state, setState] = useState("");
  const timer = useRef(null);
  const Icon = ICONS[rule.code] || SlidersHorizontal;

  const save = async (body) => {
    setState("saving");
    try {
      const { data } = await api.patch(`/admin/rules/${rule.id}`, body);
      onSaved({ ...rule, ...data });
      setState("saved");
      setTimeout(() => setState(""), 1400);
    } catch (e) {
      setState(errMsg(e));
    }
  };
  const debounced = (body) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(body), 450);
  };

  const setT = (k, v) => {
    const next = { ...threshold, [k]: v };
    setThreshold(next);
    if (Array.isArray(v) ? v.length > 0 : Number.isFinite(v) && v >= 0) debounced({ threshold: { [k]: v } });
  };

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }}
      className={`glass relative overflow-hidden p-5 transition-opacity ${rule.enabled ? "" : "opacity-55"}`}>
      <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full blur-2xl" style={{ background: rule.enabled ? "rgba(139,92,246,.18)" : "transparent" }} />
      <div className="relative flex items-start gap-3">
        <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${rule.code === "BLACKLIST" ? "bg-red-500/15 text-red-300" : "bg-indigo-500/15 text-indigo-200"}`}><Icon size={20} /></div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className="font-display font-semibold text-white">{rule.name}</div>
            <AnimatePresence>
              {state === "saving" && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Loader2 size={13} className="animate-spin text-slate-400" /></motion.span>}
              {state === "saved" && <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-1 text-[11px] text-emerald-300"><Check size={12} /> Saved</motion.span>}
            </AnimatePresence>
          </div>
          <div className="font-mono text-[11px] text-slate-500">{rule.code}</div>
          <div className="mt-1 text-sm text-slate-400">{rule.description}</div>
        </div>
        <Toggle checked={rule.enabled} onChange={(v) => save({ enabled: v })} label={`Enable ${rule.name}`} />
      </div>

      <div className="relative mt-5">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-400">Weight</span>
          <span className="font-display text-xl font-bold text-white">{weight}</span>
        </div>
        <input type="range" min={0} max={100} value={weight} disabled={!rule.enabled} aria-label={`${rule.name} weight`}
          onChange={(e) => { setWeight(Number(e.target.value)); debounced({ weight: Number(e.target.value) }); }} className="mt-2 w-full" />
        <div className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          <div className="absolute inset-y-0 left-[30%] w-px bg-amber-400/60" />
          <div className="absolute inset-y-0 left-[60%] w-px bg-red-400/60" />
          <motion.div className="h-full rounded-full" animate={{ width: `${weight}%`, background: weight > 60 ? "#ef4444" : weight >= 30 ? "#f59e0b" : "#10b981" }} />
        </div>
      </div>

      {Object.keys(threshold).length > 0 && (
        <div className="relative mt-4 grid grid-cols-2 gap-2">
          {Object.entries(threshold).map(([k, v]) => (
            <label key={k} className={`rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 ${Array.isArray(v) ? "col-span-2" : ""}`}>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">{THRESHOLD_LABELS[k] || k}</div>
              {Array.isArray(v) ? (
                <input className="mt-0.5 w-full bg-transparent text-sm text-white outline-none" defaultValue={v.join(", ")} disabled={!rule.enabled}
                  onBlur={(e) => setT(k, e.target.value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))} />
              ) : (
                <input type="number" step="any" className="mt-0.5 w-full bg-transparent font-mono text-sm text-white outline-none" value={v} disabled={!rule.enabled}
                  onChange={(e) => setT(k, e.target.value === "" ? "" : Number(e.target.value))} />
              )}
            </label>
          ))}
        </div>
      )}

      <div className="relative mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs">
        <span className="flex items-center gap-1.5 text-slate-400"><Clock size={12} /> Fired <b className="text-white">{rule.fired_today}</b> times today</span>
        <span className="text-slate-500">{rule.fired_total} all time</span>
      </div>
      {state && !["saving", "saved"].includes(state) && <div className="mt-2 text-xs text-red-300">{state}</div>}
    </motion.div>
  );
}

export default function RuleBuilder() {
  const [rules, setRules] = useState(null);
  const [error, setError] = useState("");
  const load = () => api.get("/admin/rules").then((r) => setRules(r.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, []);
  useSocketEvent("fraud_alert", (a) => {
    const codes = (a.transaction?.rules_fired || []).map((h) => h.rule_code);
    setRules((rs) => rs?.map((r) => (codes.includes(r.code) ? { ...r, fired_today: r.fired_today + 1, fired_total: r.fired_total + 1 } : r)));
  });

  return (
    <div>
      <PageHeader icon={SlidersHorizontal} title="Rule builder" subtitle="Changes save instantly and apply to the very next transaction." />
      <ErrorBanner message={error} onRetry={load} />
      <Card className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
        <span className="text-slate-400">Risk score = sum of fired rule weights (max 100)</span>
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> &lt; 30 Allow</span>
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> 30–60 OTP required</span>
        <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> &gt; 60 Block</span>
      </Card>
      {!rules ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-72" />)}</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rules.map((r, i) => <RuleCard key={r.id} rule={r} index={i} onSaved={(u) => setRules((rs) => rs.map((x) => (x.id === u.id ? { ...x, ...u } : x)))} />)}
        </div>
      )}
    </div>
  );
}
