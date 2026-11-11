import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CreditCard, Globe, Lock, MousePointerClick, ShoppingCart, Snowflake, Sun } from "lucide-react";
import api, { errMsg } from "../../api/client";
import CreditCard3D from "../../components/CreditCard3D";
import { Card, ErrorBanner, PageHeader, Skeleton, Toggle } from "../../components/ui";
import { useAlerts } from "../../context/AlertContext";
import { money } from "../../lib/format";

function CardControls({ card, onChange }) {
  const [limit, setLimit] = useState(card.daily_limit);
  const [saving, setSaving] = useState("");
  const timer = useRef(null);
  const frozen = card.status === "frozen";
  const { pushToast } = useAlerts();

  useEffect(() => setLimit(card.daily_limit), [card.daily_limit]);

  const patch = async (body, key) => {
    setSaving(key);
    try {
      const { data } = await api.patch(`/cards/${card.id}`, body);
      onChange(data);
      if ("status" in body) pushToast({ message: data.status === "frozen" ? "Card frozen. New purchases will be declined." : "Card unfrozen. You're good to go.", duration: 3500 });
    } catch (e) {
      pushToast({ message: errMsg(e), duration: 4000 });
    } finally {
      setSaving("");
    }
  };

  const onLimit = (v) => {
    setLimit(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => patch({ daily_limit: v }, "limit"), 450);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
      <div>
        <CreditCard3D card={card} frozen={frozen} theme={card.network === "mastercard" ? "cyan" : "violet"} />
        <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500"><MousePointerClick size={13} /> Tap the card to flip it</div>
      </div>

      <div className="space-y-4">
        <motion.div layout className={`relative overflow-hidden rounded-2xl border p-5 transition-colors duration-500 ${frozen ? "border-sky-300/30 bg-sky-400/10" : "border-white/[0.07] bg-white/[0.03]"}`}>
          <AnimatePresence>
            {frozen && [...Array(14)].map((_, i) => (
              <motion.span key={i} className="pointer-events-none absolute text-sky-200/40"
                style={{ left: `${(i * 37) % 100}%`, top: -20 }}
                initial={{ y: -20, opacity: 0 }} animate={{ y: 160, opacity: [0, 1, 0], rotate: 180 }} exit={{ opacity: 0 }}
                transition={{ duration: 3 + (i % 4), repeat: Infinity, delay: i * 0.3, ease: "linear" }}>
                <Snowflake size={10 + (i % 3) * 4} />
              </motion.span>
            ))}
          </AnimatePresence>
          <div className="relative flex items-center gap-4">
            <motion.div animate={{ rotate: frozen ? 180 : 0 }} transition={{ type: "spring", stiffness: 120 }}
              className={`grid h-12 w-12 place-items-center rounded-xl ${frozen ? "bg-sky-400/20 text-sky-200" : "bg-amber-400/15 text-amber-200"}`}>
              {frozen ? <Snowflake size={22} /> : <Sun size={22} />}
            </motion.div>
            <div className="flex-1">
              <div className="font-display text-lg font-semibold text-white">{frozen ? "Card is frozen" : "Card is active"}</div>
              <div className="text-sm text-slate-400">{frozen ? "All new purchases are declined until you unfreeze." : "Freeze instantly if your card is lost or you spot something odd."}</div>
            </div>
            <button onClick={() => patch({ status: frozen ? "active" : "frozen" }, "status")} disabled={saving === "status"}
              className={frozen ? "btn-success" : "btn bg-sky-500/90 text-white hover:bg-sky-500"}>
              {frozen ? <><Sun size={16} /> Unfreeze</> : <><Snowflake size={16} /> Freeze</>}
            </button>
          </div>
        </motion.div>

        <Card className="p-5">
          <div className="flex items-end justify-between">
            <div>
              <div className="text-sm font-semibold text-white">Daily spending limit</div>
              <div className="text-xs text-slate-500">Purchases above this amount per day are declined.</div>
            </div>
            <div className="text-right">
              <div className="font-display text-2xl font-bold text-white">{money(limit, { maximumFractionDigits: 0 })}</div>
              <div className="h-4 text-[11px] text-indigo-300">{saving === "limit" ? "Saving…" : ""}</div>
            </div>
          </div>
          <input type="range" min={100} max={20000} step={100} value={limit} onChange={(e) => onLimit(Number(e.target.value))}
            className="mt-4 w-full" aria-label="Daily spending limit" />
          <div className="mt-1 flex justify-between text-[11px] text-slate-500"><span>$100</span><span>$20,000</span></div>
        </Card>

        <Card className="divide-y divide-white/[0.06] p-0">
          {[
            { key: "intl_enabled", icon: Globe, title: "International payments", text: "Allow purchases outside your home country." },
            { key: "online_enabled", icon: ShoppingCart, title: "Online payments", text: "Allow e-commerce and in-app purchases." },
          ].map((row) => (
            <div key={row.key} className="flex items-center gap-4 p-5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/[0.05] text-slate-300"><row.icon size={18} /></div>
              <div className="flex-1">
                <div className="text-sm font-semibold text-white">{row.title}</div>
                <div className="text-xs text-slate-500">{row.text}</div>
              </div>
              <Toggle checked={card[row.key]} onChange={(v) => patch({ [row.key]: v }, row.key)} disabled={saving === row.key} label={row.title} />
            </div>
          ))}
          <div className="flex items-center gap-4 p-5">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/[0.05] text-slate-300"><Lock size={18} /></div>
            <div className="flex-1">
              <div className="text-sm font-semibold text-white">Card details</div>
              <div className="text-xs text-slate-500">{card.masked_number} · {card.network === "mastercard" ? "Circle network" : "Nova network"} · exp {card.expiry}</div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function Cards() {
  const [cards, setCards] = useState(null);
  const [error, setError] = useState("");
  const load = () => api.get("/cards").then((r) => setCards(r.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, []);

  return (
    <div>
      <PageHeader icon={CreditCard} title="Cards" subtitle="Freeze, set limits and control where your card works." />
      <ErrorBanner message={error} onRetry={load} />
      {!cards ? (
        <div className="grid gap-5 lg:grid-cols-[420px_1fr]"><Skeleton className="aspect-[1.586]" /><Skeleton className="h-80" /></div>
      ) : (
        <div className="space-y-10">
          {cards.map((c) => (
            <CardControls key={c.id} card={c} onChange={(u) => setCards((cs) => cs.map((x) => (x.id === u.id ? u : x)))} />
          ))}
        </div>
      )}
    </div>
  );
}
