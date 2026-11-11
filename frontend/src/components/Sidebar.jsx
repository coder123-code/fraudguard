import { AnimatePresence, motion } from "framer-motion";
import {
  Activity, Ban, Bell, ChevronsLeft, ChevronsRight, CreditCard, FlaskConical, Globe2, LayoutDashboard,
  ListChecks, LogOut, Map, ScrollText, Send, ShieldCheck, ShoppingBag, SlidersHorizontal, Users, X,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAlerts } from "../context/AlertContext";
import { useAuth } from "../context/AuthContext";
import { Logo } from "./ui";

export const USER_NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transfer", label: "Transfer", icon: Send },
  { to: "/simulate", label: "Simulate purchase", icon: ShoppingBag, demo: true },
  { to: "/cards", label: "Cards", icon: CreditCard },
  { to: "/transactions", label: "Transactions", icon: Activity },
  { to: "/alerts", label: "Alerts", icon: Bell, badge: true },
  { to: "/security", label: "Security center", icon: ShieldCheck },
];

export const ADMIN_NAV = [
  { to: "/admin", label: "Overview", icon: Globe2, end: true },
  { to: "/admin/map", label: "Fraud map", icon: Map },
  { to: "/admin/cases", label: "Case queue", icon: ListChecks, badge: true },
  { to: "/admin/rules", label: "Rule builder", icon: SlidersHorizontal },
  { to: "/admin/simulator", label: "Attack simulator", icon: FlaskConical, demo: true },
  { to: "/admin/customers", label: "Customers", icon: Users },
  { to: "/admin/blacklist", label: "Blacklist", icon: Ban },
  { to: "/admin/audit", label: "Audit log", icon: ScrollText },
];

function NavItems({ items, collapsed, onNavigate }) {
  const { unread } = useAlerts();
  return (
    <nav className="flex flex-col gap-1">
      {items.map(({ to, label, icon: Icon, badge, demo, end }) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate} title={collapsed ? label : undefined}
          className={({ isActive }) =>
            `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive ? "text-white" : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100"
            } ${collapsed ? "justify-center" : ""}`}>
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span layoutId="nav-active" transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  className="absolute inset-0 rounded-xl border border-indigo-400/20 bg-gradient-to-r from-indigo-500/20 via-violet-500/10 to-transparent shadow-[inset_0_0_20px_rgba(99,102,241,.12)]" />
              )}
              <Icon size={18} className={`relative shrink-0 ${isActive ? "text-indigo-300" : ""}`} />
              {!collapsed && <span className="relative flex-1 truncate">{label}</span>}
              {!collapsed && demo && <span className="relative rounded-md bg-cyan-400/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-cyan-300">Demo</span>}
              {badge && unread > 0 && (
                <span className={`relative grid min-w-[20px] place-items-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white shadow-glow-red ${collapsed ? "absolute right-1 top-1 !min-w-[16px] !px-1" : ""}`}>
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const { role, user, logout } = useAuth();
  const items = role === "admin" ? ADMIN_NAV : USER_NAV;

  const body = (isMobile) => (
    <div className="flex h-full flex-col p-4">
      <div className={`mb-8 flex items-center ${collapsed && !isMobile ? "justify-center" : "justify-between"}`}>
        <Logo withText={!collapsed || isMobile} />
        {isMobile && (
          <button onClick={() => setMobileOpen(false)} aria-label="Close menu" className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"><X size={18} /></button>
        )}
      </div>
      {(!collapsed || isMobile) && (
        <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
          {role === "admin" ? "Fraud operations" : "Banking"}
        </div>
      )}
      <NavItems items={items} collapsed={collapsed && !isMobile} onNavigate={() => isMobile && setMobileOpen(false)} />
      <div className="mt-auto space-y-2 pt-6">
        {(!collapsed || isMobile) && (
          <div className="rounded-xl border border-white/[0.06] bg-gradient-to-br from-indigo-500/10 to-cyan-500/5 p-3">
            <div className="text-xs font-semibold text-white">{role === "admin" ? "Analyst console" : "Protected by FraudGuard"}</div>
            <div className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
              {role === "admin" ? "10 rules screening every transaction in real time." : "Every payment is screened in real time."}
            </div>
          </div>
        )}
        <button onClick={logout} title="Sign out"
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-red-500/10 hover:text-red-300 ${collapsed && !isMobile ? "justify-center" : ""}`}>
          <LogOut size={18} />{(!collapsed || isMobile) && <span>Sign out{user ? ` · ${user.name.split(" ")[0]}` : ""}</span>}
        </button>
        {!isMobile && (
          <button onClick={() => setCollapsed(!collapsed)} aria-label="Toggle sidebar"
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs text-slate-500 hover:text-slate-300 ${collapsed ? "justify-center" : ""}`}>
            {collapsed ? <ChevronsRight size={16} /> : <><ChevronsLeft size={16} /> Collapse</>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <motion.aside animate={{ width: collapsed ? 84 : 264 }} transition={{ type: "spring", stiffness: 300, damping: 34 }}
        className="sticky top-0 hidden h-screen shrink-0 border-r border-white/[0.06] bg-ink-900/60 backdrop-blur-2xl lg:block">
        {body(false)}
      </motion.aside>
      <AnimatePresence>
        {mobileOpen && (
          <motion.div className="fixed inset-0 z-[900] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <motion.aside initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "spring", stiffness: 320, damping: 34 }}
              className="absolute left-0 top-0 h-full w-72 border-r border-white/10 bg-ink-900/95 backdrop-blur-2xl">
              {body(true)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
