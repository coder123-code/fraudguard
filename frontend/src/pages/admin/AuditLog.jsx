import { useEffect, useState } from "react";
import { RefreshCw, ScrollText, Search } from "lucide-react";
import api, { errMsg } from "../../api/client";
import { Card, EmptyState, ErrorBanner, PageHeader, Skeleton } from "../../components/ui";
import { useSocketEvent } from "../../context/AlertContext";
import { dateTime } from "../../lib/format";

const ACTION_TONE = (a) =>
  /FRAUD|DECLINED|FAILED|BLACKLIST_ADDED/.test(a) ? "text-red-300 bg-red-500/10 border-red-400/20"
  : /LEGIT|VERIFIED|TRUSTED/.test(a) ? "text-emerald-300 bg-emerald-500/10 border-emerald-400/20"
  : /RULE|SIMULAT/.test(a) ? "text-violet-300 bg-violet-500/10 border-violet-400/20"
  : "text-slate-300 bg-white/5 border-white/10";

export default function AuditLog() {
  const [rows, setRows] = useState(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      api.get("/admin/audit-log", { params: { search: search || undefined } }).then((r) => { setRows(r.data); setError(""); }).catch((e) => setError(errMsg(e)));
    }, 250);
    return () => clearTimeout(t);
  }, [search, tick]);
  useSocketEvent("fraud_alert", () => setTick((n) => n + 1));

  return (
    <div>
      <PageHeader icon={ScrollText} title="Audit log" subtitle="Every login, rule change, alert and customer action." actions={<button className="btn-ghost" onClick={() => setTick((n) => n + 1)}><RefreshCw size={15} /> Refresh</button>} />
      <ErrorBanner message={error} />
      <Card className="mb-4 p-3">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input pl-9" placeholder="Search actor, action, target, details" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </Card>
      <Card className="overflow-hidden p-0">
        {!rows ? <div className="p-4"><Skeleton className="h-96" /></div> : rows.length === 0 ? <EmptyState icon={ScrollText} title="No entries" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-white/[0.06] bg-white/[0.02]">
                <tr><th className="table-head">Time</th><th className="table-head">Actor</th><th className="table-head">Action</th><th className="table-head">Target</th><th className="table-head">Details</th></tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.02]">
                    <td className="table-cell whitespace-nowrap text-slate-400">{dateTime(r.created_at)}</td>
                    <td className="table-cell whitespace-nowrap font-mono text-xs text-slate-300">{r.actor}</td>
                    <td className="table-cell"><span className={`chip whitespace-nowrap font-mono !text-[10px] ${ACTION_TONE(r.action)}`}>{r.action}</span></td>
                    <td className="table-cell whitespace-nowrap font-mono text-xs text-slate-400">{r.target}</td>
                    <td className="table-cell max-w-md truncate text-slate-400" title={r.details}>{r.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
