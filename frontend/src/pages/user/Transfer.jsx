import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Clock, Loader2, Plus, Send, UserPlus, X } from "lucide-react";
import api, { errMsg } from "../../api/client";
import TxnResultModal from "../../components/TxnResultModal";
import { Avatar, Card, ErrorBanner, PageHeader, Skeleton } from "../../components/ui";
import { money, timeAgo } from "../../lib/format";
import { txnLocation, useGeo } from "../../context/LocationContext";

const COLORS = ["#6366f1", "#06b6d4", "#ec4899", "#10b981", "#f59e0b", "#8b5cf6"];
const isNew = (p) => Date.now() - new Date(p.created_at).getTime() < 24 * 3600 * 1000;

export default function Transfer() {
  const [payees, setPayees] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [payeeId, setPayeeId] = useState(null);
  const [accountId, setAccountId] = useState(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [newPayee, setNewPayee] = useState({ name: "", account_number: "", bank_name: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const { location } = useGeo();

  const load = async () => {
    try {
      const [p, a] = await Promise.all([api.get("/payees"), api.get("/accounts")]);
      setPayees(p.data);
      setAccounts(a.data);
      setAccountId((id) => id ?? a.data.find((x) => x.type === "checking")?.id);
    } catch (e) {
      setError(errMsg(e));
    }
  };
  useEffect(() => { load(); }, []);

  const addPayee = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post("/payees", newPayee);
      setPayees((p) => [data, ...p]);
      setPayeeId(data.id);
      setAdding(false);
      setNewPayee({ name: "", account_number: "", bank_name: "" });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!payeeId) return setError("Choose who you're sending money to.");
    if (!(Number(amount) > 0)) return setError("Enter an amount greater than $0.");
    setBusy(true);
    try {
      const { data } = await api.post("/transactions", { type: "transfer", payee_id: payeeId, account_id: accountId, amount: Number(amount), note, ...txnLocation(location) });
      setResult(data);
      load();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const selected = payees?.find((p) => p.id === payeeId);
  const account = accounts.find((a) => a.id === accountId);

  return (
    <div>
      <PageHeader icon={Send} title="Send money" subtitle="Transfers are screened by FraudGuard before they leave your account." />
      <ErrorBanner message={error} />

      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display font-semibold text-white">1. Choose payee</h3>
            <button type="button" onClick={() => setAdding((a) => !a)} className="btn-ghost !py-1.5 text-xs">
              {adding ? <><X size={14} /> Cancel</> : <><UserPlus size={14} /> New payee</>}
            </button>
          </div>

          <AnimatePresence>
            {adding && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="mb-4 grid gap-3 rounded-xl border border-indigo-400/20 bg-indigo-500/[0.05] p-4 sm:grid-cols-3">
                  <input className="input" placeholder="Full name" value={newPayee.name} onChange={(e) => setNewPayee({ ...newPayee, name: e.target.value })} />
                  <input className="input" placeholder="Account number" inputMode="numeric" value={newPayee.account_number} onChange={(e) => setNewPayee({ ...newPayee, account_number: e.target.value })} />
                  <input className="input" placeholder="Bank (optional)" value={newPayee.bank_name} onChange={(e) => setNewPayee({ ...newPayee, bank_name: e.target.value })} />
                  <div className="flex items-center justify-between gap-3 sm:col-span-3">
                    <span className="text-xs text-slate-400">New payees get extra checks on transfers over $1,000 for 24 hours.</span>
                    <button type="button" onClick={addPayee} disabled={busy || !newPayee.name || newPayee.account_number.length < 4} className="btn-primary !py-2 text-xs"><Plus size={14} /> Add payee</button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {!payees ? (
            <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {payees.map((p, i) => {
                const active = p.id === payeeId;
                return (
                  <motion.button type="button" key={p.id} onClick={() => setPayeeId(p.id)} whileTap={{ scale: 0.98 }}
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                    className={`relative flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${active ? "border-indigo-400/50 bg-indigo-500/10 shadow-glow" : "border-white/[0.07] bg-white/[0.03] hover:border-white/15"}`}>
                    <Avatar name={p.name} color={COLORS[p.id % COLORS.length]} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-white">{p.name}</div>
                      <div className="truncate text-xs text-slate-400">{p.bank_name} · {p.account_number_masked}</div>
                      {isNew(p) && <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300"><Clock size={10} /> Added {timeAgo(p.created_at)}</div>}
                    </div>
                    {active && <motion.div layoutId="payee-check" className="grid h-6 w-6 place-items-center rounded-full bg-indigo-500 text-white"><Check size={14} /></motion.div>}
                  </motion.button>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-6 lg:col-span-2">
          <h3 className="mb-4 font-display font-semibold text-white">2. Amount</h3>
          <label className="label">From account</label>
          <div className="mb-4 grid grid-cols-2 gap-2">
            {accounts.map((a) => (
              <button type="button" key={a.id} onClick={() => setAccountId(a.id)}
                className={`rounded-xl border px-3 py-2.5 text-left text-sm transition ${a.id === accountId ? "border-indigo-400/50 bg-indigo-500/10" : "border-white/[0.07] bg-white/[0.03] hover:border-white/15"}`}>
                <div className="capitalize text-slate-300">{a.type}</div>
                <div className="font-mono text-xs text-slate-500">{money(a.balance)}</div>
              </button>
            ))}
          </div>

          <label className="label" htmlFor="amount">Amount</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-2xl text-slate-500">$</span>
            <input id="amount" className="input !py-4 pl-9 font-display !text-3xl font-bold" inputMode="decimal" placeholder="0.00"
              value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {[50, 250, 1500, 5000].map((v) => (
              <button type="button" key={v} onClick={() => setAmount(String(v))} className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-xs text-slate-300 hover:border-white/20">{money(v, { maximumFractionDigits: 0 })}</button>
            ))}
          </div>

          <label className="label mt-4" htmlFor="note">Note</label>
          <input id="note" className="input" placeholder="What's it for?" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />

          <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-sm">
            <div className="flex justify-between text-slate-400"><span>To</span><span className="text-slate-200">{selected?.name || "—"}</span></div>
            <div className="mt-1 flex justify-between text-slate-400"><span>From</span><span className="capitalize text-slate-200">{account?.type || "—"}</span></div>
            <div className="mt-1 flex justify-between text-slate-400"><span>Sent from</span><span className="truncate pl-3 text-slate-200">{location.city}, {location.country}</span></div>
            <div className="mt-1 flex justify-between text-slate-400"><span>Fee</span><span className="text-emerald-300">Free</span></div>
          </div>

          <button type="submit" disabled={busy} className="btn-primary mt-5 w-full !py-3">
            {busy ? <Loader2 size={18} className="animate-spin" /> : <><Send size={16} /> Send {Number(amount) > 0 ? money(amount) : ""}</>}
          </button>
        </Card>
      </form>

      <TxnResultModal open={!!result} result={result} onClose={() => { setResult(null); setAmount(""); setNote(""); }} onUpdated={load} />
    </div>
  );
}
