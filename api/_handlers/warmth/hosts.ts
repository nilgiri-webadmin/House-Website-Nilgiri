// POST /api/warmth/hosts: someone offers their home, society or other place as
// a collection centre. The offer becomes a Pending row in the private Sheet and
// is listed on the site only after a reviewer approves it.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { CITIES, callScript, clean, getScriptUrl, parseCoord, parseDate, toCitySlug, todayInIST } from './shared';

const SAVE_TIMEOUT_MS = 25000;

// Slows down repeated submissions. Each server instance counts on its own, so
// this is a speed bump; the approval step is what keeps junk off the site.
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const recent = new Map<string, number[]>();

const PLACE_TYPES = new Map([
  ['home', 'Home'],
  ['society', 'Housing society'],
  ['other', 'Other'],
]);

// Field: [longest value accepted, message when it is missing ('' if optional)]
const TEXT_FIELDS: Record<string, [number, string]> = {
  centreName: [120, 'Give the place a name donors will recognise.'],
  area: [100, 'Enter the area or neighbourhood.'],
  address: [300, 'Enter the address.'],
  landmark: [150, ''],
  timings: [80, 'Say when donors can come, for example 10 am – 6 pm.'],
  contactName: [80, 'Enter your name.'],
  notes: [300, ''],
};

function tooMany(ip: string): boolean {
  const now = Date.now();
  const times = (recent.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  const blocked = times.length >= RATE_LIMIT;
  if (!blocked) times.push(now);
  recent.set(ip, times);
  if (recent.size > 1000) {
    for (const [key, list] of recent) {
      if (list.every((t) => now - t >= RATE_WINDOW_MS)) recent.delete(key);
    }
  }
  return blocked;
}

// Accepts 98765 43210, 098765 43210 and +91 98765 43210. Returns ten digits or ''.
function toMobile(value: unknown): string {
  const digits = clean(value, 30).replace(/\D/g, '').replace(/^(?:91(?=\d{10}$)|0(?=\d{10}$))/, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : '';
}

function validate(body: Record<string, unknown>) {
  const fields: Record<string, string> = {};
  const text: Record<string, string> = {};

  for (const [key, [max, missing]] of Object.entries(TEXT_FIELDS)) {
    const value = clean(body[key], max + 1);
    if (!value && missing) fields[key] = missing;
    else if (value.length > max) fields[key] = `Keep this under ${max} characters.`;
    text[key] = value;
  }

  const city = toCitySlug(body.city);
  if (!city) fields.city = 'Choose a city.';

  const placeType = PLACE_TYPES.get(clean(body.placeType));
  if (!placeType) fields.placeType = 'Choose the kind of place.';

  const pincode = clean(body.pincode).replace(/\s/g, '');
  if (!/^[1-9]\d{5}$/.test(pincode)) fields.pincode = 'Enter the 6-digit pincode.';

  const phone = toMobile(body.contactPhone);
  if (!phone) fields.contactPhone = 'Enter a 10-digit Indian mobile number.';

  const openFrom = parseDate(body.openFrom);
  const openTo = parseDate(body.openTo);
  if (!openFrom) fields.openFrom = 'Choose the first day.';
  if (!openTo) fields.openTo = 'Choose the last day.';
  else if (openTo < todayInIST()) fields.openTo = 'The last day has already passed.';
  else if (openFrom && openTo < openFrom) fields.openTo = 'The last day must be on or after the first day.';

  if (body.consent !== true) fields.consent = 'We need your agreement to list the place.';

  const lat = parseCoord(body.lat, 90);
  const lng = parseCoord(body.lng, 180);
  const hasCoords = lat !== null && lng !== null;

  return {
    fields,
    offer: {
      city: city ? CITIES.get(city) : '',
      place_type: placeType,
      centre_name: text.centreName,
      area: text.area,
      address: text.address,
      landmark: text.landmark,
      pincode,
      open_from: openFrom,
      open_to: openTo,
      timings: text.timings,
      contact_name: text.contactName,
      contact_phone: phone,
      show_contact: body.showContact === true ? 'Yes' : 'No',
      notes: text.notes,
      lat: hasCoords ? lat.toFixed(6) : '',
      lng: hasCoords ? lng.toFixed(6) : '',
      consent: true,
    },
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Invalid form data' });
  }

  // A field people can't see. Bots fill it in; let them think it worked.
  if (clean(body.website)) return res.status(200).json({ success: true });

  const { fields, offer } = validate(body);
  if (Object.keys(fields).length > 0) {
    return res.status(400).json({ error: 'Please check the highlighted fields.', fields });
  }

  const url = getScriptUrl();
  if (!url) {
    console.error('[warmth] WARMTH_APPS_SCRIPT_URL is not set, so an offer to host could not be saved');
    return res.status(503).json({ error: "We can't take offers just yet. Please try again later." });
  }

  const ip = clean(String(req.headers['x-forwarded-for'] || '').split(',')[0], 60) || 'unknown';
  if (tooMany(ip)) {
    return res.status(429).json({ error: 'Too many submissions from your connection. Please try again in 10 minutes.' });
  }

  try {
    await callScript(url, SAVE_TIMEOUT_MS, offer);
    return res.status(200).json({ success: true });
  } catch (error: any) {
    // The message never contains the person's details.
    console.error('[warmth] could not save an offer to host:', error?.message);
    return res.status(502).json({
      error: "We couldn't confirm that your offer was saved. Please send it again; it won't be added twice.",
    });
  }
}
