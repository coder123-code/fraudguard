import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, CheckCircle2, Loader2, ShieldCheck, Snowflake, ThumbsUp } from "lucide-react";
import api, { errMsg } from "../../api/client";
import TxnMap from "../../components/TxnMap";
import { CategoryIcon } from "../../components/TxnList";
import { Card, DecisionBadge, EmptyState, ErrorBanner, PageHeader, SeverityBadge, Skeleton, StatusBadge } from "../../components/ui";
import { useAlerts, useSocketEvent } from "../../context/AlertContext";
import { useAuth } from "../../context/AuthContext";
import { dateTime, flag, money, riskColor, ruleLabel, timeAgo } from "../../lib/format";

function AlertCard({ alert, home, onResponded }) {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const t = alert.transaction;
  const needsAction = alert.status === "open" && !alert.user_response;

  const respond = async (response) => {
    setBusy(response);
    try {
      const { data } = await api.post(`/alerts/${alert.id}/respond`, { response });
      setMsg(data.message);
      onResponded(data.alert);
    } catch (e) {
      setMsg(errMsg(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <Card className={`overflow-hidden p-0 ${needsAction ? "border-red-400/25 shadow-glow-red" : ""}`}>
      {needsAction && <div className="h-1 bg-gradient-to-r from-red-500 via-orange-400 to-red-500 bg-[length:200%_100%] animate-gradient" />}
      <div className="grid gap-0 lg:grid-cols-[1fr_340px]">
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={alert.severity} />
            <StatusBadge status={alert.status} />
            <span className="ml-auto text-xs text-slate-500">{timeAgo(alert.created_at)}</span>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <CategoryIcon category={t.category} size={46} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-lg font-semibold text-white">{t.merchant}</div>
              <div className="text-sm text-slate-400">{flag(t.country)} {t.city}, {t.country} · {dateTime(t.created_at)}</div>
            </div>
            <div className="text-right">
              <div className="font-display text-2xl font-bold text-white">{money(t.amount)}</div>
              <DecisionBadge decision={t.decision} />
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Why we flagged it</span>
              <span className="text-sm">Risk <b style={{ color: riskColor(t.risk_score) }}>{t.risk_score}</b>/100</span>
            </div>
            <div className="space-y-2">
              {t.rules_fired.map((h) => (
                <div key={h.rule_code} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-0.5 rounded bg-red-500/15 px-1.5 font-mono text-[11px] font-bold text-red-300">+{h.weight}</span>
                  <div><span className="font-semibold text-white">{ruleLabel(h.rule_code)}</span> <span className="text-slate-400">— {h.detail}</span></div>
                </div>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {needsAction ? (
              <motion.div key="act" exit={{ opacity: 0, y: -6 }} className="mt-5">
                <div className="mb-3 text-sm font-semibold text-white">Was this you?</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button onClick={() => respond("was_me")} disabled={!!busy} className="btn-success !py-3">
                    {busy === "was_me" ? <Loader2 size={17} className="animate-spin" /> : <ThumbsUp size={17} />} Yes, it was me
                  </button>
                  <button onClick={() => respond("not_me")} disabled={!!busy} className="btn-danger !py-3">
                    {busy === "not_me" ? <Loader2 size={17} className="animate-spin" /> : <Snowflake size={17} />} No, freeze my card
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div key="done" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                className={`mt-5 flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm ${alert.status === "confirmed_fraud" ? "border border-sky-400/20 bg-sky-500/10 text-sky-100" : "border border-emerald-400/20 bg-emerald-500/10 text-emerald-100"}`}>
                {alert.status === "confirmed_fraud" ? <Snowflake size={17} /> : <CheckCircle2 size={17} />}
                {msg || (alert.user_response === "not_me" ? "You reported this as fraud. Your card was frozen."
                  : alert.user_response === "was_me" ? "You confirmed this was you."
                  : alert.status === "confirmed_fraud" ? "Our team confirmed this as fraud."
                  : alert.status === "confirmed_legit" ? "Reviewed and marked as legitimate."
                  : "Our fraud team is reviewing this.")}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="border-t border-white/[0.06] p-3 lg:border-l lg:border-t-0">
          <TxnMap transactions={[t]} home={home} height={300} zoomControl={false} />
        </div>
      </div>
    </Card>
  );
}

export default function Alerts() {
  const { user } = useAuth();
  const { refreshCount } = useAlerts();
  const [alerts, setAlerts] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("action");
  const [kept, setKept] = useState([]); // responded alerts stay visible until the tab changes

  const load = useCallback(() => {
    api.get("/alerts").then((r) => { setAlerts(r.data); setError(""); }).catch((e) => setError(errMsg(e)));
  }, []);
  useEffect(load, [load]);
  useSocketEvent("fraud_alert", (a) => setAlerts((cur) => (cur ? [a, ...cur.filter((x) => x.id !== a.id)] : cur)));

  const home = user ? { lat: user.home_lat, lng: user.home_lng, label: user.home_city } : null;
  const open = alerts?.filter((a) => (a.status === "open" && !a.user_response) || kept.includes(a.id)) || [];
  const shown = tab === "action" ? open : alerts || [];

  return (
    <div>
      <PageHeader icon={Bell} title="Security alerts" subtitle="Review transactions FraudGuard flagged on your account." />
      <ErrorBanner message={error} onRetry={load} />
      <div className="mb-5 flex gap-2">
        {[["action", `Needs action (${open.length})`], ["all", `All alerts (${alerts?.length || 0})`]].map(([k, label]) => (
          <button key={k} onClick={() => { setTab(k); setKept([]); }} className={`relative rounded-xl px-4 py-2 text-sm font-medium transition ${tab === k ? "text-white" : "text-slate-400 hover:text-white"}`}>
            {tab === k && <motion.span layoutId="alerts-tab" className="absolute inset-0 rounded-xl border border-white/10 bg-white/[0.06]" />}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>
      {!alerts ? (
        <div className="space-y-5"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
      ) : shown.length === 0 ? (
        <Card><EmptyState icon={ShieldCheck} title={tab === "action" ? "You're all clear" : "No alerts yet"} text="Nothing needs your attention. We'll notify you instantly if something looks off." /></Card>
      ) : (
        <div className="space-y-5">
          <AnimatePresence>
            {shown.map((a) => (
              <motion.div key={a.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}>
                <AlertCard alert={a} home={home} onResponded={(u) => { setKept((k) => [...k, u.id]); setAlerts((cur) => cur.map((x) => (x.id === u.id ? u : x))); refreshCount(); }} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
