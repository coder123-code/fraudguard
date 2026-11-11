import { motion } from "framer-motion";
import { Bell, Bot, Loader2, MapPin, Menu, Volume2, VolumeX } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAlerts } from "../context/AlertContext";
import { useAuth } from "../context/AuthContext";
import { useGeo } from "../context/LocationContext";
import { Avatar } from "./ui";

export default function Topbar({ onMenu, onChat }) {
  const { user, role } = useAuth();
  const { unread, connected, muted, toggleMute } = useAlerts();
  const navigate = useNavigate();
  const { location, status, isFallback } = useGeo();

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-white/[0.06] bg-ink-950/70 px-4 backdrop-blur-xl sm:px-6">
      <button onClick={onMenu} aria-label="Open menu" className="rounded-lg p-2 text-slate-300 hover:bg-white/10 lg:hidden"><Menu size={20} /></button>

      <div className="flex items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.03] px-3 py-1 text-xs text-slate-400">
        <span className="relative flex h-2 w-2">
          {connected && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />}
          <span className={`relative inline-flex h-2 w-2 rounded-full ${connected ? "bg-emerald-400" : "bg-slate-500"}`} />
        </span>
        <span className="hidden sm:inline">{connected ? "Live monitoring" : "Connecting…"}</span>
      </div>

      {role === "user" && (
        <button onClick={() => navigate("/security")} title={isFallback ? `Using default location: ${location.label}` : `Your location: ${location.label}`}
          className="hidden items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.03] px-3 py-1 text-xs text-slate-300 transition hover:border-white/20 md:flex">
          {status === "locating" ? <Loader2 size={12} className="animate-spin text-slate-400" /> : <MapPin size={12} className={isFallback ? "text-amber-300" : "text-emerald-300"} />}
          <span className="max-w-[180px] truncate">{status === "locating" ? "Locating…" : `${location.city}, ${location.country}`}</span>
        </button>
      )}

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <button onClick={toggleMute} aria-label={muted ? "Unmute alerts" : "Mute alerts"} title={muted ? "Alert sound off" : "Alert sound on"}
          className="rounded-xl p-2.5 text-slate-400 transition hover:bg-white/[0.06] hover:text-white">
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        {role === "user" && (
          <button onClick={onChat} className="hidden items-center gap-2 rounded-xl border border-indigo-400/20 bg-indigo-500/10 px-3 py-2 text-sm font-medium text-indigo-200 transition hover:bg-indigo-500/20 sm:flex">
            <Bot size={16} /> Ask Nova
          </button>
        )}
        <button onClick={() => navigate(role === "admin" ? "/admin/cases" : "/alerts")} aria-label={`${unread} open alerts`}
          className="relative rounded-xl p-2.5 text-slate-300 transition hover:bg-white/[0.06] hover:text-white">
          <motion.div key={unread} animate={unread ? { rotate: [0, -18, 14, -10, 6, 0] } : {}} transition={{ duration: 0.7 }}>
            <Bell size={19} />
          </motion.div>
          {unread > 0 && (
            <motion.span key={`b${unread}`} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 15 }}
              className="absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-ink-950">
              {unread > 99 ? "99+" : unread}
            </motion.span>
          )}
        </button>
        <div className="ml-1 flex items-center gap-2.5 border-l border-white/[0.07] pl-3">
          <Avatar name={user?.name || ""} color={user?.avatar_color} size={34} />
          <div className="hidden leading-tight md:block">
            <div className="text-sm font-semibold text-white">{user?.name}</div>
            <div className="text-[11px] capitalize text-slate-500">{role === "admin" ? "Fraud analyst" : "Premier customer"}</div>
          </div>
        </div>
      </div>
    </header>
  );
}
