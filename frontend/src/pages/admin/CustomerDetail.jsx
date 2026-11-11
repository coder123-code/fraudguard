import { useEffect, useState } from "react";
import { ArrowLeft, Bell, CreditCard, Wallet } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import api, { errMsg } from "../../api/client";
import TxnList from "../../components/TxnList";
import TxnMap from "../../components/TxnMap";
import { Avatar, Card, ErrorBanner, SectionTitle, SeverityBadge, Skeleton, StatusBadge, chartTooltipStyle } from "../../components/ui";
import { catColor, catLabel, flag, foldCategory, money, shortDate, timeAgo } from "../../lib/format";

export default function CustomerDetail() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { setD(null); api.get(`/admin/customers/${id}`).then((r) => setD(r.data)).catch((e) => setError(errMsg(e))); }, [id]);

  if (error) return <ErrorBanner message={error} />;
  if (!d) return <div className="space-y-4"><Skeleton className="h-28" /><Skeleton className="h-72" /><Skeleton className="h-96" /></div>;
  const p = d.profile;
  const home = { lat: p.home_lat, lng: p.home_lng, label: p.home_city };
  const spend = Object.values(d.spend_by_category.reduce((acc, c) => {
    const k = foldCategory(c.category);
    acc[k] = { category: k, amount: (acc[k]?.amount || 0) + c.amount };
    return acc;
  }, {})).sort((a, b) => (a.category === "other") - (b.category === "other") || b.amount - a.amount);
  const maxSpend = Math.max(...spend.map((s) => s.amount), 1);

  return (
    <div className="space-y-5">
      <Link to="/admin/customers" className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"><ArrowLeft size={15} /> All customers</Link>
      <Card className="flex flex-col gap-5 p-6 md:flex-row md:items-center">
        <Avatar name={p.name} color={p.avatar_color} size={64} />
        <div className="flex-1">
          <h1 className="font-display text-2xl font-bold text-white">{p.name}</h1>
          <div className="text-sm text-slate-400">{p.email} · {flag(p.home_country)} {p.home_city}, {p.home_country} · customer since {new Date(p.created_at).getFullYear()}</div>
        </div>
        <div className="flex flex-wrap gap-3">
          {d.accounts.map((a) => (
            <div key={a.id} className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-2.5">
              <div className="flex items-center gap-1.5 text-xs capitalize text-slate-400"><Wallet size={12} /> {a.type}</div>
              <div className="font-mono font-semibold text-white">{money(a.balance)}</div>
            </div>
          ))}
          {d.cards.map((c) => (
            <div key={c.id} className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-2.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400"><CreditCard size={12} /> {c.masked_number.slice(-9)}</div>
              <div className={`text-sm font-semibold capitalize ${c.status === "frozen" ? "text-sky-300" : "text-emerald-300"}`}>{c.status}</div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <SectionTitle right={<span className="text-xs text-slate-500">Daily, last {d.risk_history.length} active days</span>}>Risk history</SectionTitle>
          <div className="h-64">
            <ResponsiveContainer>
              <LineChart data={d.risk_history} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
                <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={30} />
                <YAxis domain={[0, 100]} ticks={[0, 30, 60, 100]} tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                <ReferenceLine y={30} stroke="#f59e0b" strokeDasharray="4 4" strokeOpacity={0.5} />
                <ReferenceLine y={60} stroke="#ef4444" strokeDasharray="4 4" strokeOpacity={0.5} />
                <Tooltip {...chartTooltipStyle} labelFormatter={shortDate} />
                <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: "#94a3b8" }} />
                <Line type="monotone" dataKey="max_risk" name="Max risk" stroke="#e66767" strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: "#0a0e20", strokeWidth: 2 }} />
                <Line type="monotone" dataKey="avg_risk" name="Avg risk" stroke="#3987e5" strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: "#0a0e20", strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <SectionTitle>Spend by category</SectionTitle>
          <div className="space-y-3">
            {spend.map((s) => (
              <div key={s.category}>
                <div className="mb-1 flex justify-between text-sm"><span className="text-slate-300">{catLabel(s.category)}</span><span className="font-mono text-slate-400">{money(s.amount, { maximumFractionDigits: 0 })}</span></div>
                <div className="h-1.5 rounded-full bg-white/[0.06]"><div className="h-full rounded-full" style={{ width: `${(s.amount / maxSpend) * 100}%`, background: catColor(s.category) }} /></div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="p-5">
          <SectionTitle right={<span className="text-xs text-slate-500">{d.alerts.length} total</span>}><span className="flex items-center gap-2"><Bell size={16} /> Alerts</span></SectionTitle>
          {d.alerts.length === 0 ? <div className="py-8 text-center text-sm text-slate-500">No alerts for this customer.</div> : (
            <div className="space-y-2">
              {d.alerts.slice(0, 8).map((a) => {
                const t = d.transactions.find((x) => x.id === a.transaction_id);
                return (
                  <div key={a.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-sm">
                    <span className="font-mono text-xs text-slate-500">#{a.id}</span>
                    <span className="min-w-0 flex-1 truncate text-slate-200">{t ? `${t.merchant} · ${money(t.amount)}` : `Transaction ${a.transaction_id}`}</span>
                    <SeverityBadge severity={a.severity} /><StatusBadge status={a.status} />
                    <span className="hidden w-14 text-right text-xs text-slate-500 sm:block">{timeAgo(a.created_at)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
        <Card className="p-3">
          <TxnMap transactions={d.transactions.filter((t, i) => i < 40 || t.risk_score >= 30)} home={home} height={340} />
        </Card>
      </div>

      <Card className="p-5">
        <SectionTitle>Recent transactions</SectionTitle>
        <TxnList items={d.transactions.slice(0, 25)} />
      </Card>
    </div>
  );
}
