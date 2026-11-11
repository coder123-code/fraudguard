import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Ban, Globe, Loader2, Plus, Store, Trash2 } from "lucide-react";
import api, { errMsg } from "../../api/client";
import { Card, EmptyState, ErrorBanner, PageHeader, Skeleton } from "../../components/ui";

export default function Blacklist() {
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState({ type: "merchant", value: "", reason: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { api.get("/admin/blacklist").then((r) => setRows(r.data)).catch((e) => setError(errMsg(e))); }, []);

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post("/admin/blacklist", form);
      setRows((r) => [data, ...r]);
      setForm({ ...form, value: "", reason: "" });
      setError("");
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (b) => {
    setRows((r) => r.filter((x) => x.id !== b.id));
    try { await api.delete(`/admin/blacklist/${b.id}`); } catch (e) { setError(errMsg(e)); }
  };

  return (
    <div>
      <PageHeader icon={Ban} title="Blacklist" subtitle="Any transaction from a listed merchant or IP is blocked instantly (weight 100)." />
      <ErrorBanner message={error} />
      <Card className="mb-5 p-4">
        <form onSubmit={add} className="grid gap-3 md:grid-cols-[160px_1fr_1fr_auto]">
          <div className="flex rounded-xl border border-white/10 bg-white/[0.03] p-1">
            {[["merchant", Store], ["ip", Globe]].map(([t, Icon]) => (
              <button type="button" key={t} onClick={() => setForm({ ...form, type: t })}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold uppercase ${form.type === t ? "bg-white/10 text-white" : "text-slate-400"}`}>
                <Icon size={13} /> {t}
              </button>
            ))}
          </div>
          <input className="input" required placeholder={form.type === "ip" ? "e.g. 203.0.113.45" : "Exact merchant name"} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
          <input className="input" placeholder="Reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          <button className="btn-danger" disabled={busy || !form.value.trim()}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Add</button>
        </form>
      </Card>
      {!rows ? <Skeleton className="h-64" /> : rows.length === 0 ? <Card><EmptyState icon={Ban} title="Blacklist is empty" /></Card> : (
        <div className="grid gap-3 md:grid-cols-2">
          <AnimatePresence initial={false}>
            {rows.map((b) => (
              <motion.div key={b.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                className="glass flex items-center gap-3 p-4">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-red-500/15 text-red-300">{b.type === "ip" ? <Globe size={18} /> : <Store size={18} />}</div>
                <div className="min-w-0 flex-1">
                  <div className={`truncate font-semibold text-white ${b.type === "ip" ? "font-mono" : ""}`}>{b.value}</div>
                  <div className="truncate text-xs text-slate-500"><span className="uppercase">{b.type}</span>{b.reason ? ` · ${b.reason}` : ""}</div>
                </div>
                <button onClick={() => remove(b)} aria-label={`Remove ${b.value}`} className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-300"><Trash2 size={16} /></button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
