import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Inbox, ListChecks, Loader2, Search, ShieldX, UserCheck } from "lucide-react";
import { Link } from "react-router-dom";
import api, { errMsg } from "../../api/client";
import TxnMap from "../../components/TxnMap";
import { CategoryIcon } from "../../components/TxnList";
import { Avatar, Card, DecisionBadge, Drawer, EmptyState, ErrorBanner, PageHeader, SeverityBadge, Skeleton, StatusBadge } from "../../components/ui";
import { useAlerts, useSocketEvent } from "../../context/AlertContext";
import { ALERT_STATUS, dateTime, flag, money, riskColor, ruleLabel, timeAgo } from "../../lib/format";

const STATUS_TABS = [["open,investigating", "Active"], ["open", "Open"], ["investigating", "Investigating"], ["confirmed_fraud", "Fraud"], ["confirmed_legit", "Legit"], ["", "All"]];

function CaseDetail({ id, onChanged }) {
  const [c, setC] = useState(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api.get(`/admin/alerts/${id}`).then((r) => { setC(r.data); setNotes(r.data.notes || ""); }).catch((e) => setError(errMsg(e)));
  }, [id]);
  useEffect(load, [load]);

  const patch = async (body, key) => {
    setBusy(key);
    try {
      const { data } = await api.patch(`/admin/alerts/${id}`, body);
      onChanged(data);
      load();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy("");
    }
  };

  if (error) return <div className="p-8"><ErrorBanner message={error} /></div>;
  if (!c) return <div className="space-y-4 p-8"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;
  const t = c.transaction;
  const u = c.user;

  return (
    <div className="p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-2 pr-10">
        <span className="font-mono text-sm text-slate-500">CASE-{String(c.id).padStart(5, "0")}</span>
        <SeverityBadge severity={c.severity} />
        <StatusBadge status={c.status} />
        {c.user_response && <span className="chip border-white/10 bg-white/5 text-slate-300">Customer: {c.user_response === "was_me" ? "it was me" : "not me"}</span>}
      </div>

      <div className="mt-5 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
        <Avatar name={u.name} color={u.avatar_color} size={44} />
        <div className="flex-1">
          <div className="font-semibold text-white">{u.name}</div>
          <div className="text-xs text-slate-400">{u.email} · home {flag(u.home_country)} {u.home_city}</div>
        </div>
        <Link to={`/admin/customers/${u.id}`} className="btn-ghost !py-1.5 text-xs">Profile</Link>
      </div>

      <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
        <div className="flex items-center gap-3">
          <CategoryIcon category={t.category} size={42} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold text-white">{t.merchant}</div>
            <div className="text-xs text-slate-400">{flag(t.country)} {t.city} · {dateTime(t.created_at)} · {t.device_id} · {t.ip}</div>
          </div>
          <div className="text-right">
            <div className="font-display text-xl font-bold text-white">{money(t.amount)}</div>
            <DecisionBadge decision={t.decision} />
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-slate-400">Risk score</span>
          <span className="font-display text-lg font-bold" style={{ color: riskColor(t.risk_score) }}>{t.risk_score}</span>
        </div>
        <div className="mt-3 space-y-2">
          {t.rules_fired.map((h) => (
            <div key={h.rule_code} className="flex gap-2.5 rounded-lg bg-white/[0.02] px-3 py-2 text-sm">
              <span className="font-mono text-xs font-bold text-red-300">+{h.weight}</span>
              <div><span className="font-semibold text-white">{ruleLabel(h.rule_code)}</span> <span className="text-slate-400">— {h.detail}</span></div>
            </div>
          ))}
        </div>
      </div>

      <TxnMap transactions={[t]} home={u.home_lat != null ? { lat: u.home_lat, lng: u.home_lng, label: u.home_city } : null} height={220} className="mt-4" />

      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        <button onClick={() => patch({ assigned_to: "admin", status: c.status === "open" ? "investigating" : c.status }, "assign")} disabled={!!busy || c.assigned_to === "admin"} className="btn-ghost">
          {busy === "assign" ? <Loader2 size={16} className="animate-spin" /> : <UserCheck size={16} />} {c.assigned_to === "admin" ? "Assigned to you" : "Assign to me"}
        </button>
        <button onClick={() => patch({ status: "confirmed_fraud" }, "fraud")} disabled={!!busy} className="btn-danger">
          {busy === "fraud" ? <Loader2 size={16} className="animate-spin" /> : <ShieldX size={16} />} Mark fraud
        </button>
        <button onClick={() => patch({ status: "confirmed_legit" }, "legit")} disabled={!!busy} className="btn-success">
          {busy === "legit" ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Mark legit
        </button>
      </div>

      <div className="mt-5">
        <label className="label" htmlFor="notes">Analyst notes</label>
        <textarea id="notes" rows={3} className="input resize-none" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add investigation notes…" />
        <div className="mt-2 flex justify-end">
          <button onClick={() => patch({ notes }, "notes")} disabled={busy === "notes" || notes === (c.notes || "")} className="btn-primary !py-2 text-xs">
            {busy === "notes" ? <Loader2 size={14} className="animate-spin" /> : null} Save notes
          </button>
        </div>
      </div>

      <div className="mt-5">
        <div className="label">Timeline</div>
        <ol className="relative ml-2 space-y-4 border-l border-white/10 pl-5">
          <li className="relative">
            <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-indigo-400 ring-4 ring-ink-900" />
            <div className="text-sm text-white">Transaction screened · risk {t.risk_score}</div>
            <div className="text-xs text-slate-500">{dateTime(t.created_at)}</div>
          </li>
          {c.timeline.map((e) => (
            <li key={e.id} className="relative">
              <span className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-ink-900 ${e.action.includes("FRAUD") ? "bg-red-400" : e.action.includes("LEGIT") ? "bg-emerald-400" : "bg-slate-400"}`} />
              <div className="text-sm text-white">{e.action.replace(/_/g, " ").toLowerCase().replace(/^\w/, (m) => m.toUpperCase())} <span className="text-slate-500">by {e.actor}</span></div>
              <div className="text-xs text-slate-500">{dateTime(e.created_at)}{e.details ? ` · ${e.details}` : ""}</div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export default function CaseQueue() {
  const [alerts, setAlerts] = useState(null);
  const [status, setStatus] = useState("open,investigating");
  const [severity, setSeverity] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);
  const [fresh, setFresh] = useState(new Set());
  const { refreshCount } = useAlerts();

  const load = useCallback(() => {
    api.get("/admin/alerts", { params: { status: status || undefined, severity: severity || undefined } })
      .then((r) => { setAlerts(r.data); setError(""); }).catch((e) => setError(errMsg(e)));
  }, [status, severity]);
  useEffect(load, [load]);

  useSocketEvent("fraud_alert", (a) => {
    const statusOk = !status || status.split(",").includes(a.status);
    const sevOk = !severity || severity === a.severity;
    if (statusOk && sevOk) {
      setAlerts((cur) => (cur ? [a, ...cur] : cur));
      setFresh((s) => new Set(s).add(a.id));
    }
  });
  useSocketEvent("alert_updated", (a) => setAlerts((cur) => cur?.map((x) => (x.id === a.id ? { ...x, ...a } : x))));

  const shown = (alerts || []).filter((a) => !search || `${a.user?.name} ${a.transaction?.merchant} ${a.id}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <PageHeader icon={ListChecks} title="Case queue" subtitle="Triage alerts raised by the fraud engine." />
      <ErrorBanner message={error} onRetry={load} />

      <Card className="mb-4 flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-1 rounded-xl bg-white/[0.03] p-1">
          {STATUS_TABS.map(([v, l]) => (
            <button key={l} onClick={() => setStatus(v)} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${status === v ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}>{l}</button>
          ))}
        </div>
        <select className="input lg:w-40" value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label="Severity">
          <option value="">All severities</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option>
        </select>
        <div className="relative lg:ml-auto lg:w-72">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input pl-9" placeholder="Search customer, merchant, case #" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        {!alerts ? <div className="p-4"><Skeleton className="h-96" /></div> : shown.length === 0 ? (
          <EmptyState icon={Inbox} title="Queue is clear" text="No cases match these filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="border-b border-white/[0.06] bg-white/[0.02]">
                <tr>
                  <th className="table-head">Case</th><th className="table-head">Customer</th><th className="table-head">Transaction</th>
                  <th className="table-head text-right">Amount</th><th className="table-head">Risk</th><th className="table-head">Severity</th>
                  <th className="table-head">Status</th><th className="table-head">Assignee</th><th className="table-head">Age</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {shown.map((a) => (
                  <motion.tr key={a.id} layout initial={fresh.has(a.id) ? { backgroundColor: "rgba(239,68,68,.18)" } : { opacity: 0 }}
                    animate={{ backgroundColor: "rgba(0,0,0,0)", opacity: 1 }} transition={{ duration: 1.6 }}
                    onClick={() => setOpenId(a.id)} className="cursor-pointer hover:!bg-white/[0.03]">
                    <td className="table-cell font-mono text-xs text-slate-400">#{a.id}</td>
                    <td className="table-cell">
                      <div className="flex items-center gap-2.5"><Avatar name={a.user?.name || ""} color={a.user?.avatar_color} size={28} /><span className="whitespace-nowrap text-white">{a.user?.name}</span></div>
                    </td>
                    <td className="table-cell"><div className="max-w-[220px] truncate text-slate-200">{a.transaction?.merchant}</div><div className="text-xs text-slate-500">{flag(a.transaction?.country)} {a.transaction?.city}</div></td>
                    <td className="table-cell text-right font-mono font-semibold text-white">{money(a.transaction?.amount)}</td>
                    <td className="table-cell"><span className="font-display font-bold" style={{ color: riskColor(a.transaction?.risk_score) }}>{a.transaction?.risk_score}</span></td>
                    <td className="table-cell"><SeverityBadge severity={a.severity} /></td>
                    <td className="table-cell"><StatusBadge status={a.status} /></td>
                    <td className="table-cell text-slate-400">{a.assigned_to || "—"}</td>
                    <td className="table-cell whitespace-nowrap text-slate-500">{timeAgo(a.created_at)}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
        {Object.entries(ALERT_STATUS).map(([k, v]) => <span key={k}>{v.label}: {(alerts || []).filter((a) => a.status === k).length}</span>)}
      </div>

      <Drawer open={!!openId} onClose={() => setOpenId(null)}>
        {openId && <CaseDetail id={openId} onChanged={(u) => { setAlerts((cur) => cur.map((x) => (x.id === u.id ? { ...x, ...u } : x))); refreshCount(); }} />}
      </Drawer>
    </div>
  );
}
