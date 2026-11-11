import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Crosshair, Home, Laptop, Loader2, MapPin, Plane, Plus, ShieldCheck, ShieldOff, Smartphone, Trash2, XCircle } from "lucide-react";
import api, { errMsg } from "../../api/client";
import { Card, EmptyState, ErrorBanner, PageHeader, SectionTitle, Skeleton, Toggle } from "../../components/ui";
import { COUNTRIES, countryName, dateTime, flag, timeAgo } from "../../lib/format";
import TxnMap from "../../components/TxnMap";
import { useAuth } from "../../context/AuthContext";
import { useGeo } from "../../context/LocationContext";

function LocationCard() {
  const { user, updateUser } = useAuth();
  const { location, status, locate, isFallback } = useGeo();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const sameAsHome = user && Math.abs(user.home_lat - location.lat) < 0.01 && Math.abs(user.home_lng - location.lng) < 0.01;

  const setHome = async () => {
    setSaving(true);
    try {
      const { data } = await api.patch("/me/home", { lat: location.lat, lng: location.lng, city: location.city, country: location.country });
      updateUser(data);
      setMsg(`Home set to ${data.home_city}, ${data.home_country}.`);
    } catch (e) {
      setMsg(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6 xl:col-span-2">
      <SectionTitle right={
        <button onClick={locate} disabled={status === "locating"} className="btn-ghost !py-1.5 text-xs">
          {status === "locating" ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />} Refresh location
        </button>
      }>Your location</SectionTitle>
      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-3">
          <div className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
            <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${isFallback ? "bg-amber-500/15 text-amber-300" : "bg-emerald-500/15 text-emerald-300"}`}><MapPin size={18} /></div>
            <div className="min-w-0">
              <div className="font-semibold text-white">{flag(location.country)} {location.label}</div>
              <div className="text-xs text-slate-500">
                {status === "locating" ? "Asking your browser for your position…"
                  : isFallback ? (status === "denied" ? "Location permission denied, so the default location is used." : "Live location unavailable, so the default location is used.")
                  : `Live from your device${location.accuracy ? ` · accurate to ~${location.accuracy} m` : ""}`}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-500">{location.lat.toFixed(4)}, {location.lng.toFixed(4)}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-500/15 text-indigo-200"><Home size={18} /></div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white">Home: {user?.home_city}, {user?.home_country}</div>
              <div className="text-xs text-slate-500">Payments far from home or abroad get extra checks.</div>
            </div>
            <button onClick={setHome} disabled={saving || sameAsHome} className="btn-primary !py-2 text-xs">
              {saving ? <Loader2 size={14} className="animate-spin" /> : null}{sameAsHome ? "This is home" : "Set as home"}
            </button>
          </div>
          {msg && <div className="text-sm text-emerald-300">{msg}</div>}
          <p className="text-xs text-slate-500">Transfers and card purchases you make here are tagged with this location, so the impossible-travel and country checks use where you really are.</p>
        </div>
        <TxnMap transactions={[{ id: "me", lat: location.lat, lng: location.lng, merchant: "You are here", amount: 0, city: location.city, country: location.country, decision: "ALLOW", risk_score: 0 }]}
          home={user ? { lat: user.home_lat, lng: user.home_lng, label: user.home_city } : null} height={260} />
      </div>
    </Card>
  );
}

export default function Security() {
  const [devices, setDevices] = useState(null);
  const [notices, setNotices] = useState(null);
  const [logins, setLogins] = useState(null);
  const [error, setError] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ country: "JP", start_date: today, end_date: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) });
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    Promise.all([api.get("/devices"), api.get("/travel-notices"), api.get("/login-activity")])
      .then(([d, n, l]) => { setDevices(d.data); setNotices(n.data); setLogins(l.data); })
      .catch((e) => setError(errMsg(e)));
  }, []);

  const trust = async (d, trusted) => {
    setDevices((ds) => ds.map((x) => (x.id === d.id ? { ...x, trusted } : x)));
    try {
      await api.patch(`/devices/${d.id}`, { trusted });
    } catch (e) {
      setError(errMsg(e));
      setDevices((ds) => ds.map((x) => (x.id === d.id ? { ...x, trusted: !trusted } : x)));
    }
  };

  const addNotice = async (e) => {
    e.preventDefault();
    setAdding(true);
    try {
      const { data } = await api.post("/travel-notices", form);
      setNotices((n) => [...n, data].sort((a, b) => a.start_date.localeCompare(b.start_date)));
      setError("");
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setAdding(false);
    }
  };

  const removeNotice = async (n) => {
    setNotices((ns) => ns.filter((x) => x.id !== n.id));
    try { await api.delete(`/travel-notices/${n.id}`); } catch (e) { setError(errMsg(e)); }
  };

  const homeCountry = useAuth().user?.home_country;
  const isActive = (n) => n.start_date <= today && today <= n.end_date;

  return (
    <div>
      <PageHeader icon={ShieldCheck} title="Security center" subtitle="Devices, travel plans and sign-in activity." />
      <ErrorBanner message={error} />

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="p-6">
          <SectionTitle right={<span className="text-xs text-slate-500">{devices?.filter((d) => d.trusted).length || 0} trusted</span>}>Devices</SectionTitle>
          {!devices ? <Skeleton className="h-48" /> : (
            <div className="space-y-2.5">
              {devices.map((d, i) => {
                const mobile = /iphone|android|phone/i.test(`${d.label} ${d.device_id}`);
                const Icon = mobile ? Smartphone : Laptop;
                return (
                  <motion.div key={d.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 ${d.trusted ? "border-white/[0.07] bg-white/[0.03]" : "border-amber-400/20 bg-amber-500/[0.05]"}`}>
                    <div className={`grid h-10 w-10 place-items-center rounded-xl ${d.trusted ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}><Icon size={18} /></div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-white">{d.label || d.device_id}</div>
                      <div className="truncate text-xs text-slate-500">{d.device_id} · {d.ip} · seen {timeAgo(d.last_seen)}</div>
                    </div>
                    <span className={`hidden text-xs font-medium sm:inline ${d.trusted ? "text-emerald-300" : "text-amber-300"}`}>{d.trusted ? "Trusted" : "Untrusted"}</span>
                    <Toggle checked={d.trusted} onChange={(v) => trust(d, v)} tone="green" label={`Trust ${d.label}`} />
                  </motion.div>
                );
              })}
            </div>
          )}
          <p className="mt-4 text-xs text-slate-500">Payments from untrusted or brand-new devices add to the risk score. Confirming an alert as "it was me" trusts that device.</p>
        </Card>

        <Card className="p-6">
          <SectionTitle>Travel notices</SectionTitle>
          <form onSubmit={addNotice} className="grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
            <select className="input" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} aria-label="Country">
              {Object.entries(COUNTRIES).filter(([c]) => c !== homeCountry).map(([c, n]) => <option key={c} value={c}>{flag(c)} {n}</option>)}
            </select>
            <input type="date" className="input" value={form.start_date} min={today} onChange={(e) => setForm({ ...form, start_date: e.target.value })} aria-label="Start date" />
            <input type="date" className="input" value={form.end_date} min={form.start_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} aria-label="End date" />
            <button className="btn-primary" disabled={adding}>{adding ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}<span className="sm:hidden">Add notice</span></button>
          </form>
          <div className="mt-4 space-y-2.5">
            {!notices ? <Skeleton className="h-24" /> : notices.length === 0 ? (
              <EmptyState icon={Plane} title="No upcoming trips" text="Add a notice so purchases abroad aren't flagged." />
            ) : (
              <AnimatePresence initial={false}>
                {notices.map((n) => (
                  <motion.div key={n.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                    className="flex items-center gap-3 overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
                    <div className="text-2xl">{flag(n.country)}</div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-white">{countryName(n.country)}</div>
                      <div className="text-xs text-slate-500">{n.start_date} → {n.end_date}</div>
                    </div>
                    {isActive(n) && <span className="chip border-emerald-400/30 bg-emerald-500/10 text-emerald-300">Active</span>}
                    <button onClick={() => removeNotice(n)} aria-label="Remove notice" className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-300"><Trash2 size={16} /></button>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </Card>

        <LocationCard />

        <Card className="p-6 xl:col-span-2">
          <SectionTitle>Recent sign-in activity</SectionTitle>
          {!logins ? <Skeleton className="h-40" /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead><tr className="border-b border-white/[0.06]"><th className="table-head">When</th><th className="table-head">Location</th><th className="table-head">Device</th><th className="table-head">Result</th></tr></thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {logins.map((l, i) => (
                    <tr key={i}>
                      <td className="table-cell text-slate-400">{dateTime(l.at)}</td>
                      <td className="table-cell text-slate-200">{l.location}</td>
                      <td className="table-cell text-slate-400">{l.device}</td>
                      <td className="table-cell">
                        {l.status === "success"
                          ? <span className="inline-flex items-center gap-1.5 text-emerald-300"><CheckCircle2 size={14} /> Success</span>
                          : <span className="inline-flex items-center gap-1.5 text-red-300"><XCircle size={14} /> Blocked</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><ShieldOff size={12} /> Historical entries are illustrative demo data; your real sign-ins appear at the top.</div>
        </Card>
      </div>
    </div>
  );
}
