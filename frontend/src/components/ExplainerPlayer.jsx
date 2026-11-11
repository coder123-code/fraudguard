import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { BellRing, CheckCircle2, CreditCard, KeyRound, Pause, Play, RotateCcw, ShieldX } from "lucide-react";
import RiskGauge from "./RiskGauge";

const SCENE_MS = 4200;
const RULES = ["Amount spike", "Velocity", "Impossible travel", "Card testing", "New device", "Odd hours", "High-risk merchant", "New payee", "Country mismatch", "Blacklist"];
const FIRED = new Set(["Impossible travel", "New device", "Country mismatch"]);

const SCENES = [
  { title: "A card is used in Lagos", caption: "10 minutes after a coffee in San Francisco." },
  { title: "10 rules check it instantly", caption: "Each rule looks for one fraud signal." },
  { title: "Signals add up to a risk score", caption: "Impossible travel +40 · New device +15 · Country +20" },
  { title: "FraudGuard decides", caption: "Below 30 allow · 30–60 one-time passcode · above 60 block" },
  { title: "You're alerted in real time", caption: "Confirm it was you, or freeze your card in one tap." },
];

function Scene({ i }) {
  if (i === 0) {
    return (
      <div className="relative flex h-full items-center justify-center gap-6 sm:gap-16">
        <motion.div initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="text-center">
          <div className="text-3xl">🇺🇸</div><div className="mt-1 text-xs text-slate-400">San Francisco · 2:04 PM</div><div className="text-sm font-semibold text-white">$6.75 coffee</div>
        </motion.div>
        <svg width="160" height="60" className="hidden sm:block">
          <motion.path d="M5 50 Q 80 -20 155 50" stroke="#818cf8" strokeWidth="2" fill="none" strokeDasharray="6 6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, delay: 0.4 }} />
        </svg>
        <motion.div initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 1.2 }} className="text-center">
          <div className="text-3xl">🇳🇬</div><div className="mt-1 text-xs text-slate-400">Lagos · 2:14 PM</div><div className="text-sm font-semibold text-red-300">$420.00 electronics</div>
        </motion.div>
        <motion.div className="absolute bottom-6" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.8 }}>
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300"><CreditCard size={14} /> •••• 4821</div>
        </motion.div>
      </div>
    );
  }
  if (i === 1) {
    return (
      <div className="flex h-full flex-wrap content-center justify-center gap-2 px-6">
        {RULES.map((r, k) => (
          <motion.span key={r} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1, backgroundColor: FIRED.has(r) ? "rgba(239,68,68,.18)" : "rgba(16,185,129,.08)", borderColor: FIRED.has(r) ? "rgba(248,113,113,.5)" : "rgba(52,211,153,.2)" }}
            transition={{ delay: 0.15 * k, backgroundColor: { delay: 1.8 + 0.1 * k } }}
            className="rounded-full border px-3 py-1.5 text-xs font-medium text-slate-200">{r}</motion.span>
        ))}
      </div>
    );
  }
  if (i === 2) return <div className="flex h-full items-center justify-center pt-4"><RiskGauge score={75} size={230} /></div>;
  if (i === 3) {
    const items = [
      { icon: CheckCircle2, label: "Allow", c: "#10b981", range: "< 30" },
      { icon: KeyRound, label: "OTP", c: "#f59e0b", range: "30–60" },
      { icon: ShieldX, label: "Block", c: "#ef4444", range: "> 60", active: true },
    ];
    return (
      <div className="flex h-full items-center justify-center gap-3 sm:gap-6">
        {items.map((it, k) => (
          <motion.div key={it.label} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: it.active ? 1 : 0.45, scale: it.active ? 1.12 : 1 }} transition={{ delay: 0.2 * k + (it.active ? 0.8 : 0) }}
            className="flex w-24 flex-col items-center rounded-2xl border p-4 sm:w-28" style={{ borderColor: `${it.c}55`, background: `${it.c}14`, boxShadow: it.active ? `0 0 40px -8px ${it.c}` : "none" }}>
            <it.icon size={28} style={{ color: it.c }} />
            <div className="mt-2 text-sm font-semibold text-white">{it.label}</div>
            <div className="text-[11px] text-slate-400">{it.range}</div>
          </motion.div>
        ))}
      </div>
    );
  }
  return (
    <div className="flex h-full items-center justify-center">
      <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="w-[260px] rounded-[28px] border border-white/15 bg-ink-950 p-3 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-white/15" />
        <motion.div initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.6, type: "spring" }} className="rounded-2xl border border-red-400/30 bg-red-950/70 p-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white"><BellRing size={15} className="text-red-300" /> Suspicious activity</div>
          <div className="mt-1 text-xs text-slate-300">$420.00 at Ikeja Electronics · Lagos</div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-emerald-500/80 py-1.5 text-center text-[11px] font-semibold text-white">It was me</div>
            <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 1.2, delay: 1.4 }} className="rounded-lg bg-red-500 py-1.5 text-center text-[11px] font-semibold text-white">Freeze card</motion.div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

/** A scripted, animated "explainer video" built from live components (no external media needed). */
export default function ExplainerPlayer() {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.5 });
  const [playing, setPlaying] = useState(false);
  const [scene, setScene] = useState(0);
  const [progress, setProgress] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    if (inView && !started.current) { started.current = true; setPlaying(true); }
    if (!inView) setPlaying(false);
  }, [inView]);

  useEffect(() => {
    if (!playing) return;
    const t0 = Date.now() - progress * SCENE_MS;
    const id = setInterval(() => {
      const p = (Date.now() - t0) / SCENE_MS;
      if (p >= 1) {
        setScene((s) => (s + 1) % SCENES.length);
        setProgress(0);
      } else setProgress(p);
    }, 50);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, scene]);

  const go = (i) => { setScene(i); setProgress(0); };
  const overall = (scene + progress) / SCENES.length;

  return (
    <div ref={ref} className="glass-strong relative overflow-hidden rounded-3xl shadow-2xl">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[radial-gradient(ellipse_at_center,#141a3a_0%,#05060f_75%)] sm:aspect-video">
        <div className="absolute inset-0 opacity-[0.06] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:40px_40px]" />
        <div className="absolute left-5 top-4 z-10 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-indigo-300/80">
          <span className="h-1.5 w-1.5 rounded-full bg-red-500" /> Explainer · {scene + 1}/{SCENES.length}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={scene} className="absolute inset-0 pb-16 pt-10" initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.4 }}>
            <Scene i={scene} />
          </motion.div>
        </AnimatePresence>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-5 pb-4 pt-10 sm:px-8">
          <AnimatePresence mode="wait">
            <motion.div key={scene} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="font-display text-lg font-semibold text-white sm:text-xl">{SCENES[scene].title}</div>
              <div className="text-xs text-slate-300 sm:text-sm">{SCENES[scene].caption}</div>
            </motion.div>
          </AnimatePresence>
        </div>
        {!playing && (
          <button onClick={() => setPlaying(true)} aria-label="Play explainer" className="absolute inset-0 z-20 grid place-items-center bg-black/30 backdrop-blur-[1px]">
            <motion.span whileHover={{ scale: 1.08 }} className="grid h-20 w-20 place-items-center rounded-full bg-white/90 text-ink-950 shadow-2xl"><Play size={30} className="ml-1" /></motion.span>
          </button>
        )}
      </div>
      <div className="flex items-center gap-3 border-t border-white/10 px-4 py-3">
        <button onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"} className="rounded-lg p-1.5 text-white hover:bg-white/10">
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button onClick={() => { go(0); setPlaying(true); }} aria-label="Restart" className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"><RotateCcw size={16} /></button>
        <div className="relative h-1.5 flex-1 cursor-pointer overflow-hidden rounded-full bg-white/10" onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          go(Math.min(SCENES.length - 1, Math.floor(((e.clientX - r.left) / r.width) * SCENES.length)));
        }}>
          <div className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-violet-400 to-cyan-400" style={{ width: `${overall * 100}%` }} />
          {SCENES.map((_, k) => k > 0 && <span key={k} className="absolute top-0 h-full w-0.5 bg-ink-950" style={{ left: `${(k / SCENES.length) * 100}%` }} />)}
        </div>
        <span className="font-mono text-xs tabular-nums text-slate-400">0:{String(Math.floor(overall * SCENES.length * (SCENE_MS / 1000))).padStart(2, "0")} / 0:{(SCENES.length * SCENE_MS) / 1000}</span>
      </div>
    </div>
  );
}
