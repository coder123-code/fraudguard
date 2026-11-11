import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, CreditCard, Eye, EyeOff, PiggyBank, Send, ShieldAlert, ShieldCheck, ShoppingBag, Wallet } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api, { errMsg } from "../../api/client";
import TxnList from "../../components/TxnList";
import { Card, CountUp, ErrorBanner, SectionTitle, Skeleton, chartTooltipStyle } from "../../components/ui";
import { useSocketEvent } from "../../context/AlertContext";
import { catColor, catLabel, foldCategory, money, shortDate } from "../../lib/format";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const QUICK = [
  { to: "/transfer", label: "Send money", icon: Send, cls: "from-indigo-500/25 to-violet-500/10 text-indigo-200" },
  { to: "/simulate", label: "Card purchase", icon: ShoppingBag, cls: "from-cyan-500/25 to-sky-500/10 text-cyan-200" },
  { to: "/cards", label: "Manage cards", icon: CreditCard, cls: "from-fuchsia-500/25 to-pink-500/10 text-fuchsia-200" },
  { to: "/security", label: "Security", icon: ShieldCheck, cls: "from-emerald-500/25 to-teal-500/10 text-emerald-200" },
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [hidden, setHidden] = useState(false);
  const navigate = useNavigate();

  const load = useCallback(() => {
    api.get("/dashboard").then((r) => { setData(r.data); setError(""); }).catch((e) => setError(errMsg(e)));
  }, []);
  useEffect(load, [load]);
  useSocketEvent("fraud_alert", load);
  useSocketEvent("transaction_updated", load);

  const donut = useMemo(() => {
    if (!data) return [];
    const folded = {};
    data.monthly_spend_by_category.forEach((c) => {
      const k = foldCategory(c.category);
      folded[k] = (folded[k] || 0) + c.amount;
    });
    return Object.entries(folded).map(([category, amount]) => ({ category, amount: Math.round(amount * 100) / 100 }))
      .sort((a, b) => (a.category === "other") - (b.category === "other") || b.amount - a.amount);
  }, [data]);

  if (error && !data) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-72" />
        <div className="grid gap-5 lg:grid-cols-3"><Skeleton className="h-56 lg:col-span-2" /><Skeleton className="h-56" /></div>
        <div className="grid gap-5 lg:grid-cols-3"><Skeleton className="h-80 lg:col-span-2" /><Skeleton className="h-80" /></div>
      </div>
    );
  }

  const first = data.user.name.split(" ")[0];
  const fmt = (v) => (hidden ? "••••••" : money(v));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="font-display text-2xl font-bold text-white sm:text-3xl">
            {greeting()}, {first} <span className="inline-block origin-[70%_70%] animate-[wave_2s_ease-in-out_1]">👋</span>
          </motion.h1>
          <p className="mt-1 text-sm text-slate-400">Here's what's happening with your money today.</p>
        </div>
        <div className="text-xs text-slate-500">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
      </div>

      {(data.open_alerts > 0 || data.pending_otp > 0) && (
        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}
          className="relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-red-400/25 bg-gradient-to-r from-red-500/15 via-red-500/5 to-transparent p-4 sm:flex-row sm:items-center">
          <motion.div animate={{ scale: [1, 1.12, 1] }} transition={{ repeat: Infinity, duration: 1.6 }}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-500/20 text-red-300"><ShieldAlert size={22} /></motion.div>
          <div className="flex-1">
            <div className="font-semibold text-white">
              {data.open_alerts > 0 ? `${data.open_alerts} transaction${data.open_alerts > 1 ? "s" : ""} need${data.open_alerts > 1 ? "" : "s"} your review` : "A payment is waiting for verification"}
            </div>
            <div className="text-sm text-slate-300">We noticed unusual activity. Let us know if it was you.</div>
          </div>
          <button onClick={() => navigate("/alerts")} className="btn-danger">Review now <ArrowRight size={16} /></button>
        </motion.div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="relative overflow-hidden p-6 lg:col-span-2">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-gradient-to-br from-indigo-500/30 via-violet-500/20 to-transparent blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-cyan-500/10 blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-2 text-sm text-slate-400">
              Total balance
              <button onClick={() => setHidden((h) => !h)} aria-label="Toggle balance visibility" className="rounded p-1 hover:bg-white/10 hover:text-white">
                {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <div className="mt-1 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
              {hidden ? "••••••" : <CountUp value={data.total_balance} format={(v) => money(v)} duration={1.8} />}
            </div>
            <div className="mt-2 text-sm text-slate-400">Spent this month: <span className="font-semibold text-slate-200">{fmt(data.month_total)}</span></div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {data.accounts.map((a, i) => (
                <motion.div key={a.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.1 }} whileHover={{ y: -2 }}
                  className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
                  <div className={`grid h-11 w-11 place-items-center rounded-xl ${a.type === "checking" ? "bg-indigo-500/15 text-indigo-200" : "bg-emerald-500/15 text-emerald-200"}`}>
                    {a.type === "checking" ? <Wallet size={20} /> : <PiggyBank size={20} />}
                  </div>
                  <div className="flex-1">
                    <div className="text-xs capitalize text-slate-400">{a.type} · {a.account_number_masked}</div>
                    <div className="font-display text-lg font-semibold text-white">{fmt(a.balance)}</div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <SectionTitle>Quick actions</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {QUICK.map((q, i) => (
              <motion.div key={q.to} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 + i * 0.06 }}>
                <Link to={q.to} className="group flex flex-col items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-4 transition hover:-translate-y-0.5 hover:border-white/15 hover:bg-white/[0.06]">
                  <div className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${q.cls} transition group-hover:scale-110`}><q.icon size={18} /></div>
                  <span className="text-sm font-medium text-slate-200">{q.label}</span>
                </Link>
              </motion.div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <SectionTitle right={<span className="text-xs text-slate-500">Last 30 days</span>}>Daily spending</SectionTitle>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.daily_spend} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3987e5" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#3987e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
                <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={28} />
                <YAxis tickFormatter={(v) => `$${v}`} tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} width={56} />
                <Tooltip {...chartTooltipStyle} labelFormatter={shortDate} formatter={(v) => [money(v), "Spent"]} />
                <Area type="monotone" dataKey="amount" stroke="#3987e5" strokeWidth={2} fill="url(#spendFill)"
                  activeDot={{ r: 5, stroke: "#0a0e20", strokeWidth: 2, fill: "#3987e5" }} animationDuration={1200} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <SectionTitle right={<span className="text-xs text-slate-500">This month</span>}>Spending by category</SectionTitle>
          {donut.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">No spending yet this month.</div>
          ) : (
            <>
              <div className="relative h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={donut} dataKey="amount" nameKey="category" innerRadius={58} outerRadius={84} paddingAngle={2}
                      stroke="#0a0e20" strokeWidth={2} cornerRadius={4} animationDuration={1100}>
                      {donut.map((d) => <Cell key={d.category} fill={catColor(d.category)} />)}
                    </Pie>
                    <Tooltip {...chartTooltipStyle} formatter={(v, n) => [money(v), catLabel(n)]} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-500">Total</div>
                    <div className="font-display text-lg font-bold text-white">{fmt(data.month_total)}</div>
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                {donut.slice(0, 6).map((d) => (
                  <div key={d.category} className="flex items-center gap-2.5 text-sm">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: catColor(d.category) }} />
                    <span className="flex-1 text-slate-300">{catLabel(d.category)}</span>
                    <span className="font-mono text-slate-200">{fmt(d.amount)}</span>
                    <span className="w-10 text-right text-xs text-slate-500">{Math.round((d.amount / data.month_total) * 100)}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      <Card className="p-6">
        <SectionTitle right={<Link to="/transactions" className="flex items-center gap-1 text-sm text-indigo-300 hover:text-indigo-200">View all <ArrowRight size={14} /></Link>}>
          Recent transactions
        </SectionTitle>
        <TxnList items={data.recent_transactions} onSelect={() => navigate("/transactions")} />
      </Card>
    </div>
  );
}
