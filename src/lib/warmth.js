// Helpers for the Project Warmth pages. No React here.
import { warmth } from '../data/warmth';

export function findCity(value) {
  if (!value) return null;
  const key = String(value).trim().toLowerCase();
  const slug = warmth.cityAliases[key] || key;
  return (
    warmth.cities.find((c) => c.slug === slug || c.name.toLowerCase() === key) || null
  );
}

// Great-circle distance in km.
export function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function nearestCity(point) {
  let best = null;
  for (const city of warmth.cities) {
    const km = haversineKm(point, city);
    if (!best || km < best.km) best = { city, km };
  }
  return best;
}

export function hasCoords(centre) {
  return Number.isFinite(centre?.lat) && Number.isFinite(centre?.lng);
}

export function formatDistance(km) {
  if (km < 1) return `≈ ${Math.max(100, Math.round((km * 1000) / 100) * 100)} m away`;
  if (km < 10) return `≈ ${km.toFixed(1)} km away`;
  return `≈ ${Math.round(km)} km away`;
}

// Centres with coordinates, nearest first; the rest keep their order after them.
export function sortByDistance(centres, point) {
  const withKm = centres.map((c, i) => ({
    centre: c,
    km: point && hasCoords(c) ? haversineKm(point, c) : null,
    i,
  }));
  withKm.sort((a, b) => {
    if (a.km === null && b.km === null) return a.i - b.i;
    if (a.km === null) return 1;
    if (b.km === null) return -1;
    return a.km - b.km;
  });
  return withKm;
}

export function todayIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

// '2026-12-06' -> 'Sun, 6 Dec'. Dates are calendar days, so format in UTC to avoid shifts.
export function formatDay(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return '';
  return dateFormatter.format(new Date(`${iso}T00:00:00Z`));
}

export function formatDateRange(from, to) {
  if (from && to) return from === to ? formatDay(from) : `${formatDay(from)} – ${formatDay(to)}`;
  if (from) return `From ${formatDay(from)}`;
  if (to) return `Until ${formatDay(to)}`;
  return '';
}

// Compact range for tight spaces: '6–12 Dec', or '28 Nov – 4 Dec' across months.
export function formatShortRange(from, to) {
  const part = (iso) => {
    const d = new Date(`${iso}T00:00:00Z`);
    return { day: d.getUTCDate(), month: d.toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' }) };
  };
  if (!formatDay(from) || !formatDay(to)) return formatDateRange(from, to);
  const a = part(from);
  const b = part(to);
  return a.month === b.month ? `${a.day}–${b.day} ${b.month}` : `${a.day} ${a.month} – ${b.day} ${b.month}`;
}

// Indian numbers: strip spaces and punctuation, a +91/91 prefix or a trunk 0.
// Returns tel (for tel:) and wa (for wa.me, mobiles only), or null.
export function normalisePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 6) return null;
  let local = digits;
  if (local.length === 12 && local.startsWith('91')) local = local.slice(2);
  else if (local.length === 11 && local.startsWith('0')) local = local.slice(1);
  if (local.length === 10) {
    return { tel: `+91${local}`, wa: /^[6-9]/.test(local) ? `91${local}` : null };
  }
  return { tel: digits, wa: null };
}

export function directionsUrl(centre, cityName) {
  if (centre.mapUrl) return centre.mapUrl;
  const query = hasCoords(centre)
    ? `${centre.lat},${centre.lng}`
    : [centre.name, centre.address, centre.pincode, cityName].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function matchesSearch(centre, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [centre.name, centre.area, centre.address, centre.landmark, centre.pincode]
    .filter(Boolean)
    .some((field) => String(field).toLowerCase().includes(q));
}

// Resolves { lat, lng }; rejects with { reason: 'denied' | 'unavailable' | 'timeout' | 'unsupported' }.
export function requestLocation() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation || !window.isSecureContext) {
      reject({ reason: 'unsupported' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject({ reason: err?.code === 1 ? 'denied' : err?.code === 3 ? 'timeout' : 'unavailable' }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 }
    );
  });
}

export const locationMessages = {
  denied:
    "Location access is turned off, so we can't find the nearest centre for you. Pick your city instead. You can allow location in your browser's site settings and try again.",
  unavailable: "We couldn't get your location just now. Pick your city instead, or try again.",
  timeout: "Getting your location took too long. Pick your city instead, or try again.",
  unsupported: "This browser can't share your location. Pick your city instead.",
};
