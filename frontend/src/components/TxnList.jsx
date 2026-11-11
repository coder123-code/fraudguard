import { motion } from "framer-motion";
import {
  ArrowUpRight, Bitcoin, Car, Dices, Gift, Landmark, Laptop, Music, Plane, ShoppingBag, ShoppingCart, Ticket, Utensils, Zap,
} from "lucide-react";
import { catLabel, dateTime, flag, money } from "../lib/format";
import { DecisionBadge } from "./ui";

export const CATEGORY_ICONS = {
  groceries: ShoppingCart, dining: Utensils, transport: Car, shopping: ShoppingBag, subscriptions: Music,
  entertainment: Ticket, utilities: Zap, transfer: ArrowUpRight, electronics: Laptop, travel: Plane,
  crypto: Bitcoin, gambling: Dices, gift_cards: Gift, wire_service: Landmark, digital_goods: Laptop,
};

export function CategoryIcon({ category, size = 38 }) {
  const Icon = CATEGORY_ICONS[category] || ShoppingBag;
  const risky = ["crypto", "gambling", "gift_cards", "wire_service"].includes(category);
  return (
    <div className={`grid shrink-0 place-items-center rounded-xl border ${risky ? "border-orange-400/20 bg-orange-500/10 text-orange-300" : "border-white/[0.07] bg-white/[0.04] text-slate-300"}`}
      style={{ width: size, height: size }}>
      <Icon size={size * 0.45} />
    </div>
  );
}

/** Compact list of transactions with category icon, merchant, location and decision. */
export default function TxnList({ items = [], onSelect, showCustomer = false, animateNew = false }) {
  return (
    <div className="divide-y divide-white/[0.05]">
      {items.map((t, i) => (
        <motion.button
          type="button"
          key={t.id}
          layout={animateNew}
          initial={animateNew ? { opacity: 0, x: -20, backgroundColor: "rgba(99,102,241,.18)" } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, x: 0, y: 0, backgroundColor: "rgba(0,0,0,0)" }}
          transition={{ duration: animateNew ? 0.9 : 0.3, delay: animateNew ? 0 : Math.min(i * 0.03, 0.3) }}
          onClick={() => onSelect?.(t)}
          className="flex w-full items-center gap-3 px-1 py-3 text-left transition-colors hover:bg-white/[0.02]"
        >
          <CategoryIcon category={t.category} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-white">{showCustomer && t.customer_name ? `${t.customer_name} · ` : ""}{t.merchant}</div>
            <div className="truncate text-xs text-slate-500">
              {catLabel(t.category)} · {flag(t.country)} {t.city} · {dateTime(t.created_at)}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <div className={`font-mono text-sm font-semibold ${t.status === "declined" ? "text-slate-500 line-through" : "text-white"}`}>
              -{money(t.amount)}
            </div>
            {t.decision !== "ALLOW" ? <DecisionBadge decision={t.decision} className="!text-[10px]" /> : <span className="text-[11px] text-slate-600">Risk {t.risk_score}</span>}
          </div>
        </motion.button>
      ))}
    </div>
  );
}
