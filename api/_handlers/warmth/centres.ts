// GET /api/warmth/centres — Project Warmth collection centres.
//
// Data comes from a Google Sheet tab published to the web as CSV
// (env WARMTH_SHEET_CSV_URL), so city coordinators can add centres without a
// deploy or an admin login. If the env var is missing or the Sheet can't be
// read, the bundled sample in public/warmth/centres.sample.json is served with
// source: "fallback" so the page still renders. See docs/WARMTH.md.
//
// Privacy: poc_name / poc_phone leave this function only when the row's
// show_contact is exactly "yes". Every value is returned as plain text.
import type { VercelRequest, VercelResponse } from '@vercel/node';

const CACHE_TTL_MS = 5 * 60 * 1000;
// After a failed Sheet fetch, wait this long before trying again so a broken
// Sheet doesn't make every request wait for the timeout.
const RETRY_AFTER_FAILURE_MS = 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;
const MAX_CSV_BYTES = 2 * 1024 * 1024;

// Keep in step with `cities` in src/data/warmth.js.
const CITY_SLUGS = [
  'chennai',
  'bengaluru',
  'mumbai',
  'hyderabad',
  'chandigarh',
  'kolkata',
  'delhi',
  'lucknow',
  'patna',
];
const CITY_ALIASES: Record<string, string> = {
  bangalore: 'bengaluru',
  'new delhi': 'delhi',
};

const STATUSES = ['active', 'full', 'closed'];

type Row = Record<string, string>;

export interface Centre {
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

interface Dataset {
  centres: Centre[];
  updatedAt: string;
  source: 'sheet' | 'fallback';
}

let sheetCache: { data: Dataset; fetchedAt: number } | null = null;
let lastFailureAt = 0;
let inflight: Promise<Dataset> | null = null;

// RFC 4180: quoted fields may hold commas, newlines and "" escaped quotes.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  if (text.charCodeAt(0) === 0xfeff) i = 1; // byte-order mark

  for (; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function rowsToObjects(rows: string[][]): Row[] {
  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  return rows.slice(1).map((cells) => {
    const obj: Row = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = cells[idx] ?? '';
    });
    return obj;
  });
}

function clean(value: unknown, max = 500): string {
  if (value === undefined || value === null) return '';
  return String(value).replace(/\s+/g, ' ').trim().slice(0, max);
}

export function toCitySlug(value: string): string | null {
  const key = clean(value).toLowerCase();
  if (CITY_SLUGS.includes(key)) return key;
  return CITY_ALIASES[key] || null;
}

function parseDate(value: string): string {
  const v = clean(value).replace(/\//g, '-');
  const m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return '';
  const [, y, mo, d] = m;
  const iso = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso ? '' : iso;
}

function parseCoord(value: string, min: number, max: number): number | null {
  const v = clean(value);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

function safeHttpUrl(value: string): string {
  const v = clean(value, 2000);
  if (!v) return '';
  try {
    const url = new URL(v);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}

function isYes(value: string): boolean {
  return clean(value).toLowerCase() === 'yes';
}

export function todayInIST(now = new Date()): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
}

// Turns Sheet rows into centres. Hides closed rows; skips (and logs) rows that
// can't be placed. Rows whose open_to has passed are removed at response time.
export function normaliseRows(rows: Row[], label: string): Centre[] {
  const centres: Centre[] = [];
  rows.forEach((raw, idx) => {
    const sheetRow = idx + 2; // header is row 1
    const values = Object.values(raw).map((v) => clean(v));
    if (values.every((v) => v === '')) return; // blank line

    const city = toCitySlug(raw.city);
    const name = clean(raw.centre_name, 200);
    const address = clean(raw.address, 500);

    if (!city) {
      console.warn(`[warmth] ${label} row ${sheetRow}: unknown city "${clean(raw.city, 60)}", skipped`);
      return;
    }
    if (!name && !address) {
      console.warn(`[warmth] ${label} row ${sheetRow}: no centre_name or address, skipped`);
      return;
    }

    let status = clean(raw.status).toLowerCase() || 'active';
    if (!STATUSES.includes(status)) {
      console.warn(`[warmth] ${label} row ${sheetRow}: unknown status "${status}", treated as active`);
      status = 'active';
    }
    if (status === 'closed') return;

    // Google Maps "copy coordinates" gives "lat, lng" in one go; accept that
    // pasted into the lat column.
    let latRaw = raw.lat ?? '';
    let lngRaw = raw.lng ?? '';
    if (!clean(lngRaw) && latRaw.includes(',')) {
      [latRaw, lngRaw] = latRaw.split(',');
    }
    let lat = parseCoord(latRaw, -90, 90);
    let lng = parseCoord(lngRaw, -180, 180);
    if (lat === null || lng === null) {
      if (clean(latRaw) || clean(lngRaw)) {
        console.warn(`[warmth] ${label} row ${sheetRow}: invalid lat/lng, ignored`);
      }
      lat = null;
      lng = null;
    }

    const openFrom = parseDate(raw.open_from);
    const openTo = parseDate(raw.open_to);
    if ((clean(raw.open_from) && !openFrom) || (clean(raw.open_to) && !openTo)) {
      console.warn(`[warmth] ${label} row ${sheetRow}: dates must be YYYY-MM-DD, ignored the invalid one`);
    }

    const centre: Centre = {
      id: `${city}-${sheetRow}`,
      city,
      name,
      area: clean(raw.area, 120),
      address,
      landmark: clean(raw.landmark, 200),
      pincode: clean(raw.pincode, 12),
      lat,
      lng,
      mapUrl: safeHttpUrl(raw.map_url),
      openFrom,
      openTo,
      timings: clean(raw.timings, 120),
      acceptsPickup: isYes(raw.accepts_pickup),
      status: status as 'active' | 'full',
      notes: clean(raw.notes, 300),
    };

    if (isYes(raw.show_contact)) {
      const pocName = clean(raw.poc_name, 80);
      const pocPhone = clean(raw.poc_phone, 20);
      if (pocName) centre.pocName = pocName;
      if (pocPhone) centre.pocPhone = pocPhone;
    }

    centres.push(centre);
  });
  return centres;
}

async function fetchSheet(url: string): Promise<Dataset> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal, redirect: 'follow' });
    if (!response.ok) throw new Error(`Sheet responded ${response.status}`);
    const text = await response.text();
    if (text.length > MAX_CSV_BYTES) throw new Error('Sheet CSV is too large');
    if (/^\s*</.test(text)) {
      throw new Error('Sheet returned HTML, not CSV — is the tab published to the web as CSV?');
    }
    const rows = rowsToObjects(parseCsv(text));
    if (rows.length > 0 && !('city' in rows[0])) {
      throw new Error('Sheet has no "city" column in its header row');
    }
    return {
      centres: normaliseRows(rows, 'sheet'),
      updatedAt: new Date().toISOString(),
      source: 'sheet',
    };
  } finally {
    clearTimeout(timer);
  }
}

function loadFallback(): Dataset {
  // require() so Vercel bundles the JSON with the function.
  const sample = require('../../../public/warmth/centres.sample.json');
  const rows: Row[] = Array.isArray(sample?.rows) ? sample.rows : [];
  return {
    centres: normaliseRows(rows, 'fallback'),
    updatedAt: new Date().toISOString(),
    source: 'fallback',
  };
}

async function getDataset(): Promise<Dataset> {
  const url = (process.env.WARMTH_SHEET_CSV_URL || '').trim();
  if (!url) return loadFallback();
  if (!/^https:\/\//i.test(url)) {
    console.warn('[warmth] WARMTH_SHEET_CSV_URL must be an https URL; serving fallback');
    return loadFallback();
  }

  const now = Date.now();
  if (sheetCache && now - sheetCache.fetchedAt < CACHE_TTL_MS) return sheetCache.data;
  if (now - lastFailureAt < RETRY_AFTER_FAILURE_MS) {
    return sheetCache ? sheetCache.data : loadFallback();
  }

  if (!inflight) {
    inflight = fetchSheet(url)
      .then((data) => {
        sheetCache = { data, fetchedAt: Date.now() };
        lastFailureAt = 0;
        return data;
      })
      .finally(() => {
        inflight = null;
      });
  }

  try {
    return await inflight;
  } catch (error: any) {
    lastFailureAt = Date.now();
    // Prefer the last good copy of the Sheet over sample data.
    if (sheetCache) {
      console.warn('[warmth] Sheet fetch failed, serving last good copy:', error?.message);
      return sheetCache.data;
    }
    console.error('[warmth] Sheet fetch failed, serving fallback:', error?.message);
    return loadFallback();
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Public, read-only data: any origin may read it, and no credentials are involved.
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const data = await getDataset();
    const today = todayInIST();
    const centres = data.centres.filter((c) => !c.openTo || c.openTo >= today);

    res.setHeader(
      'Cache-Control',
      data.source === 'sheet'
        ? 'public, s-maxage=300, stale-while-revalidate=600'
        : // Don't let the CDN hold sample data for long once the Sheet is back.
          'public, s-maxage=60'
    );
    return res.status(200).json({ centres, updatedAt: data.updatedAt, source: data.source });
  } catch (error: any) {
    console.error('[warmth] centres handler error:', error);
    return res.status(500).json({ error: 'Could not load collection centres' });
  }
}
