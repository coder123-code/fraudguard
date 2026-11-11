import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useInView } from "framer-motion";
import { Inbox, X } from "lucide-react";
import { ALERT_STATUS, SEVERITY, decisionMeta } from "../lib/format";

export function Logo({ size = 32, withText = true, className = "" }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div className="relative grid place-items-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 shadow-glow"
        style={{ width: size, height: size }}>
        <svg viewBox="0 0 32 32" width={size * 0.62} height={size * 0.62}>
          <path d="M9 23V9l14 14V9" stroke="white" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {withText && (
        <div className="leading-tight">
          <div className="font-display text-[17px] font-bold tracking-tight text-white">NovaBank</div>
          <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-indigo-300/80">FraudGuard</div>
        </div>
      )}
    </div>
  );
}

export function Card({ className = "", children, hover = false, ...rest }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      whileHover={hover ? { y: -3, transition: { duration: 0.2 } } : undefined}
      className={`glass ${hover ? "transition-colors hover:border-white/15" : ""} ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function PageHeader({ title, subtitle, icon: Icon, actions, badge }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-center gap-3.5">
        {Icon && (
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-white/10 bg-gradient-to-br from-indigo-500/20 to-cyan-500/10 text-indigo-200">
            <Icon size={20} />
          </div>
        )}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-[28px]">{title}</h1>
            {badge}
          </div>
          {subtitle && <p className="mt-0.5 text-sm text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function DecisionBadge({ decision, className = "" }) {
  const m = decisionMeta(decision);
  return (
    <span className={`chip ${m.cls} ${className}`}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color, boxShadow: `0 0 8px ${m.color}` }} />
      {m.label}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  return <span className={`chip capitalize ${SEVERITY[severity] || SEVERITY.medium}`}>{severity}</span>;
}

export function StatusBadge({ status }) {
  const s = ALERT_STATUS[status] || ALERT_STATUS.open;
  return <span className={`chip ${s.cls}`}>{s.label}</span>;
}

export function Skeleton({ className = "" }) {
  return (
    <div className={`relative overflow-hidden rounded-xl bg-white/[0.04] ${className}`}>
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-400">
        <Icon size={24} />
      </div>
      <div className="font-display text-lg font-semibold text-white">{title}</div>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-400">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      <span>{message}</span>
      {onRetry && <button className="btn-ghost !py-1.5 text-xs" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function Toggle({ checked, onChange, disabled, label, tone = "indigo" }) {
  const on = { indigo: "bg-gradient-to-r from-indigo-500 to-violet-500", red: "bg-red-500", green: "bg-emerald-500" }[tone];
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full border border-white/10 transition-colors duration-300 disabled:opacity-50 ${checked ? on : "bg-white/10"}`}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 600, damping: 32 }}
        className="absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow-md"
        style={{ left: checked ? 24 : 2 }}
      />
    </button>
  );
}

export function Modal({ open, onClose, children, width = "max-w-lg", closable = true }) {
  useEffect(() => {
    if (!open || !closable) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, closable]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[1000] flex items-end justify-center p-0 sm:items-center sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => closable && onClose?.()} />
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className={`glass-strong relative max-h-[92vh] w-full overflow-y-auto rounded-b-none shadow-2xl sm:rounded-2xl ${width}`}
          >
            {closable && (
              <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 z-10 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
                <X size={18} />
              </button>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Drawer({ open, onClose, children, width = "max-w-2xl" }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[1000]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
          <motion.aside
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 34 }}
            className={`absolute right-0 top-0 h-full w-full overflow-y-auto border-l border-white/10 bg-ink-900/95 backdrop-blur-2xl ${width}`}
          >
            <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 z-10 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
              <X size={18} />
            </button>
            {children}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function CountUp({ value, format = (v) => Math.round(v).toLocaleString(), duration = 1.4, className = "" }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const [display, setDisplay] = useState(format(0));
  const prev = useRef(0);
  useEffect(() => {
    if (!inView) return;
    const controls = animate(prev.current, Number(value) || 0, {
      duration, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setDisplay(format(v)),
    });
    prev.current = Number(value) || 0;
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, inView]);
  return <span ref={ref} className={`tabular-nums ${className}`}>{display}</span>;
}

export function Avatar({ name = "", color = "#6366f1", size = 36 }) {
  const initials = name.split(" ").map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
  return (
    <div className="grid shrink-0 place-items-center rounded-full font-semibold text-white ring-2 ring-white/10"
      style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, ${color}, ${color}99)` }}>
      {initials}
    </div>
  );
}

export function SectionTitle({ children, right }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h3 className="font-display text-base font-semibold text-white">{children}</h3>
      {right}
    </div>
  );
}

export const chartTooltipStyle = {
  contentStyle: { background: "rgba(10,14,32,.96)", border: "1px solid rgba(255,255,255,.1)", borderRadius: 12, color: "#e2e8f0", fontSize: 12, boxShadow: "0 20px 40px -12px rgba(0,0,0,.7)" },
  labelStyle: { color: "#94a3b8", marginBottom: 4 },
  itemStyle: { color: "#e2e8f0" },
  cursor: { fill: "rgba(255,255,255,.04)", stroke: "rgba(255,255,255,.12)" },
};
