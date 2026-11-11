import { useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { Snowflake, Wifi } from "lucide-react";
import NetworkLogo from "./NetworkLogo";

const THEMES = {
  violet: "from-indigo-600 via-violet-600 to-fuchsia-500",
  cyan: "from-cyan-500 via-sky-600 to-indigo-700",
  midnight: "from-slate-800 via-indigo-900 to-slate-900",
};

/**
 * Credit card with mouse-tilt and click-to-flip. Front: masked number, holder, expiry and a
 * generic network mark. Back: masked CVV.
 */
export default function CreditCard3D({ card, theme = "violet", flippable = true, frozen = false, className = "", float = false }) {
  const [flipped, setFlipped] = useState(false);
  const ref = useRef(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [10, -10]), { stiffness: 200, damping: 18 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-14, 14]), { stiffness: 200, damping: 18 });
  const shineX = useTransform(mx, [-0.5, 0.5], ["0%", "100%"]);

  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const reset = () => { mx.set(0); my.set(0); };

  const c = card || { masked_number: "**** **** **** 4821", holder_name: "ALEX CARTER", expiry: "09/29", network: "visa" };
  const last4 = (c.masked_number || "").slice(-4);

  return (
    <div className={`perspective ${float ? "animate-float" : ""} ${className}`}>
      <motion.div
        ref={ref}
        onMouseMove={onMove}
        onMouseLeave={reset}
        onClick={() => flippable && setFlipped((f) => !f)}
        style={{ rotateX: rx, rotateY: ry }}
        className={`preserve-3d relative aspect-[1.586] w-full select-none ${flippable ? "cursor-pointer" : ""}`}
      >
        <motion.div className="preserve-3d absolute inset-0" animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: "spring", stiffness: 120, damping: 18 }}>
          {/* FRONT */}
          <div className={`backface-hidden absolute inset-0 overflow-hidden rounded-[22px] bg-gradient-to-br ${THEMES[theme]} p-5 shadow-[0_30px_60px_-20px_rgba(79,70,229,.6)] ring-1 ring-white/20 sm:p-6`}>
            <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/15 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-cyan-300/20 blur-3xl" />
            <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[.12]" viewBox="0 0 400 250" preserveAspectRatio="none">
              {[...Array(8)].map((_, i) => (
                <path key={i} d={`M -20 ${60 + i * 22} Q 120 ${10 + i * 30} 220 ${90 + i * 14} T 420 ${40 + i * 26}`} stroke="white" fill="none" strokeWidth="1" />
              ))}
            </svg>
            <motion.div
              className="pointer-events-none absolute inset-0 opacity-30 mix-blend-overlay"
              style={{ background: "linear-gradient(115deg, transparent 30%, rgba(255,255,255,.7) 48%, transparent 60%)", backgroundSize: "250% 100%", backgroundPositionX: shineX }}
            />
            <div className="relative flex h-full flex-col justify-between text-white">
              <div className="flex items-start justify-between">
                <div className="font-display text-lg font-bold tracking-tight">NovaBank</div>
                <Wifi className="rotate-90 opacity-80" size={22} />
              </div>
              <div className="h-9 w-12 rounded-md bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600 shadow-inner ring-1 ring-black/10">
                <div className="mx-auto mt-[9px] h-[18px] w-8 rounded-sm border border-amber-800/30" />
              </div>
              <div className="font-mono text-[clamp(14px,2.2vw,21px)] tracking-[0.18em] drop-shadow">•••• •••• •••• {last4}</div>
              <div className="flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[9px] uppercase tracking-widest text-white/60">Card holder</div>
                  <div className="truncate text-sm font-semibold tracking-wide">{c.holder_name}</div>
                </div>
                <div>
                  <div className="text-[9px] uppercase tracking-widest text-white/60">Expires</div>
                  <div className="font-mono text-sm font-semibold">{c.expiry}</div>
                </div>
                <NetworkLogo network={c.network} className="h-8 w-14 shrink-0" />
              </div>
            </div>
            {frozen && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 grid place-items-center bg-sky-200/25 backdrop-blur-[3px]">
                <motion.div initial={{ scale: 0.4, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200, damping: 12 }}
                  className="flex flex-col items-center text-white drop-shadow-lg">
                  <Snowflake size={46} />
                  <span className="mt-1 text-sm font-bold uppercase tracking-[0.3em]">Frozen</span>
                </motion.div>
              </motion.div>
            )}
          </div>
          {/* BACK */}
          <div className={`backface-hidden absolute inset-0 overflow-hidden rounded-[22px] bg-gradient-to-br ${THEMES[theme]} shadow-2xl ring-1 ring-white/20`} style={{ transform: "rotateY(180deg)" }}>
            <div className="mt-7 h-11 w-full bg-black/80" />
            <div className="flex items-center gap-3 px-6 pt-5">
              <div className="h-9 flex-1 rounded bg-[repeating-linear-gradient(45deg,#e2e8f0_0,#e2e8f0_6px,#cbd5e1_6px,#cbd5e1_12px)]" />
              <div className="rounded bg-white px-3 py-1.5 font-mono text-sm font-bold text-slate-800">•••</div>
            </div>
            <p className="px-6 pt-4 text-[9px] leading-relaxed text-white/70">
              NovaBank is a fictional demo bank. The CVV is never displayed. Tap the card to flip it back.
            </p>
            <div className="absolute bottom-5 right-6"><NetworkLogo network={c.network} className="h-7 w-12" /></div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
