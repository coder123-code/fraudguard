import { createContext, useCallback, useContext, useEffect, useState } from "react";

/** Used when the browser can't or won't share a position. */
export const FALLBACK_LOCATION = {
  lat: 12.8698,
  lng: 80.2187,
  city: "Chennai",
  country: "IN",
  label: "St. Joseph's College of Engineering, OMR, Chennai",
  source: "fallback",
};

const CACHE_KEY = "novabank_location";
const LocationContext = createContext(null);

/** Free, keyless reverse geocoding (BigDataCloud client-side endpoint). */
async function reverseGeocode(lat, lng) {
  const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`reverse geocode ${res.status}`);
  const d = await res.json();
  const city = d.city || d.locality || d.principalSubdivision || "Current location";
  const area = d.locality && d.locality !== city ? `${d.locality}, ` : "";
  return { city, country: (d.countryCode || "").toUpperCase(), label: `${area}${city}${d.principalSubdivision && d.principalSubdivision !== city ? `, ${d.principalSubdivision}` : ""}` };
}

function readCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function LocationProvider({ children }) {
  const [location, setLocation] = useState(() => readCache() || FALLBACK_LOCATION);
  const [status, setStatus] = useState(() => (readCache() ? "ready" : "idle")); // idle | locating | ready | denied | unavailable

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setStatus("unavailable");
      setLocation(FALLBACK_LOCATION);
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        let place;
        try {
          place = await reverseGeocode(lat, lng);
        } catch {
          place = { city: "Current location", country: FALLBACK_LOCATION.country, label: `${lat}, ${lng}` };
        }
        const loc = { lat, lng, ...place, country: place.country || FALLBACK_LOCATION.country, accuracy: Math.round(pos.coords.accuracy), source: "gps" };
        setLocation(loc);
        setStatus("ready");
        try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(loc)); } catch { /* ignore */ }
      },
      (err) => {
        setStatus(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
        setLocation(FALLBACK_LOCATION);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5 * 60 * 1000 }
    );
  }, []);

  useEffect(() => {
    if (status === "idle") locate();
  }, [status, locate]);

  return (
    <LocationContext.Provider value={{ location, status, locate, isFallback: location.source !== "gps" }}>
      {children}
    </LocationContext.Provider>
  );
}

export const useGeo = () => useContext(LocationContext);

/** Fields to attach to a transaction so the fraud engine sees where it was made. */
export const txnLocation = (loc) => (loc ? { lat: loc.lat, lng: loc.lng, city: loc.city, country: loc.country } : {});
