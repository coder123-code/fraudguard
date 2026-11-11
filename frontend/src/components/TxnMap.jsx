import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import { dateTime, decisionMeta, money, flag } from "../lib/format";

// Free OpenStreetMap tiles (no API key). They're light by default, so the "map-tiles-dark"
// class in index.css inverts just the tile images; markers and popups keep their colors.
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export function DarkTiles() {
  return <TileLayer url={TILE_URL} attribution={ATTRIBUTION} maxZoom={19} className="map-tiles-dark" />;
}

function FitBounds({ points, maxZoom = 11 }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) {
      map.setView(points[0], Math.min(maxZoom, 10));
      return;
    }
    map.fitBounds(points, { padding: [40, 40], maxZoom });
    // re-fit only when the set of points changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, JSON.stringify(points)]);
  return null;
}

/**
 * Transactions on a dark OpenStreetMap basemap, markers colored by decision.
 * mode="heat" renders larger translucent glows sized by amount (used on the admin fraud map).
 */
export default function TxnMap({ transactions = [], home, height = 480, mode = "markers", fit = true, showCustomer = false, zoomControl = true, className = "" }) {
  const located = transactions.filter((t) => t.lat != null && t.lng != null);
  const points = located.map((t) => [t.lat, t.lng]);
  if (home) points.push([home.lat, home.lng]);
  const center = points[0] || [30, 0];

  return (
    <div className={`overflow-hidden rounded-2xl border border-white/[0.07] ${className}`} style={{ height }}>
      <MapContainer center={center} zoom={3} minZoom={2} scrollWheelZoom zoomControl={zoomControl} worldCopyJump style={{ height: "100%", width: "100%" }}>
        <DarkTiles />
        {fit && <FitBounds points={points} />}
        {home && located.length === 1 && (
          <Polyline positions={[[home.lat, home.lng], [located[0].lat, located[0].lng]]}
            pathOptions={{ color: "#818cf8", weight: 2, dashArray: "6 8", opacity: 0.8 }} />
        )}
        {home && (
          <CircleMarker center={[home.lat, home.lng]} radius={7} pathOptions={{ color: "#a5b4fc", fillColor: "#6366f1", fillOpacity: 0.9, weight: 2 }}>
            <Tooltip direction="top">Home · {home.label || "Home"}</Tooltip>
          </CircleMarker>
        )}
        {mode === "heat" && located.map((t) => {
          const m = decisionMeta(t.decision);
          const r = Math.min(38, 10 + Math.sqrt(Number(t.amount) || 1) * 0.9);
          return (
            <CircleMarker key={`h-${t.id}`} center={[t.lat, t.lng]} radius={r} interactive={false}
              pathOptions={{ stroke: false, fillColor: m.color, fillOpacity: 0.13 }} />
          );
        })}
        {located.map((t) => {
          const m = decisionMeta(t.decision);
          return (
            <CircleMarker key={t.id} center={[t.lat, t.lng]} radius={mode === "heat" ? 5 : t.risk_score >= 30 ? 8 : 5}
              pathOptions={{ color: "#0a0e20", weight: 2, fillColor: m.color, fillOpacity: 0.95 }}>
              <Popup>
                <div className="min-w-[200px] space-y-1.5 text-[13px]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-white">{t.merchant}</span>
                    <span className="font-mono text-white">{money(t.amount)}</span>
                  </div>
                  {showCustomer && t.customer_name && <div className="text-slate-300">{t.customer_name}</div>}
                  <div className="text-slate-400">{flag(t.country)} {t.city} · {dateTime(t.created_at)}</div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ color: m.color, background: `${m.color}22` }}>{m.label}</span>
                    <span className="text-slate-400">Risk <b className="text-white">{t.risk_score}</b></span>
                  </div>
                  {t.rules_fired?.length > 0 && (
                    <ul className="list-disc space-y-0.5 pl-4 pt-1 text-[12px] text-slate-300">
                      {t.rules_fired.slice(0, 3).map((h) => <li key={h.rule_code}>{h.detail}</li>)}
                    </ul>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
