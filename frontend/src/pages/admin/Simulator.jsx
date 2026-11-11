import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Ban, Bitcoin, CreditCard, FlaskConical, Gauge, Loader2, Plane, Skull, Terminal, Trash2, TrendingUp, UserPlus,
} from "lucide-react";
import api, { errMsg } from "../../api/client";
import { Card, DecisionBadge, ErrorBanner, PageHeader } from "../../components/ui";
import { decisionMeta, flag, money, ruleLabel } from "../../lib/format";

const META = {
  card_testing: { icon: CreditCard, grad: "from-sky-500/30 to-indigo-500/10" },
  impossible_travel: { icon: Plane, grad: "from-cyan-500/30 to-teal-500/10" },
  velocity: { icon: Gauge, grad: "from-violet-500/30 to-fuchsia-500/10" },
  amount_spike: { icon: TrendingUp, grad: "from-amber-500/30 to-orange-500/10" },
  high_risk_merchant: { icon: Bitcoin, grad: "from-orange-500/30 to-red-500/10" },
  new_payee_large: { icon: UserPlus, grad: "from-pink-500/30 to-rose-500/10" },
  blacklisted_merchant: { icon: Ban, grad: "from-red-500/30 to-rose-500/10" },
  account_takeover: { icon: Skull, grad: "from-red-600/40 to-fuchsia-600/15" },
};

export default function Simulator() {
  const [scenarios, setScenarios] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [userId, setUserId] = useState("");
  const [running, setRunning] = useState("");
  const [log, setLog] = useState([]);
  const [error, setError] = useState("");
  const logRef = useRef(null);

  useEffect(() => {
    Promise.all([api.get("/admin/simulate/scenarios"), api.get("/admin/customers")])
      .then(([s, c]) => {
        setScenarios(s.data);
        setCustomers(c.data);
        setUserId(String((c.data.find((x) => x.role === "user") || c.data[0])?.id || ""));
      })
      .catch((e) => setError(errMsg(e)));
  }, []);

  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" }); }, [log]);

  const push = (entry) => setLog((l) => [...l, { ...entry, key: `${Date.now()}-${Math.random()}` }]);

  const run = async (s) => {
    if (running) return;
    setRunning(s.key);
    setError("");
    const customer = customers.find((c) => String(c.id) === userId);
    push({ kind: "start", text: `▶ ${s.name} → ${customer?.name}`, sub: s.description });
    try {
      const { data } = await api.post("/admin/simulate", { scenario: s.key, user_id: Number(userId) });
      for (const r of data.results) {
        await new Promise((res) => setTimeout(res, 220));
        push(r.info ? { kind: "info", text: r.label } : { kind: "txn", ...r });
      }
      const flagged = data.results.filter((r) => !r.info && r.decision !== "ALLOW").length;
      push({ kind: "done", text: `✔ ${data.results.filter((r) => !r.info).length} transactions generated · ${flagged} flagged` });
    } catch (e) {
      push({ kind: "error", text: errMsg(e) });
    } finally {
      setRunning("");
    }
  };

  return (
    <div>
      <PageHeader icon={FlaskConical} title="Attack simulator" subtitle="Fire realistic fraud patterns at a customer and watch alerts appear live on both consoles."
        badge={<span className="chip border-cyan-400/30 bg-cyan-500/10 text-cyan-300">Demo</span>}
        actions={
          <select className="input min-w-[220px]" value={userId} onChange={(e) => setUserId(e.target.value)} aria-label="Target customer">
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.home_city}{c.role === "user" ? " (demo login)" : ""}</option>)}
          </select>
        } />
      <ErrorBanner message={error} />

      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <div className="grid gap-3 sm:grid-cols-2">
          {scenarios.map((s, i) => {
            const m = META[s.key] || {};
            const Icon = m.icon || FlaskConical;
            const isRunning = running === s.key;
            return (
              <motion.button key={s.key} onClick={() => run(s)} disabled={!!running || !userId}
                initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                whileHover={!running ? { y: -4, scale: 1.01 } : {}} whileTap={!running ? { scale: 0.98 } : {}}
                className={`glass group relative overflow-hidden p-5 text-left transition disabled:cursor-not-allowed ${running && !isRunning ? "opacity-50" : ""} ${isRunning ? "border-indigo-400/50 shadow-glow" : "hover:border-white/20"}`}>
                <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${m.grad} opacity-60 transition group-hover:opacity-100`} />
                {isRunning && <motion.div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent" animate={{ x: ["-100%", "100%"] }} transition={{ repeat: Infinity, duration: 1.1 }} />}
                <div className="relative flex items-start gap-3">
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/10 bg-black/20 text-white">
                    {isRunning ? <Loader2 size={22} className="animate-spin" /> : <Icon size={22} />}
                  </div>
                  <div>
                    <div className="font-display text-base font-semibold text-white">{s.name}</div>
                    <div className="mt-0.5 text-[13px] leading-snug text-slate-300/80">{s.description}</div>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        <Card className="flex min-h-[520px] flex-col overflow-hidden p-0">
          <div className="flex items-center gap-2 border-b border-white/[0.07] bg-black/30 px-4 py-3">
            <span className="h-3 w-3 rounded-full bg-red-500/80" /><span className="h-3 w-3 rounded-full bg-amber-500/80" /><span className="h-3 w-3 rounded-full bg-emerald-500/80" />
            <span className="ml-3 flex items-center gap-1.5 font-mono text-xs text-slate-400"><Terminal size={13} /> fraudguard-simulator</span>
            <button onClick={() => setLog([])} className="ml-auto rounded p-1 text-slate-500 hover:text-white" aria-label="Clear log"><Trash2 size={14} /></button>
          </div>
          <div ref={logRef} className="max-h-[600px] flex-1 space-y-2 overflow-y-auto bg-black/20 p-4 font-mono text-[12.5px]">
            {log.length === 0 && <div className="text-slate-500">$ waiting for an attack scenario…<span className="ml-1 inline-block h-4 w-2 animate-pulse bg-slate-400 align-middle" /></div>}
            <AnimatePresence initial={false}>
              {log.map((e) => (
                <motion.div key={e.key} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
                  {e.kind === "start" && <div className="pt-2 text-indigo-300">{e.text}<div className="text-slate-500">  {e.sub}</div></div>}
                  {e.kind === "info" && <div className="text-slate-400">  · {e.text}</div>}
                  {e.kind === "done" && <div className="text-emerald-300">{e.text}</div>}
                  {e.kind === "error" && <div className="text-red-300">✖ {e.text}</div>}
                  {e.kind === "txn" && (
                    <div className="rounded-lg border-l-2 bg-white/[0.02] px-3 py-2" style={{ borderColor: decisionMeta(e.decision).color }}>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-slate-500">#{e.transaction_id}</span>
                        <span className="text-slate-200">{e.label}</span>
                        <span className="ml-auto text-white">{money(e.amount)}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-slate-400">
                        <span>{flag(e.country)} {e.city}</span><span>· {e.merchant}</span>
                        <span className="ml-auto">risk <b style={{ color: decisionMeta(e.decision).color }}>{e.risk_score}</b></span>
                        <DecisionBadge decision={e.decision} className="!py-0 !text-[10px]" />
                      </div>
                      {e.rules_fired.length > 0 && <div className="mt-1 text-[11px] text-slate-500">rules: {e.rules_fired.map((h) => `${ruleLabel(h.rule_code)} +${h.weight}`).join(", ")}</div>}
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </Card>
      </div>
      <p className="mt-4 text-xs text-slate-500">
        Tip: sign in as <span className="font-mono text-slate-300">alex</span> in another browser window to see the customer-side toasts. Scenarios run through the real engine, so running several back-to-back compounds signals (velocity, travel) just like a real attack. Before each run the target's card is unfrozen and topped up if needed so the demo can proceed.
      </p>
    </div>
  );
}
