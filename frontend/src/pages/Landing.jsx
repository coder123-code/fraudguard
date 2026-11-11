import { useEffect, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import Lottie from "lottie-react";
import {
  ArrowRight, Bell, Bot, CreditCard, Fingerprint, Gauge, Globe2, Lock, MapPinned, Plane, ScanLine, ShieldCheck, Snowflake, Sparkles, Zap,
} from "lucide-react";
import { Link } from "react-router-dom";
import CreditCard3D from "../components/CreditCard3D";
import ExplainerPlayer from "../components/ExplainerPlayer";
import shieldLottie from "../components/shieldLottie";
import { CountUp, Logo } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { homeFor } from "../lib/nav";

const HERO_VIDEO = import.meta.env.VITE_HERO_VIDEO_URL || "https://assets.mixkit.co/videos/1610/1610-720.mp4";

const STEPS = [
  { icon: CreditCard, title: "Transaction", text: "You tap, pay online or send money." },
  { icon: ScanLine, title: "Rule engine", text: "10 rules inspect amount, place, device, timing and more." },
  { icon: Gauge, title: "Risk score", text: "Fired rules add their weights into a 0–100 score." },
  { icon: ShieldCheck, title: "Decision", text: "Allow, ask for a one-time code, or block — in milliseconds." },
  { icon: Bell, title: "Alert", text: "You and our analysts are notified the instant something's off." },
];

const FEATURES = [
  { icon: MapPinned, title: "Impossible-travel detection", text: "Two purchases 1,000 km apart in 10 minutes? We catch it with real distance math." },
  { icon: Fingerprint, title: "Device intelligence", text: "New phones and unfamiliar IPs raise the bar until you confirm they're yours." },
  { icon: Snowflake, title: "One-tap card freeze", text: "Freeze and unfreeze instantly — from the app, an alert, or by asking Nova." },
  { icon: Plane, title: "Travel notices", text: "Tell us where you're going and your card just works abroad." },
  { icon: Bot, title: "Nova, your AI assistant", text: "Ask why a payment was blocked or how much you spent on food — in plain English." },
  { icon: Globe2, title: "24/7 analyst console", text: "A live global view of every transaction, with case management and tunable rules." },
];

function LiveStats() {
  const [screened, setScreened] = useState(1284630);
  useEffect(() => {
    const id = setInterval(() => setScreened((n) => n + Math.floor(Math.random() * 9) + 3), 1600);
    return () => clearInterval(id);
  }, []);
  const stats = [
    { label: "Transactions screened", value: screened, fmt: (v) => Math.round(v).toLocaleString() },
    { label: "Average decision time", value: 38, fmt: (v) => `${Math.round(v)} ms` },
    { label: "Fraud stopped this year", value: 4.7, fmt: (v) => `$${v.toFixed(1)}M` },
    { label: "Customers protected", value: 182000, fmt: (v) => `${Math.round(v / 1000)}K+` },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {stats.map((s, i) => (
        <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
          className="glass p-5 text-center sm:p-6">
          <div className="font-display text-2xl font-bold text-white sm:text-4xl"><CountUp value={s.value} format={s.fmt} duration={2} /></div>
          <div className="mt-1 text-xs text-slate-400 sm:text-sm">{s.label}</div>
        </motion.div>
      ))}
    </div>
  );
}

export default function Landing() {
  const { session } = useAuth();
  const [videoOk, setVideoOk] = useState(true);
  const { scrollY } = useScroll();
  const heroY = useTransform(scrollY, [0, 600], [0, 120]);
  const heroOpacity = useTransform(scrollY, [0, 500], [1, 0.2]);
  const cta = session ? { to: homeFor(session.role), label: "Open my dashboard" } : { to: "/login", label: "Sign in" };

  return (
    <div className="relative overflow-x-hidden">
      {/* Nav */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.05] bg-ink-950/60 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm text-slate-300 md:flex">
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#explainer" className="hover:text-white">Watch</a>
          </nav>
          <Link to={cta.to} className="btn-primary !py-2">{cta.label} <ArrowRight size={16} /></Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative flex min-h-screen items-center overflow-hidden pt-16">
        <div className="absolute inset-0 animate-gradient bg-[linear-gradient(125deg,#0b0b2b,#1e1b4b,#04050d,#0c2a3a,#1e1b4b)] bg-[length:400%_400%]" />
        {videoOk && (
          <video className="absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-screen" src={HERO_VIDEO} autoPlay muted loop playsInline onError={() => setVideoOk(false)} />
        )}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(99,102,241,.35),transparent_45%),radial-gradient(circle_at_85%_60%,rgba(34,211,238,.22),transparent_40%)]" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-ink-950" />
        <div className="absolute inset-0 opacity-[0.05] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />

        <motion.div style={{ y: heroY, opacity: heroOpacity }} className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-200">
              <Sparkles size={13} /> Real-time fraud protection on every payment
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.7 }}
              className="font-display text-[42px] font-bold leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl">
              Your money,<br /><span className="gradient-text">guarded in milliseconds.</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="mt-6 max-w-xl text-lg text-slate-300">
              NovaBank screens every card swipe and transfer with FraudGuard — a real-time rule engine that spots stolen cards, account takeovers and scams before the money moves.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="mt-9 flex flex-wrap gap-3">
              <Link to={cta.to} className="btn-primary !px-6 !py-3.5 text-base">{cta.label} <ArrowRight size={18} /></Link>
              <a href="#how" className="btn-ghost !px-6 !py-3.5 text-base">See how it works</a>
            </motion.div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-400">
              <span className="flex items-center gap-2"><Lock size={15} className="text-emerald-400" /> Card numbers always masked</span>
              <span className="flex items-center gap-2"><Zap size={15} className="text-amber-400" /> 10 live fraud rules</span>
            </motion.div>
          </div>

          <div className="relative mx-auto w-full max-w-[460px]">
            <div className="absolute -inset-10 rounded-full bg-gradient-to-tr from-indigo-600/30 via-violet-500/20 to-cyan-400/20 blur-3xl" />
            <motion.div initial={{ opacity: 0, rotateY: -40, y: 40 }} animate={{ opacity: 1, rotateY: 0, y: 0 }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }} className="relative">
              <CreditCard3D float theme="violet" />
            </motion.div>
            <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1 }}
              className="glass-strong absolute -bottom-20 -left-4 flex items-center gap-3 px-4 py-3 shadow-2xl sm:-left-10">
              <div className="h-12 w-12"><Lottie animationData={shieldLottie} loop /></div>
              <div><div className="text-xs text-slate-400">Payment screened</div><div className="text-sm font-semibold text-white">Risk 8 · Approved</div></div>
            </motion.div>
            <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.3 }}
              className="absolute -right-2 -top-10 flex items-center gap-2.5 rounded-2xl border border-red-400/30 bg-red-950/80 px-4 py-3 shadow-glow-red backdrop-blur-xl sm:-right-8">
              <Bell size={18} className="text-red-300" />
              <div><div className="text-xs text-red-200/80">Blocked in 38 ms</div><div className="text-sm font-semibold text-white">$3,900 · Bucharest</div></div>
            </motion.div>
          </div>
        </motion.div>
      </section>

      {/* How it works */}
      <section id="how" className="relative mx-auto max-w-7xl scroll-mt-20 px-4 py-24 sm:px-6">
        <div className="mx-auto mb-16 max-w-2xl text-center">
          <div className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">How we protect you</div>
          <h2 className="font-display text-3xl font-bold text-white sm:text-5xl">From tap to decision in the blink of an eye</h2>
        </div>
        <div className="relative">
          <div className="absolute left-0 right-0 top-10 hidden h-px bg-gradient-to-r from-transparent via-indigo-400/40 to-transparent lg:block" />
          <motion.div className="absolute top-[34px] hidden h-3 w-3 rounded-full bg-cyan-300 shadow-glow-cyan lg:block"
            animate={{ left: ["8%", "92%"] }} transition={{ repeat: Infinity, duration: 4, ease: "easeInOut", repeatDelay: 0.6 }} />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s, i) => (
              <motion.div key={s.title} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.4 }} transition={{ delay: i * 0.12, duration: 0.6 }}
                className="relative text-center">
                <motion.div whileHover={{ scale: 1.08, rotate: 3 }}
                  className="relative mx-auto grid h-20 w-20 place-items-center rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-500/25 via-violet-500/15 to-cyan-500/10 text-white shadow-glow">
                  <s.icon size={30} />
                  <span className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-ink-950 text-xs font-bold text-cyan-300 ring-1 ring-cyan-400/40">{i + 1}</span>
                </motion.div>
                <h3 className="mt-5 font-display text-lg font-semibold text-white">{s.title}</h3>
                <p className="mx-auto mt-1.5 max-w-[220px] text-sm text-slate-400">{s.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Live stats */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6"><LiveStats /></section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-24 sm:px-6">
        <div className="mb-12 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <div className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-violet-300">Features</div>
            <h2 className="font-display text-3xl font-bold text-white sm:text-5xl">Security that feels effortless</h2>
          </div>
          <div className="h-28 w-28 shrink-0"><Lottie animationData={shieldLottie} loop /></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div key={f.title} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ delay: (i % 3) * 0.1 }}
              whileHover={{ y: -6 }} className="glass group relative overflow-hidden p-6 transition-colors hover:border-white/15">
              <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-gradient-to-br from-indigo-500/0 to-cyan-500/0 blur-2xl transition duration-500 group-hover:from-indigo-500/25 group-hover:to-cyan-500/15" />
              <div className="relative grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.05] text-indigo-200 transition group-hover:scale-110 group-hover:text-cyan-200"><f.icon size={22} /></div>
              <h3 className="relative mt-5 font-display text-lg font-semibold text-white">{f.title}</h3>
              <p className="relative mt-1.5 text-sm leading-relaxed text-slate-400">{f.text}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Explainer */}
      <section id="explainer" className="mx-auto max-w-5xl scroll-mt-20 px-4 pb-24 sm:px-6">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <div className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">Watch</div>
          <h2 className="font-display text-3xl font-bold text-white sm:text-5xl">See FraudGuard stop a stolen card</h2>
          <p className="mt-3 text-slate-400">A 20-second walkthrough of what happens behind every payment.</p>
        </div>
        <motion.div initial={{ opacity: 0, y: 30, scale: 0.97 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.7 }}>
          <ExplainerPlayer />
        </motion.div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 p-10 text-center sm:p-16">
          <div className="absolute inset-0 animate-gradient bg-[linear-gradient(120deg,#4f46e5,#7c3aed,#0891b2,#4f46e5)] bg-[length:300%_300%] opacity-90" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,.2),transparent_50%)]" />
          <div className="relative">
            <h2 className="font-display text-3xl font-bold text-white sm:text-5xl">Try the live demo</h2>
            <p className="mx-auto mt-3 max-w-xl text-indigo-100">Sign in as a customer to make payments, or as an analyst to launch simulated attacks and watch alerts light up in real time.</p>
            <Link to={cta.to} className="btn mt-8 bg-white !px-7 !py-3.5 text-base text-indigo-700 shadow-2xl hover:bg-indigo-50">{cta.label} <ArrowRight size={18} /></Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-10 text-sm text-slate-500 sm:flex-row sm:px-6">
          <Logo size={28} />
          <p className="text-center">NovaBank is a fictional bank built for demonstration. No real accounts, cards or money.</p>
          <p>© {new Date().getFullYear()} NovaBank FraudGuard</p>
        </div>
      </footer>
    </div>
  );
}
