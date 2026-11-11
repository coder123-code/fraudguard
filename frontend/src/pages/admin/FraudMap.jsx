import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Flame, Map as MapIcon, MapPin } from "lucide-react";
import api, { errMsg } from "../../api/client";
import TxnMap from "../../components/TxnMap";
import { Card, ErrorBanner, PageHeader, Skeleton } from "../../components/ui";
import { useSocketEvent } from "../../context/AlertContext";
import { decisionMeta, flag, money } from "../../lib/format";

const PERIODS = [["1", "24h"], ["7", "7 days"], ["30", "30 days"], ["90", "All"]];
const DECISION_FILTERS = [
  ["", "All flagged"], ["BLOCKED", "Blocked"], ["OTP_REQUIRED,APPROVED_AFTER_OTP,OTP_FAILED", "Step-up (OTP)"],
];

export default function FraudMap() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("30");
  const [decision, setDecision] = useState("");
  const [minScore, setMinScore] = useState(30);
  const [mode, setMode] = useState("heat");

  useEffect(() => {
    const from = new Date(Date.now() - Number(period) * 864e5).toISOString().slice(0, 10);
    api.get("/admin/transactions", { params: { flagged: 1, limit: 2000, from, decision: decision || undefined, min_score: minScore } })
      .then((r) => { setRows(r.data); setError(""); })
      .catch((e) => setError(errMsg(e)));
  }, [period, decision, minScore]);

  useSocketEvent("new_transaction", (t) => {
    if (t.risk_score >= minScore) setRows((r) => (r ? [t, ...r] : r));
  });

  const byCountry = useMemo(() => {
    const m = {};
    (rows || []).forEach((t) => { m[t.country] = m[t.country] || { count: 0, amount: 0 }; m[t.country].count++; m[t.country].amount += t.amount; });
    return Object.entries(m).sort((a, b) => b[1].count - a[1].count).slice(0, 8);
  }, [rows]);

  return (
    <div>
      <PageHeader icon={MapIcon} title="Fraud map" subtitle={rows ? `${rows.length} flagged transactions` : "Flagged transactions worldwide"}
        actions={
          <div className="flex rounded-xl border border-white/10 bg-white/[0.03] p-1">
            {[["heat", Flame, "Heat"], ["markers", MapPin, "Markers"]].map(([v, Icon, label]) => (
              <button key={v} onClick={() => setMode(v)} className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${mode === v ? "text-white" : "text-slate-400"}`}>
                {mode === v && <motion.span layoutId="map-mode" className="absolute inset-0 rounded-lg bg-indigo-500/25" />}
                <Icon size={15} className="relative" /><span className="relative">{label}</span>
              </button>
            ))}
          </div>
        } />
      <ErrorBanner message={error} />

      <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="flex gap-1 rounded-xl bg-white/[0.03] p-1">
          {PERIODS.map(([v, l]) => (
            <button key={v} onClick={() => setPeriod(v)} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${period === v ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}>{l}</button>
          ))}
        </div>
        <div className="flex gap-1 rounded-xl bg-white/[0.03] p-1">
          {DECISION_FILTERS.map(([v, l]) => (
            <button key={l} onClick={() => setDecision(v)} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${decision === v ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}>{l}</button>
          ))}
        </div>
        <label className="ml-auto flex items-center gap-3 text-xs text-slate-400">
          Min risk <span className="w-6 font-mono text-white">{minScore}</span>
          <input type="range" min={30} max={100} step={5} value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} className="w-32" />
        </label>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        {rows ? <TxnMap transactions={rows} mode={mode} height="calc(100vh - 290px)" showCustomer className="min-h-[480px]" /> : <Skeleton className="h-[600px]" />}
        <div className="space-y-4">
          <Card className="p-4">
            <div className="mb-3 text-sm font-semibold text-white">Hotspots</div>
            <div className="space-y-2.5">
              {byCountry.map(([c, v]) => (
                <div key={c} className="flex items-center gap-3 text-sm">
                  <span className="text-lg">{flag(c)}</span>
                  <span className="flex-1 text-slate-300">{c}</span>
                  <span className="text-xs text-slate-500">{money(v.amount, { maximumFractionDigits: 0 })}</span>
                  <span className="w-8 text-right font-mono text-white">{v.count}</span>
                </div>
              ))}
              {rows && byCountry.length === 0 && <div className="text-sm text-slate-500">No flagged transactions in this range.</div>}
            </div>
          </Card>
          <Card className="space-y-2 p-4 text-xs text-slate-400">
            {["BLOCKED", "OTP_FAILED", "OTP_REQUIRED", "APPROVED_AFTER_OTP"].map((d) => (
              <div key={d} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: decisionMeta(d).color }} />{decisionMeta(d).label}</div>
            ))}
            <div className="pt-1 text-slate-500">Glow size scales with amount.</div>
          </Card>
        </div>
      </div>
    </div>
  );
}
