import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ChevronRight, Search, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api, { errMsg } from "../../api/client";
import { Avatar, Card, ErrorBanner, PageHeader, Skeleton } from "../../components/ui";
import { flag, money, num, riskColor } from "../../lib/format";

export default function Customers() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("risk");
  const navigate = useNavigate();

  useEffect(() => { api.get("/admin/customers").then((r) => setRows(r.data)).catch((e) => setError(errMsg(e))); }, []);

  const shown = (rows || [])
    .filter((c) => `${c.name} ${c.email} ${c.home_city}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (sort === "risk" ? b.open_alerts - a.open_alerts || b.avg_risk - a.avg_risk : sort === "name" ? a.name.localeCompare(b.name) : b.total_balance - a.total_balance));

  return (
    <div>
      <PageHeader icon={Users} title="Customers" subtitle={rows ? `${rows.length} customers across ${new Set(rows.map((r) => r.home_country)).size} countries` : ""} />
      <ErrorBanner message={error} />
      <Card className="mb-4 flex flex-col gap-3 p-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input pl-9" placeholder="Search name, email, city" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input sm:w-48" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="risk">Sort: risk</option><option value="name">Sort: name</option><option value="balance">Sort: balance</option>
        </select>
      </Card>
      {!rows ? <Skeleton className="h-96" /> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((c, i) => (
            <motion.button key={c.id} onClick={() => navigate(`/admin/customers/${c.id}`)}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.03, 0.4) }} whileHover={{ y: -3 }}
              className="glass group flex items-center gap-4 p-4 text-left hover:border-white/15">
              <Avatar name={c.name} color={c.avatar_color} size={46} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-semibold text-white">{c.name}</span>
                  {c.role === "user" && <span className="chip border-indigo-400/30 bg-indigo-500/10 !py-0 text-[10px] text-indigo-200">demo</span>}
                </div>
                <div className="truncate text-xs text-slate-500">{flag(c.home_country)} {c.home_city} · {num(c.transaction_count)} txns · {money(c.total_balance, { maximumFractionDigits: 0 })}</div>
                <div className="mt-2 flex items-center gap-3 text-xs">
                  <span className="text-slate-400">avg risk <b style={{ color: riskColor(c.avg_risk * 3) }}>{c.avg_risk}</b></span>
                  <span className="text-slate-400">{c.alert_count} alerts</span>
                  {c.open_alerts > 0 && <span className="chip border-red-400/30 bg-red-500/10 !py-0 text-[10px] text-red-300">{c.open_alerts} open</span>}
                </div>
              </div>
              <ChevronRight size={18} className="text-slate-600 transition group-hover:translate-x-1 group-hover:text-slate-300" />
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
}
