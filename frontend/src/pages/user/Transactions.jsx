import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Activity, List, Map as MapIcon, Search, SearchX } from "lucide-react";
import api, { errMsg } from "../../api/client";
import TxnMap from "../../components/TxnMap";
import { CategoryIcon } from "../../components/TxnList";
import { Card, DecisionBadge, Drawer, EmptyState, ErrorBanner, PageHeader, Skeleton } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { catLabel, dateTime, decisionMeta, flag, money, riskColor, ruleLabel } from "../../lib/format";

const CATS = ["groceries", "dining", "transport", "shopping", "subscriptions", "entertainment", "utilities", "transfer", "electronics", "crypto", "gift_cards", "gambling", "wire_service", "digital_goods"];
const DECS = ["ALLOW", "OTP_REQUIRED", "APPROVED_AFTER_OTP", "BLOCKED", "OTP_FAILED"];

export function TxnDetail({ txn, home }) {
  if (!txn) return null;
  const m = decisionMeta(txn.decision);
  return (
    <div className="p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <CategoryIcon category={txn.category} size={46} />
        <div>
          <div className="font-display text-xl font-bold text-white">{txn.merchant}</div>
          <div className="text-sm text-slate-400">{dateTime(txn.created_at)}</div>
        </div>
      </div>
      <div className="mt-6 flex items-end justify-between">
        <div className="font-display text-4xl font-bold text-white">{money(txn.amount)}</div>
        <DecisionBadge decision={txn.decision} />
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
        {[
          ["Category", catLabel(txn.category)], ["Type", txn.type], ["Location", `${flag(txn.country)} ${txn.city}, ${txn.country}`],
          ["Status", txn.status], ["Device", txn.device_id], ["IP address", txn.ip],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <div className="text-[11px] uppercase tracking-wider text-slate-500">{k}</div>
            <div className="mt-0.5 truncate capitalize text-slate-200">{v || "—"}</div>
          </div>
        ))}
      </div>
      <div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">Risk score</span>
          <span className="font-display text-xl font-bold" style={{ color: riskColor(txn.risk_score) }}>{txn.risk_score}/100</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div initial={{ width: 0 }} animate={{ width: `${txn.risk_score}%` }} transition={{ duration: 1 }} className="h-full rounded-full" style={{ background: m.color }} />
        </div>
        {txn.rules_fired?.length > 0 && (
          <div className="mt-4 space-y-2">
            {txn.rules_fired.map((h) => (
              <div key={h.rule_code} className="flex gap-2.5 text-sm">
                <span className="font-mono text-xs font-bold text-red-300">+{h.weight}</span>
                <div><span className="font-semibold text-white">{ruleLabel(h.rule_code)}:</span> <span className="text-slate-400">{h.detail}</span></div>
              </div>
            ))}
          </div>
        )}
        {txn.block_reason && <div className="mt-3 text-sm text-red-300">Declined: {txn.block_reason}</div>}
      </div>
      {txn.lat != null && <TxnMap transactions={[txn]} home={home} height={240} className="mt-5" />}
    </div>
  );
}

export default function Transactions() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("table");
  const [filters, setFilters] = useState({ search: "", category: "", decision: "", from: "", to: "" });
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      api.get("/transactions", { params }).then((r) => { setRows(r.data); setError(""); }).catch((e) => setError(errMsg(e)));
    }, 250);
    return () => clearTimeout(t);
  }, [filters]);

  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const home = user ? { lat: user.home_lat, lng: user.home_lng, label: user.home_city } : null;
  const totals = useMemo(() => {
    if (!rows) return null;
    return { count: rows.length, flagged: rows.filter((r) => r.risk_score >= 30).length, spent: rows.filter((r) => r.status === "completed").reduce((s, r) => s + r.amount, 0) };
  }, [rows]);

  return (
    <div>
      <PageHeader icon={Activity} title="Transactions" subtitle={totals ? `${totals.count} transactions · ${money(totals.spent)} spent · ${totals.flagged} flagged` : "Your full history"}
        actions={
          <div className="flex rounded-xl border border-white/10 bg-white/[0.03] p-1">
            {[["table", List, "Table"], ["map", MapIcon, "Map"]].map(([v, Icon, label]) => (
              <button key={v} onClick={() => setView(v)} className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${view === v ? "text-white" : "text-slate-400 hover:text-slate-200"}`}>
                {view === v && <motion.span layoutId="view-toggle" className="absolute inset-0 rounded-lg bg-indigo-500/25" />}
                <Icon size={15} className="relative" /><span className="relative">{label}</span>
              </button>
            ))}
          </div>
        } />
      <ErrorBanner message={error} />

      <Card className="mb-5 grid gap-3 p-4 md:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input pl-10" placeholder="Search merchant, city…" value={filters.search} onChange={set("search")} />
        </div>
        <select className="input" value={filters.category} onChange={set("category")} aria-label="Category">
          <option value="">All categories</option>
          {CATS.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}
        </select>
        <select className="input" value={filters.decision} onChange={set("decision")} aria-label="Decision">
          <option value="">All decisions</option>
          {DECS.map((d) => <option key={d} value={d}>{decisionMeta(d).label}</option>)}
        </select>
        <input type="date" className="input" value={filters.from} onChange={set("from")} aria-label="From date" />
        <input type="date" className="input" value={filters.to} onChange={set("to")} aria-label="To date" />
      </Card>

      {!rows ? (
        <Skeleton className="h-[480px]" />
      ) : rows.length === 0 ? (
        <Card><EmptyState icon={SearchX} title="No transactions match" text="Try clearing a filter or widening the date range." /></Card>
      ) : view === "map" ? (
        <Card className="p-3">
          <TxnMap transactions={rows} home={home} height={560} />
          <div className="flex flex-wrap gap-4 px-2 pt-3 text-xs text-slate-400">
            {["ALLOW", "OTP_REQUIRED", "BLOCKED"].map((d) => (
              <span key={d} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: decisionMeta(d).color }} />{decisionMeta(d).label}</span>
            ))}
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-indigo-500 ring-2 ring-indigo-300" />Home</span>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-white/[0.06] bg-white/[0.02]">
                <tr><th className="table-head">Merchant</th><th className="table-head">Date</th><th className="table-head">Location</th><th className="table-head text-right">Amount</th><th className="table-head">Risk</th><th className="table-head">Decision</th></tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {rows.slice(0, 300).map((t, i) => (
                  <motion.tr key={t.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i * 0.012, 0.4) }}
                    onClick={() => setSelected(t)} className="cursor-pointer transition-colors hover:bg-white/[0.03]">
                    <td className="table-cell">
                      <div className="flex items-center gap-3">
                        <CategoryIcon category={t.category} size={34} />
                        <div><div className="font-medium text-white">{t.merchant}</div><div className="text-xs text-slate-500">{catLabel(t.category)}</div></div>
                      </div>
                    </td>
                    <td className="table-cell whitespace-nowrap text-slate-400">{dateTime(t.created_at)}</td>
                    <td className="table-cell whitespace-nowrap text-slate-300">{flag(t.country)} {t.city}</td>
                    <td className={`table-cell text-right font-mono font-semibold ${t.status === "declined" ? "text-slate-500 line-through" : "text-white"}`}>{money(t.amount)}</td>
                    <td className="table-cell">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-14 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full" style={{ width: `${t.risk_score}%`, background: riskColor(t.risk_score) }} /></div>
                        <span className="w-6 text-xs tabular-nums text-slate-400">{t.risk_score}</span>
                      </div>
                    </td>
                    <td className="table-cell"><DecisionBadge decision={t.decision} /></td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 300 && <div className="border-t border-white/[0.06] p-3 text-center text-xs text-slate-500">Showing 300 of {rows.length}. Narrow your filters to see more.</div>}
        </Card>
      )}

      <Drawer open={!!selected} onClose={() => setSelected(null)} width="max-w-lg">
        <TxnDetail txn={selected} home={home} />
      </Drawer>
    </div>
  );
}
