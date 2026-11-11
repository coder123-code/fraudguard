import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, LockKeyhole, ShieldCheck, User, UserCog } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { errMsg } from "../api/client";
import CreditCard3D from "../components/CreditCard3D";
import { Logo } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { homeFor } from "../lib/nav";

const DEMO = [
  { u: "alex", p: "alex123", label: "Customer", sub: "Alex Carter", icon: User },
  { u: "admin", p: "admin123", label: "Fraud analyst", sub: "Admin console", icon: UserCog },
];

export default function Login() {
  const { login, session } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (session) return <Navigate to={homeFor(session.role)} replace />;

  const submit = async (e, creds) => {
    e?.preventDefault();
    const u = creds?.u ?? username, p = creds?.p ?? password;
    if (creds) { setUsername(u); setPassword(p); }
    setBusy(true);
    setError("");
    try {
      const s = await login(u, p);
      navigate(homeFor(s.role), { replace: true });
    } catch (err) {
      setError(errMsg(err, "Sign in failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Illustration */}
      <div className="relative hidden overflow-hidden border-r border-white/[0.06] lg:block">
        <div className="absolute inset-0 animate-gradient bg-[linear-gradient(120deg,#1e1b4b,#0b1029,#083344,#1e1b4b)] bg-[length:300%_300%]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(139,92,246,.35),transparent_45%),radial-gradient(circle_at_75%_70%,rgba(34,211,238,.25),transparent_45%)]" />
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.5)_1px,transparent_1px)] [background-size:48px_48px]" />
        <div className="relative flex h-full flex-col p-12">
          <Link to="/"><Logo /></Link>
          <div className="flex flex-1 items-center justify-center">
            <div className="relative w-[420px]">
              {[0, 1, 2].map((i) => (
                <motion.div key={i} className="absolute left-1/2 top-1/2 rounded-full border border-indigo-300/20"
                  style={{ width: 380 + i * 120, height: 380 + i * 120, marginLeft: -(190 + i * 60), marginTop: -(190 + i * 60) }}
                  animate={{ rotate: i % 2 ? -360 : 360 }} transition={{ repeat: Infinity, duration: 40 + i * 15, ease: "linear" }}>
                  <span className="absolute -top-2 left-1/2 grid h-4 w-4 place-items-center rounded-full bg-cyan-300 shadow-glow-cyan" />
                </motion.div>
              ))}
              <motion.div initial={{ opacity: 0, y: 40, rotate: -8 }} animate={{ opacity: 1, y: 0, rotate: -6 }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}>
                <CreditCard3D float />
              </motion.div>
              <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 }}
                className="glass-strong absolute -bottom-10 -right-10 flex items-center gap-3 px-4 py-3 shadow-2xl">
                <div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/20 text-emerald-300"><ShieldCheck size={18} /></div>
                <div>
                  <div className="text-xs text-slate-400">Risk score</div>
                  <div className="font-display text-sm font-bold text-white">12 · Approved</div>
                </div>
              </motion.div>
            </div>
          </div>
          <div className="max-w-md">
            <h2 className="font-display text-3xl font-bold leading-tight text-white">Banking that watches your back, <span className="gradient-text">in real time.</span></h2>
            <p className="mt-3 text-slate-400">Every transaction is scored by 10 fraud rules in milliseconds before it goes through.</p>
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="relative flex items-center justify-center px-5 py-10 sm:px-10">
        <Link to="/" className="absolute left-5 top-5 flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16} /> Home</Link>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="font-display text-3xl font-bold text-white">Welcome back</h1>
          <p className="mt-1.5 text-slate-400">Sign in to your NovaBank account.</p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <label className="label" htmlFor="username">Username</label>
              <div className="relative">
                <User size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input id="username" className="input pl-10" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="alex" required />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <div className="relative">
                <LockKeyhole size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input id="password" type={show ? "text" : "password"} className="input px-10" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
                <button type="button" onClick={() => setShow((s) => !s)} aria-label="Toggle password visibility" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            {error && <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-red-400/20 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-200">{error}</motion.div>}
            <button type="submit" disabled={busy} className="btn-primary w-full !py-3 text-[15px]">
              {busy ? <Loader2 size={18} className="animate-spin" /> : <>Sign in</>}
            </button>
          </form>

          <div className="mt-8 rounded-2xl border border-cyan-400/15 bg-cyan-500/[0.05] p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300"><KeyRound size={14} /> Demo credentials</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {DEMO.map((d) => (
                <button key={d.u} type="button" onClick={(e) => submit(e, d)} disabled={busy}
                  className="group flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-left transition hover:border-cyan-400/30 hover:bg-white/[0.06]">
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.06] text-slate-300 group-hover:text-cyan-200"><d.icon size={17} /></div>
                  <div>
                    <div className="text-sm font-semibold text-white">{d.label}</div>
                    <div className="font-mono text-[11px] text-slate-400">{d.u} / {d.p}</div>
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-2.5 text-[11px] text-slate-500">Click a card to sign in instantly. OTP code for verification: <span className="font-mono text-slate-300">123456</span></div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
