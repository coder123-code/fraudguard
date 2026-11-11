export const money = (v, opts = {}) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", ...opts }).format(Number(v || 0));

export const compactMoney = (v) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }).format(Number(v || 0));

export const num = (v) => new Intl.NumberFormat("en-US").format(Number(v || 0));

export const dateTime = (iso) =>
  iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";

export const shortDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";

export const timeOnly = (iso) =>
  iso ? new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" }) : "";

export function timeAgo(iso) {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const DECISIONS = {
  ALLOW: { label: "Allowed", color: "#10b981", cls: "text-emerald-300 border-emerald-400/30 bg-emerald-500/10", tone: "allow" },
  APPROVED_AFTER_OTP: { label: "Verified", color: "#34d399", cls: "text-emerald-300 border-emerald-400/30 bg-emerald-500/10", tone: "allow" },
  OTP_REQUIRED: { label: "OTP required", color: "#f59e0b", cls: "text-amber-300 border-amber-400/30 bg-amber-500/10", tone: "otp" },
  OTP_FAILED: { label: "OTP failed", color: "#f97316", cls: "text-orange-300 border-orange-400/30 bg-orange-500/10", tone: "block" },
  BLOCKED: { label: "Blocked", color: "#ef4444", cls: "text-red-300 border-red-400/30 bg-red-500/10", tone: "block" },
};
export const decisionMeta = (d) => DECISIONS[d] || DECISIONS.ALLOW;

export const riskColor = (score) => (score > 60 ? "#ef4444" : score >= 30 ? "#f59e0b" : "#10b981");

export const SEVERITY = {
  medium: "text-amber-300 border-amber-400/30 bg-amber-500/10",
  high: "text-orange-300 border-orange-400/30 bg-orange-500/10",
  critical: "text-red-300 border-red-400/40 bg-red-500/15",
};

export const ALERT_STATUS = {
  open: { label: "Open", cls: "text-sky-300 border-sky-400/30 bg-sky-500/10" },
  investigating: { label: "Investigating", cls: "text-violet-300 border-violet-400/30 bg-violet-500/10" },
  confirmed_fraud: { label: "Confirmed fraud", cls: "text-red-300 border-red-400/30 bg-red-500/10" },
  confirmed_legit: { label: "Legitimate", cls: "text-emerald-300 border-emerald-400/30 bg-emerald-500/10" },
};

// Categorical palette validated for the dark navy surface (#0a0e20) with the dataviz
// validator: fixed slot order, never cycled. Non-core categories fold into "Other" (gray).
export const CORE_CATEGORIES = ["groceries", "dining", "transport", "shopping", "subscriptions", "entertainment", "utilities", "transfer"];
const SLOTS = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#008300", "#9085e9", "#e66767"];
export const CATEGORY_COLORS = Object.fromEntries(CORE_CATEGORIES.map((c, i) => [c, SLOTS[i]]));
CATEGORY_COLORS.other = "#64748b";
export const foldCategory = (c) => (CORE_CATEGORIES.includes(c) ? c : "other");
export const catColor = (c) => CATEGORY_COLORS[c] || CATEGORY_COLORS.other;
export const catLabel = (c) => (c || "other").replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());

export const PURCHASE_CATEGORIES = [
  "groceries", "dining", "transport", "shopping", "electronics", "entertainment", "travel",
  "subscriptions", "crypto", "gambling", "gift_cards", "wire_service",
];

export const CITIES = [
  { name: "Chennai", country: "IN", lat: 12.8698, lng: 80.2187 },
  { name: "Bangalore", country: "IN", lat: 12.9716, lng: 77.5946 },
  { name: "San Francisco", country: "US", lat: 37.7749, lng: -122.4194 },
  { name: "Oakland", country: "US", lat: 37.8044, lng: -122.2712 },
  { name: "Los Angeles", country: "US", lat: 34.0522, lng: -118.2437 },
  { name: "New York", country: "US", lat: 40.7128, lng: -74.006 },
  { name: "Toronto", country: "CA", lat: 43.6532, lng: -79.3832 },
  { name: "London", country: "GB", lat: 51.5074, lng: -0.1278 },
  { name: "Paris", country: "FR", lat: 48.8566, lng: 2.3522 },
  { name: "Berlin", country: "DE", lat: 52.52, lng: 13.405 },
  { name: "Bucharest", country: "RO", lat: 44.4268, lng: 26.1025 },
  { name: "Lagos", country: "NG", lat: 6.5244, lng: 3.3792 },
  { name: "Dubai", country: "AE", lat: 25.2048, lng: 55.2708 },
  { name: "Mumbai", country: "IN", lat: 19.076, lng: 72.8777 },
  { name: "Singapore", country: "SG", lat: 1.3521, lng: 103.8198 },
  { name: "Tokyo", country: "JP", lat: 35.6762, lng: 139.6503 },
  { name: "Sydney", country: "AU", lat: -33.8688, lng: 151.2093 },
  { name: "São Paulo", country: "BR", lat: -23.5505, lng: -46.6333 },
];

export const COUNTRIES = {
  US: "United States", CA: "Canada", GB: "United Kingdom", FR: "France", DE: "Germany",
  IT: "Italy", ES: "Spain", NL: "Netherlands", RO: "Romania", NG: "Nigeria", AE: "UAE",
  IN: "India", SG: "Singapore", JP: "Japan", KR: "South Korea", AU: "Australia",
  BR: "Brazil", MX: "Mexico", ZA: "South Africa", RU: "Russia", UA: "Ukraine",
  PH: "Philippines", ID: "Indonesia", VE: "Venezuela", PE: "Peru", TH: "Thailand",
};
export const countryName = (c) => COUNTRIES[c] || c;

export const flag = (cc) =>
  cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : "🌐";

export const RULE_LABELS = {
  AMOUNT_SPIKE: "Amount spike", VELOCITY: "Velocity", IMPOSSIBLE_TRAVEL: "Impossible travel",
  CARD_TESTING: "Card testing", NEW_DEVICE: "New device", ODD_HOURS: "Odd hours",
  HIGH_RISK_MERCHANT: "High-risk merchant", NEW_PAYEE_LARGE: "New payee, large",
  COUNTRY_MISMATCH: "Country mismatch", BLACKLIST: "Blacklist",
};
export const ruleLabel = (c) => RULE_LABELS[c] || c;
