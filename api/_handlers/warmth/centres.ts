// GET /api/warmth/centres: approved Project Warmth collection centres.
//
// The Apps Script web app sends only rows a reviewer marked Approved, and
// leaves out contact details unless the host agreed to show them. Until
// WARMTH_APPS_SCRIPT_URL is set, the list is empty and source is "none".
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { callScript, clean, getScriptUrl, parseCoord, parseDate, toCitySlug, todayInIST } from './shared';

// Short, so a centre that is approved or taken down changes on the site soon.
const CACHE_TTL_MS = 60 * 1000;
// How long to keep serving the last good list while the Sheet can't be read.
const MAX_STALE_MS = 60 * 60 * 1000;
// After a failure, wait this long before trying again.
const RETRY_AFTER_FAILURE_MS = 10 * 1000;
const FETCH_TIMEOUT_MS = 15000;

type Row = Record<string, unknown>;

interface Centre {
  id: string;
  city: string;
  name: string;
  area: string;
  address: string;
  landmark: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
  mapUrl: string;
  openFrom: string;
  openTo: string;
  timings: string;
  acceptsPickup: boolean;
  status: 'active' | 'full';
  notes: string;
  pocName?: string;
  pocPhone?: string;
}

let cache: { centres: Centre[]; fetchedAt: number } | null = null;
let lastFailureAt = 0;
let inflight: Promise<Centre[]> | null = null;

function safeHttpUrl(value: unknown): string {
  try {
    const url = new URL(clean(value, 2000));
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}

function toCentre(row: Row, index: number): Centre | null {
  const city = toCitySlug(row.city);
  const name = clean(row.centre_name, 200);
  const address = clean(row.address, 500);
  if (!city || (!name && !address)) {
    console.warn(`[warmth] approved centre ${index + 1} has no known city, or no name and address; skipped`);
    return null;
  }

  const status = clean(row.status).toLowerCase();
  if (status === 'closed') return null;

  // Google Maps copies "lat, lng" in one go; accept that pasted into Lat.
  let latRaw = clean(row.lat);
  let lngRaw = clean(row.lng);
  if (!lngRaw && latRaw.includes(',')) [latRaw, lngRaw] = latRaw.split(',');
  const lat = parseCoord(latRaw, 90);
  const lng = parseCoord(lngRaw, 180);
  const hasCoords = lat !== null && lng !== null;

  const centre: Centre = {
    id: clean(row.id, 40).replace(/[^A-Za-z0-9-]/g, '') || `${city}-${index + 1}`,
    city,
    name,
    area: clean(row.area, 120),
    address,
    landmark: clean(row.landmark, 200),
    pincode: clean(row.pincode, 12),
    lat: hasCoords ? lat : null,
    lng: hasCoords ? lng : null,
    mapUrl: safeHttpUrl(row.map_link),
    openFrom: parseDate(row.open_from),
    openTo: parseDate(row.open_to),
    timings: clean(row.timings, 120),
    acceptsPickup: clean(row.accepts_pickup).toLowerCase() === 'yes',
    status: status === 'full' ? 'full' : 'active',
    notes: clean(row.notes, 300),
  };
  const pocName = clean(row.contact_name, 80);
  const pocPhone = clean(row.contact_phone, 20);
  if (pocName) centre.pocName = pocName;
  if (pocPhone) centre.pocPhone = pocPhone;
  return centre;
}

async function fetchCentres(url: string): Promise<Centre[]> {
  const data = await callScript(url, FETCH_TIMEOUT_MS);
  if (!Array.isArray(data?.centres)) throw new Error('Apps Script sent no list of centres');
  return data.centres.map(toCentre).filter((c: Centre | null): c is Centre => c !== null);
}

async function getCentres(url: string): Promise<{ centres: Centre[]; fetchedAt: number }> {
  const now = Date.now();
  if (cache && now - cache.fetchedAt < CACHE_TTL_MS) return cache;

  const usable = cache && now - cache.fetchedAt < MAX_STALE_MS ? cache : null;
  if (now - lastFailureAt < RETRY_AFTER_FAILURE_MS) {
    if (usable) return usable;
    throw new Error('the last attempt failed a moment ago');
  }

  try {
    inflight ??= fetchCentres(url).finally(() => {
      inflight = null;
    });
    const centres = await inflight;
    cache = { centres, fetchedAt: Date.now() };
    return cache;
  } catch (error: any) {
    lastFailureAt = Date.now();
    if (!usable) throw error;
    console.warn('[warmth] could not refresh centres, serving the last good list:', error?.message);
    return usable;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Public, read-only data: any origin may read it, and no credentials are involved.
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const url = getScriptUrl();
  if (!url) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ centres: [], updatedAt: null, source: 'none' });
  }

  try {
    const { centres, fetchedAt } = await getCentres(url);
    const today = todayInIST();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=60');
    return res.status(200).json({
      centres: centres.filter((c) => !c.openTo || c.openTo >= today),
      updatedAt: new Date(fetchedAt).toISOString(),
      source: 'sheet',
    });
  } catch (error: any) {
    console.error('[warmth] could not load centres:', error?.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'Could not load collection centres' });
  }
}
