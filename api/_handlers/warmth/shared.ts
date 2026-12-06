// Shared by the Project Warmth endpoints. Both talk to one Apps Script web app
// (source in apps-script/warmth/Code.gs), which is the only thing that can read
// or write the private Sheet. Setup is described in docs/WARMTH.md.

// Keep in step with `cities` in src/data/warmth.js and CITIES in Code.gs.
export const CITIES = new Map([
  ['chennai', 'Chennai'],
  ['bengaluru', 'Bengaluru'],
  ['mumbai', 'Mumbai'],
  ['hyderabad', 'Hyderabad'],
  ['chandigarh', 'Chandigarh'],
  ['kolkata', 'Kolkata'],
  ['delhi', 'Delhi'],
  ['lucknow', 'Lucknow'],
  ['patna', 'Patna'],
]);

const CITY_ALIASES = new Map([
  ['bangalore', 'bengaluru'],
  ['new delhi', 'delhi'],
]);

// One line of plain text.
export function clean(value: unknown, max = 500): string {
  if (value === undefined || value === null) return '';
  return String(value).replace(/\s+/g, ' ').trim().slice(0, max);
}

export function toCitySlug(value: unknown): string | null {
  const key = clean(value).toLowerCase();
  return CITIES.has(key) ? key : CITY_ALIASES.get(key) || null;
}

// Returns YYYY-MM-DD, or '' when the value isn't a real calendar date.
export function parseDate(value: unknown): string {
  const m = clean(value).replace(/\//g, '-').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return '';
  const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso ? '' : iso;
}

export function parseCoord(value: unknown, limit: number): number | null {
  const v = clean(value);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}

export function todayInIST(now = new Date()): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
}

// Server-only: the URL must never reach the browser.
export function getScriptUrl(): string | null {
  const url = (process.env.WARMTH_APPS_SCRIPT_URL || '').trim();
  if (!url) return null;
  if (!/^https:\/\//i.test(url)) {
    console.error('[warmth] WARMTH_APPS_SCRIPT_URL must be an https URL');
    return null;
  }
  return url;
}

// Calls the web app and unwraps its { success, data, error } reply.
export async function callScript(url: string, timeoutMs: number, payload?: unknown): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Apps Script answers through a redirect, which fetch follows.
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      ...(payload === undefined
        ? {}
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          }),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Apps Script responded ${response.status}`);
    let body: any;
    try {
      body = JSON.parse(text);
    } catch {
      // Google sends a sign-in or error page when access isn't set to "Anyone".
      throw new Error('Apps Script sent a web page instead of data. Is its access set to "Anyone"?');
    }
    if (!body?.success) throw new Error(`Apps Script error: ${body?.error || 'unknown'}`);
    return body.data;
  } finally {
    clearTimeout(timer);
  }
}
