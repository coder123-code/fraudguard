import { useEffect, useState } from "react";
import { animate, motion } from "framer-motion";
import { riskColor } from "../lib/format";

/** Semicircular 0-100 risk gauge with animated needle and zone bands. */
export default function RiskGauge({ score = 0, size = 240 }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const c = animate(0, score, { duration: 1.4, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setShown(v) });
    return () => c.stop();
  }, [score]);

  const r = 90, cx = 110, cy = 110;
  const arc = (from, to) => {
    const a0 = Math.PI * (1 - from / 100), a1 = Math.PI * (1 - to / 100);
    const x0 = cx + r * Math.cos(a0), y0 = cy - r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), y1 = cy - r * Math.sin(a1);
    return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  const angle = -90 + (shown / 100) * 180;
  const color = riskColor(shown);
  const label = shown > 60 ? "High risk" : shown >= 30 ? "Elevated" : "Low risk";

  return (
    <div className="relative mx-auto" style={{ width: size }}>
      <svg viewBox="-12 0 244 122" width="100%" height={size * 0.555}>
        <defs>
          <filter id="gaugeGlow"><feGaussianBlur stdDeviation="3" /></filter>
        </defs>
        <path d={arc(0, 100)} stroke="rgba(255,255,255,.06)" strokeWidth="16" fill="none" strokeLinecap="round" />
        <path d={arc(0, 29.5)} stroke="#10b981" strokeOpacity=".3" strokeWidth="16" fill="none" strokeLinecap="round" />
        <path d={arc(30.5, 60)} stroke="#f59e0b" strokeOpacity=".3" strokeWidth="16" fill="none" />
        <path d={arc(60.5, 100)} stroke="#ef4444" strokeOpacity=".3" strokeWidth="16" fill="none" strokeLinecap="round" />
        {shown > 0.5 && (
          <>
            <path d={arc(0, shown)} stroke={color} strokeWidth="16" fill="none" strokeLinecap="round" filter="url(#gaugeGlow)" opacity=".7" />
            <path d={arc(0, shown)} stroke={color} strokeWidth="10" fill="none" strokeLinecap="round" />
          </>
        )}
        {[0, 30, 60, 100].map((t) => {
          const a = Math.PI * (1 - t / 100);
          return (
            <text key={t} x={cx + (r + 16) * Math.cos(a)} y={cy - (r + 16) * Math.sin(a) + 4} fill="#64748b" fontSize="9" textAnchor="middle">{t}</text>
          );
        })}
        <motion.line
          x1={cx} y1={cy} x2={cx} y2={cy - r + 22}
          stroke="white" strokeWidth="3" strokeLinecap="round"
          style={{ transformOrigin: `${cx}px ${cy}px`, transformBox: "view-box" }}
          animate={{ rotate: angle }}
          transition={{ type: "spring", stiffness: 60, damping: 12 }}
        />
        <circle cx={cx} cy={cy} r="7" fill="#0e1329" stroke="white" strokeWidth="2.5" />
      </svg>
      <div className="-mt-1 text-center">
        <div className="font-display text-4xl font-bold tabular-nums" style={{ color }}>{Math.round(shown)}</div>
        <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">{label}</div>
      </div>
    </div>
  );
}
