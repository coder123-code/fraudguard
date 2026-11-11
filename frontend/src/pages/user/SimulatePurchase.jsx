import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { FlaskConical, Globe, Laptop, Loader2, MapPin, Moon, ShoppingBag, Smartphone, Zap } from "lucide-react";
import { CircleMarker, MapContainer, Tooltip, useMapEvents } from "react-leaflet";
import { DarkTiles } from "../../components/TxnMap";
import api, { errMsg } from "../../api/client";
import TxnResultModal from "../../components/TxnResultModal";
import { Card, ErrorBanner, PageHeader, Toggle } from "../../components/ui";
import { CITIES, PURCHASE_CATEGORIES, catLabel, flag } from "../../lib/format";
import { useGeo } from "../../context/LocationContext";

const ME = "__me";
import { CategoryIcon } from "../../components/TxnList";

const PRESETS = [
  { label: "Coffee", merchant: "Blue Fog Coffee", category: "dining", amount: 6.5 },
  { label: "Groceries", merchant: "Whole Harvest Market", category: "groceries", amount: 84.2 },
  { label: "New laptop", merchant: "Apex Electronics", category: "electronics", amount: 2899 },
  { label: "Crypto", merchant: "CoinVault Exchange", category: "crypto", amount: 750 },
  { label: "Gift cards", merchant: "eGift Depot", category: "gift_cards", amount: 400 },
  { label: "Blacklisted", merchant: "QuickCash Crypto Ltd", category: "crypto", amount: 120 },
  { label: "Card test", merchant: "DigiKeys Online", category: "digital_goods", amount: 0.99 },
];

function nearestCity(lat, lng) {
  let best = CITIES[0], d = Infinity;
  CITIES.forEach((c) => {
    const dd = (c.lat - lat) ** 2 + (c.lng - lng) ** 2;
    if (dd < d) { d = dd; best = c; }
  });
  return best;
}

function ClickPicker({ onPick }) {
  useMapEvents({ click: (e) => onPick(nearestCity(e.latlng.lat, e.latlng.lng)) });
  return null;
}

export default function SimulatePurchase() {
  const [merchant, setMerchant] = useState("Blue Fog Coffee");
  const [category, setCategory] = useState("dining");
  const [amount, setAmount] = useState("6.50");
  const { location, isFallback } = useGeo();
  const [cityKey, setCityKey] = useState(ME);
  const me = useMemo(() => ({ name: ME, isMe: true, country: location.country, lat: location.lat, lng: location.lng }), [location]);
  const city = cityKey === ME ? me : CITIES.find((c) => c.name === cityKey) || me;
  const cityName = city.isMe ? location.city : city.name;
  const setCity = (c) => setCityKey(c.name);
  const [newDevice, setNewDevice] = useState(false);
  const [online, setOnline] = useState(false);
  const [lateNight, setLateNight] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const deviceId = useMemo(() => `new-device-${Math.random().toString(16).slice(2, 8)}`, []);
  const newIp = useMemo(() => `102.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}`, []);

  const applyPreset = (p) => { setMerchant(p.merchant); setCategory(p.category); setAmount(String(p.amount)); setOnline(["crypto", "gift_cards", "digital_goods"].includes(p.category)); };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const payload = {
        type: "purchase", amount: Number(amount), merchant, category, city: cityName, country: city.country,
        lat: city.lat, lng: city.lng, is_online: online,
        ...(newDevice ? { device_id: deviceId, ip: newIp } : {}),
        ...(lateNight ? { local_hour: 3, local_minute: 12 } : {}),
      };
      const { data } = await api.post("/transactions", payload);
      setResult(data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader icon={ShoppingBag} title="Simulate a card purchase"
        badge={<span className="chip border-cyan-400/30 bg-cyan-500/10 text-cyan-300"><FlaskConical size={12} /> Demo</span>}
        subtitle="Demo: simulate a card purchase. Pick a merchant, amount and location to see how FraudGuard scores it." />
      <ErrorBanner message={error} />

      <form onSubmit={submit} className="grid gap-5 xl:grid-cols-5">
        <div className="space-y-5 xl:col-span-2">
          <Card className="p-6">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white"><Zap size={15} className="text-amber-300" /> Quick scenarios</div>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button type="button" key={p.label} onClick={() => applyPreset(p)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${merchant === p.merchant ? "border-indigo-400/50 bg-indigo-500/15 text-indigo-100" : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20"}`}>
                  {p.label}
                </button>
              ))}
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <div>
              <label className="label" htmlFor="merchant">Merchant</label>
              <input id="merchant" className="input" value={merchant} onChange={(e) => setMerchant(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="category">Category</label>
                <select id="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {[...PURCHASE_CATEGORIES, "digital_goods"].map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="amt">Amount ($)</label>
                <input id="amt" className="input font-mono" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} required />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="city">Location</label>
              <select id="city" className="input" value={cityKey} onChange={(e) => setCityKey(e.target.value)}>
                <option value={ME}>📍 My location · {location.city}{isFallback ? " (default)" : ""}</option>
                {CITIES.map((c) => <option key={c.name} value={c.name}>{flag(c.country)} {c.name}, {c.country}</option>)}
              </select>
            </div>

            <div className="space-y-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
              <div className="flex items-center gap-3">
                {newDevice ? <Smartphone size={18} className="text-amber-300" /> : <Laptop size={18} className="text-emerald-300" />}
                <div className="flex-1">
                  <div className="text-sm font-medium text-white">{newDevice ? "New, unrecognized device" : "My usual device"}</div>
                  <div className="text-xs text-slate-500">{newDevice ? `${deviceId} · ${newIp}` : "MacBook Pro · trusted"}</div>
                </div>
                <Toggle checked={newDevice} onChange={setNewDevice} label="Use new device" />
              </div>
              <div className="flex items-center gap-3">
                <Globe size={18} className="text-sky-300" />
                <div className="flex-1 text-sm font-medium text-white">Online purchase</div>
                <Toggle checked={online} onChange={setOnline} label="Online purchase" />
              </div>
              <div className="flex items-center gap-3">
                <Moon size={18} className="text-violet-300" />
                <div className="flex-1">
                  <div className="text-sm font-medium text-white">Pretend it's 3:12 AM</div>
                  <div className="text-xs text-slate-500">Triggers the odd-hours check</div>
                </div>
                <Toggle checked={lateNight} onChange={setLateNight} label="Late night" />
              </div>
            </div>

            <button type="submit" disabled={busy} className="btn-primary w-full !py-3">
              {busy ? <Loader2 size={18} className="animate-spin" /> : <>Run purchase through FraudGuard</>}
            </button>
          </Card>
        </div>

        <Card className="flex flex-col p-4 xl:col-span-3">
          <div className="mb-3 flex items-center justify-between px-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white"><MapPin size={15} className="text-indigo-300" /> Where is the card being used?</div>
            <span className="text-xs text-slate-500">Click the map to pick the nearest city</span>
          </div>
          <div className="min-h-[420px] flex-1 overflow-hidden rounded-xl border border-white/[0.07]">
            <MapContainer center={[30, 10]} zoom={2} minZoom={2} worldCopyJump style={{ height: "100%", minHeight: 420, width: "100%" }}>
              <DarkTiles />
              <ClickPicker onPick={setCity} />
              <CircleMarker center={[location.lat, location.lng]} radius={city.isMe ? 11 : 7} eventHandlers={{ click: () => setCityKey(ME) }}
                pathOptions={{ color: "#fff", weight: city.isMe ? 3 : 2, fillColor: "#10b981", fillOpacity: 0.95 }}>
                <Tooltip direction="top" permanent={city.isMe}>📍 You · {location.city}</Tooltip>
              </CircleMarker>
              {CITIES.map((c) => {
                const active = c.name === city.name;
                return (
                  <CircleMarker key={c.name} center={[c.lat, c.lng]} radius={active ? 10 : 5} eventHandlers={{ click: () => setCity(c) }}
                    pathOptions={{ color: active ? "#fff" : "#0a0e20", weight: 2, fillColor: active ? "#8b5cf6" : c.country === "US" ? "#6366f1" : "#22d3ee", fillOpacity: 0.95 }}>
                    <Tooltip direction="top" permanent={active}>{c.name}</Tooltip>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
          <motion.div key={cityName + merchant + amount} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
            className="mt-4 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
            <CategoryIcon category={category} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">{merchant}</div>
              <div className="text-xs text-slate-400">{flag(city.country)} {cityName}{city.isMe ? " (your location)" : ""} · {catLabel(category)} {online ? "· online" : ""}</div>
            </div>
            <div className="font-mono text-lg font-semibold text-white">${Number(amount || 0).toFixed(2)}</div>
          </motion.div>
        </Card>
      </form>

      <TxnResultModal open={!!result} result={result} onClose={() => setResult(null)} />
    </div>
  );
}
