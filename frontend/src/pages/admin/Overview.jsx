import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, Briefcase, Globe2, PiggyBank, Radio, ShieldAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api, { errMsg } from "../../api/client";
import StatTile from "../../components/StatTile";
import { CategoryIcon } from "../../components/TxnList";
import { Card, DecisionBadge, ErrorBanner, PageHeader, SectionTitle, Skeleton, chartTooltipStyle } from "../../components/ui";
import { useSocketEvent } from "../../context/AlertContext";
import { compactMoney, decisionMeta, flag, money, num, timeOnly } from "../../lib/format";

const Globe = lazy(() => import("../../components/Globe"));

const axisTick = { fill: "#64748b", fontSize: 11 };

export default function Overview() {
  const [stats, setStats] = useState(null);
  const [globe, setGlobe] = useState({ points: [], arcs: [] });
  const [feed, setFeed] = useState([]);
  const [pulses, setPulses] = useState([]);
  const [error, setError] = useState("");
  const [fresh, setFresh] = useState(new Set());
  const refreshTimer = useRef(null);
  const navigate = useNavigate();

  const loadStats = useCallback(() => {
    api.get("/admin/stats").then((r) => { setStats(r.data); setError(""); }).catch((e) => setError(errMsg(e)));
  }, []);

  useEffect(() => {
    loadStats();
    api.get("/admin/globe").then((r) => setGlobe(r.data)).catch(() => {});
    api.get("/admin/transactions", { params: { limit: 40 } }).then((r) => setFeed(r.data)).catch(() => {});
  }, [loadStats]);

  useSocketEvent("new_transaction", (t) => {
    setFeed((f) => [t, ...f.filter((x) => x.id !== t.id)].slice(0, 60));
    setFresh((s) => new Set(s).add(t.id));
    if (t.lat != null) {
      const p = { lat: t.lat, lng: t.lng, decision: t.decision, amount: t.amount, city: t.city, customer: t.customer_name, id: t.id };
      setGlobe((g) => ({ ...g, points: [p, ...g.points].slice(0, 300) }));
      setPulses((ps) => [...ps.slice(-8), p]);
      setTimeout(() => setPulses((ps) => ps.filter((x) => x.id !== p.id)), 4000);
    }
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(loadStats, 800);
  });
  useSocketEvent("transaction_updated", (t) => setFeed((f) => f.map((x) => (x.id === t.id ? { ...x, ...t } : x))));
  useSocketEvent("alert_updated", () => loadStats());

  const hours = stats?.transactions_per_hour.map((h) => ({
    hour: new Date(h.hour).toLocaleTimeString("en-US", { hour: "numeric" }),
    clean: h.total - h.flagged, flagged: h.flagged,
  })) || [];
  const decisions = stats?.decision_breakdown
    .map((d) => ({ ...d, label: decisionMeta(d.decision).label, color: decisionMeta(d.decision).color }))
    .sort((a, b) => b.count - a.count) || [];
  const rules = stats?.rule_hits.slice().sort((a, b) => b.count - a.count) || [];

  return (
    <div className="space-y-6">
      <PageHeader icon={Globe2} title="Fraud operations" subtitle="Real-time view of every transaction across NovaBank."
        badge={<span className="chip border-emerald-400/30 bg-emerald-500/10 text-emerald-300"><Radio size={11} className="animate-pulse" /> Live</span>} />
      <ErrorBanner message={error} onRetry={loadStats} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats ? (
          <>
            <StatTile label="Transactions today" value={stats.transactions_today} icon={Activity} accent="indigo" hint={`${num(stats.total_transactions)} all time`} />
            <StatTile label="Flagged rate" value={stats.flagged_pct} format={(v) => `${v.toFixed(1)}%`} icon={ShieldAlert} accent="amber" hint={`${num(stats.flagged_count)} flagged`} delay={0.05} />
            <StatTile label="Money saved" value={stats.money_saved} format={(v) => compactMoney(v)} icon={PiggyBank} accent="green" hint="Blocked & failed-OTP value" delay={0.1} />
            <StatTile label="Open cases" value={stats.open_cases} icon={Briefcase} accent="red" hint="Open + investigating" delay={0.15} />
          </>
        ) : [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[118px]" />)}
      </div>

      <div className="grid gap-5 xl:grid-cols-5">
        <Card className="relative overflow-hidden p-4 xl:col-span-3">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_55%,rgba(99,102,241,.18),transparent_60%)]" />
          <div className="relative flex items-center justify-between px-2 pt-1">
            <h3 className="font-display font-semibold text-white">Global transaction activity</h3>
            <span className="text-xs text-slate-500">{globe.points.length} recent · arcs = flagged (home → location)</span>
          </div>
          <Suspense fallback={<Skeleton className="mt-3 h-[440px]" />}>
            <Globe points={globe.points} arcs={globe.arcs} pulses={pulses} height={440} />
          </Suspense>
        </Card>

        <Card className="flex flex-col p-5 xl:col-span-2">
          <SectionTitle right={<span className="flex items-center gap-1.5 text-xs text-emerald-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> streaming</span>}>
            Live transaction feed
          </SectionTitle>
          <div className="-mx-2 max-h-[452px] flex-1 overflow-y-auto px-2">
            <AnimatePresence initial={false}>
              {feed.map((t) => {
                const m = decisionMeta(t.decision);
                const isFresh = fresh.has(t.id);
                return (
                  <motion.div key={t.id} layout initial={{ opacity: 0, height: 0, x: -20 }} animate={{ opacity: 1, height: "auto", x: 0 }} exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}>
                    <div onClick={() => t.risk_score >= 30 && navigate("/admin/cases")}
                      className={`relative my-1 flex items-center gap-3 rounded-xl border px-3 py-2.5 transition ${isFresh && t.risk_score >= 30 ? "border-red-400/30 bg-red-500/[0.07]" : isFresh ? "border-indigo-400/20 bg-indigo-500/[0.05]" : "border-transparent hover:bg-white/[0.03]"} ${t.risk_score >= 30 ? "cursor-pointer" : ""}`}>
                      <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full" style={{ background: m.color }} />
                      <CategoryIcon category={t.category} size={34} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-white">{t.customer_name} <span className="text-slate-500">· {t.merchant}</span></div>
                        <div className="truncate text-xs text-slate-500">{flag(t.country)} {t.city} · {timeOnly(t.created_at)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-sm font-semibold text-white">{money(t.amount)}</div>
                        {t.decision === "ALLOW" ? <span className="text-[11px] text-slate-500">risk {t.risk_score}</span> : <DecisionBadge decision={t.decision} className="!px-2 !text-[10px]" />}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-1 lg:col-span-2">
          <SectionTitle right={<span className="text-xs text-slate-500">Last 24h</span>}>Transactions per hour</SectionTitle>
          <div className="h-60">
            {stats ? (
              <ResponsiveContainer>
                <BarChart data={hours} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
                  <XAxis dataKey="hour" tick={axisTick} axisLine={false} tickLine={false} interval={3} />
                  <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip {...chartTooltipStyle} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: "#94a3b8" }} />
                  <Bar dataKey="clean" name="Clean" stackId="a" fill="#3987e5" stroke="#0a0e20" strokeWidth={1} />
                  <Bar dataKey="flagged" name="Flagged" stackId="a" fill="#f59e0b" stroke="#0a0e20" strokeWidth={1} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <Skeleton className="h-full" />}
          </div>
        </Card>

        <Card className="p-5">
          <SectionTitle right={<span className="text-xs text-slate-500">All time</span>}>Decision breakdown</SectionTitle>
          <div className="h-60">
            {stats ? (
              <ResponsiveContainer>
                <BarChart data={decisions} layout="vertical" margin={{ top: 0, right: 40, left: 10, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="label" tick={{ fill: "#cbd5e1", fontSize: 12 }} axisLine={false} tickLine={false} width={92} />
                  <Tooltip {...chartTooltipStyle} formatter={(v) => [num(v), "Transactions"]} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={18} label={{ position: "right", fill: "#94a3b8", fontSize: 11 }}>
                    {decisions.map((d) => <Cell key={d.decision} fill={d.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : <Skeleton className="h-full" />}
          </div>
          
        </Card>

        <Card className="p-5">
          <SectionTitle right={<span className="text-xs text-slate-500">Hits, all time</span>}>Top rules</SectionTitle>
          <div className="h-60">
            {stats ? (
              <ResponsiveContainer>
                <BarChart data={rules} layout="vertical" margin={{ top: 0, right: 30, left: 10, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" tick={{ fill: "#cbd5e1", fontSize: 11 }} axisLine={false} tickLine={false} width={130} interval={0} />
                  <Tooltip {...chartTooltipStyle} formatter={(v) => [num(v), "Hits"]} />
                  <Bar dataKey="count" fill="#9085e9" radius={[0, 4, 4, 0]} barSize={12} label={{ position: "right", fill: "#94a3b8", fontSize: 11 }} />
                </BarChart>
              </ResponsiveContainer>
            ) : <Skeleton className="h-full" />}
          </div>
        </Card>
      </div>

      {stats?.top_risky_countries?.length > 0 && (
        <Card className="p-5">
          <SectionTitle>Top risky countries</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {stats.top_risky_countries.map((c, i) => {
              const max = stats.top_risky_countries[0].count;
              return (
                <div key={c.country} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-200">{flag(c.country)} {c.country}</span>
                    <span className="font-mono text-slate-400">{c.count}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${(c.count / max) * 100}%` }} transition={{ delay: i * 0.06, duration: 0.8 }} className="h-full rounded-full bg-gradient-to-r from-orange-500 to-red-500" />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
