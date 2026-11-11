import { useEffect, useMemo, useRef, useState } from "react";
import GlobeGL from "react-globe.gl";
import { decisionMeta } from "../lib/format";

const EARTH = "https://unpkg.com/three-globe@2.45.6/example/img/earth-night.jpg";
const BUMP = "https://unpkg.com/three-globe@2.45.6/example/img/earth-topology.png";

/** 3D globe: transaction points + home->location arcs for flagged ones, ripples for live events. */
export default function Globe({ points = [], arcs = [], pulses = [], height = 420 }) {
  const wrap = useRef(null);
  const globe = useRef(null);
  const [width, setWidth] = useState(600);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const g = globe.current;
    if (!g) return;
    const c = g.controls();
    c.autoRotate = true;
    c.autoRotateSpeed = 0.55;
    c.enableZoom = false;
    g.pointOfView({ lat: 25, lng: -30, altitude: 2.2 }, 0);
  }, []);

  const rings = useMemo(() => pulses.map((p) => ({ ...p, color: decisionMeta(p.decision).color })), [pulses]);

  return (
    <div ref={wrap} className="relative w-full" style={{ height }}>
      <GlobeGL
        ref={globe}
        width={width}
        height={height}
        backgroundColor="rgba(0,0,0,0)"
        globeImageUrl={EARTH}
        bumpImageUrl={BUMP}
        showAtmosphere
        atmosphereColor="#6366f1"
        atmosphereAltitude={0.18}
        pointsData={points}
        pointLat="lat"
        pointLng="lng"
        pointColor={(d) => decisionMeta(d.decision).color}
        pointAltitude={(d) => (d.decision === "ALLOW" ? 0.01 : 0.06)}
        pointRadius={(d) => (d.decision === "ALLOW" ? 0.25 : 0.45)}
        pointLabel={(d) => `<div style="background:rgba(10,14,32,.95);padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.1);font:12px Inter">
          <b>${d.customer || ""}</b><br/>${d.city || ""} · $${Number(d.amount).toFixed(2)}<br/><span style="color:${decisionMeta(d.decision).color}">${decisionMeta(d.decision).label}</span></div>`}
        arcsData={arcs}
        arcColor={(d) => [`${decisionMeta(d.decision).color}33`, decisionMeta(d.decision).color]}
        arcStroke={0.45}
        arcDashLength={0.45}
        arcDashGap={0.25}
        arcDashAnimateTime={2200}
        arcAltitudeAutoScale={0.4}
        ringsData={rings}
        ringColor={(d) => (t) => `${d.color}${Math.round((1 - t) * 255).toString(16).padStart(2, "0")}`}
        ringMaxRadius={6}
        ringPropagationSpeed={3}
        ringRepeatPeriod={700}
      />
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-3 rounded-xl border border-white/10 bg-ink-900/70 px-3 py-2 text-[11px] text-slate-300 backdrop-blur">
        {["ALLOW", "OTP_REQUIRED", "BLOCKED"].map((d) => (
          <span key={d} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: decisionMeta(d).color }} />
            {decisionMeta(d).label}
          </span>
        ))}
      </div>
    </div>
  );
}
