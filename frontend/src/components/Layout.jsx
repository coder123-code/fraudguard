import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bot } from "lucide-react";
import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ChatPanel from "./ChatPanel";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function Layout() {
  const { role } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("novabank_sidebar") === "1"; } catch { return false; }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const setCollapsedPersist = (v) => {
    setCollapsed(v);
    try { localStorage.setItem("novabank_sidebar", v ? "1" : "0"); } catch { /* ignore */ }
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsedPersist} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMobileOpen(true)} onChat={() => setChatOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {/* Enter-only transition: AnimatePresence mode="wait" around <Outlet/> + lazy pages
              could stall mid-exit and leave the page stuck at opacity 0 (blank until reload). */}
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            <Outlet />
          </motion.div>
        </main>
      </div>
      {role === "user" && (
        <>
          <AnimatePresence>
            {!chatOpen && (
              <motion.button initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.95 }}
                onClick={() => setChatOpen(true)} aria-label="Open assistant"
                className="fixed bottom-5 right-5 z-[800] grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white shadow-glow">
                <Bot size={24} />
                <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-ink-950" />
              </motion.button>
            )}
          </AnimatePresence>
          <ChatPanel open={chatOpen} onClose={() => setChatOpen(false)} />
        </>
      )}
    </div>
  );
}
