import { motion } from "framer-motion";
import { CountUp } from "./ui";

const ACCENTS = {
  indigo: "from-indigo-500/25 to-violet-500/5 text-indigo-200",
  cyan: "from-cyan-500/25 to-sky-500/5 text-cyan-200",
  green: "from-emerald-500/25 to-teal-500/5 text-emerald-200",
  red: "from-red-500/25 to-rose-500/5 text-red-200",
  amber: "from-amber-500/25 to-orange-500/5 text-amber-200",
};

export default function StatTile({ label, value, format, icon: Icon, accent = "indigo", hint, delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -3 }}
      className="glass relative overflow-hidden p-5"
    >
      <div className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${ACCENTS[accent]} blur-2xl`} />
      <div className="relative flex items-start justify-between">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</div>
          <div className="mt-2 font-display text-[28px] font-bold leading-none text-white">
            <CountUp value={value} format={format} />
          </div>
          {hint && <div className="mt-2 text-xs text-slate-500">{hint}</div>}
        </div>
        {Icon && (
          <div className={`grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-gradient-to-br ${ACCENTS[accent]}`}>
            <Icon size={18} />
          </div>
        )}
      </div>
    </motion.div>
  );
}
