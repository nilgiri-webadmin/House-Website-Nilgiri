# Project Warmth: adding collection centres

This guide is for city coordinators. You add centres to the Google Sheet, and the website shows them. You don't need a website login.

- All cities: https://house-website-nilgiri.vercel.app/warmth
- Your city's page: `https://house-website-nilgiri.vercel.app/warmth/<city>`. For example, Kolkata is `/warmth/kolkata` and Bengaluru is `/warmth/bengaluru`.

## How to add a centre

Add one row per centre to the **Centres** tab. Don't change the header row (row 1) or the column order.

| Column | What to put in it | Required? |
|---|---|---|
| `city` | One of: Chennai, Bengaluru (or Bangalore), Mumbai, Hyderabad, Chandigarh, Kolkata, Delhi (or New Delhi), Lucknow, Patna | Yes |
| `centre_name` | Name people will recognise, e.g. "Salt Lake Community Hall" | Yes, or fill in `address` |
| `area` | Neighbourhood, e.g. "Salt Lake Sector 1" | |
| `address` | Full address | Yes, or fill in `centre_name` |
| `landmark` | e.g. "Opposite City Centre mall" | |
| `pincode` | e.g. 700064 | |
| `lat` | Latitude, e.g. 22.5868 (see below) | Recommended |
| `lng` | Longitude, e.g. 88.4171 | Recommended |
| `map_url` | A Google Maps link to the place, starting with `https://` | |
| `open_from` | First day open, written as **YYYY-MM-DD**, e.g. 2026-12-06 | |
| `open_to` | Last day open, e.g. 2026-12-12. The centre disappears from the site the day after this. | |
| `timings` | e.g. "10 am – 6 pm" | |
| `poc_name` | Contact person's name | |
| `poc_phone` | Contact person's phone, e.g. +91 98xxx xxxxx | |
| `show_contact` | `yes` to show the name and phone on the website. Anything else hides them. | |
| `accepts_pickup` | `yes` if volunteers here can collect from donors' homes | |
| `status` | `active` (default if empty), `full` (shown with a "Full" badge), or `closed` (hidden) | |
| `notes` | One short line for donors, e.g. "Use the side gate" | |

**Example row:**

| city | centre_name | area | address | landmark | pincode | lat | lng | map_url | open_from | open_to | timings | poc_name | poc_phone | show_contact | accepts_pickup | status | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Kolkata | Salt Lake Community Hall | Salt Lake Sector 1 | BD Block, Sector 1, Salt Lake | Opposite City Centre mall | 700064 | 22.5868 | 88.4171 | | 2026-12-06 | 2026-12-12 | 10 am – 6 pm | Asha | +91 98xxx xxxxx | yes | yes | active | Bring clothes in a bag |

Tips:

- **Dates:** to stop Google Sheets changing how dates look, select the `open_from` and `open_to` columns and choose Format → Number → Plain text. Then type dates like 2026-12-06.
- **Closing a centre:** set `status` to `closed` rather than deleting the row, so others can see what happened.
- **Rows that don't show:** a row is skipped if its city isn't one of the nine above, or if it has neither a name nor an address.

## Getting lat and lng from Google Maps

These let the site show "≈ 2 km away" and sort centres by distance.

- **On a phone:** open Google Maps, then press and hold on the exact spot until a red pin drops. The coordinates appear in the search box at the top, e.g. `22.5868, 88.4171`. Tap them to copy.
- **On a computer:** right-click the spot in Google Maps. The first line of the menu is the coordinates; click it to copy.

Paste the first number into `lat` and the second into `lng`. If you paste both into `lat`, that works too.

## Contact details need consent

Set `show_contact` to `yes` **only if that person has agreed** to have their name and phone number shown on a public website. If you haven't asked, leave it blank. The website then never sends their details to visitors.

The Sheet itself is still visible to anyone who has its published link, phone numbers included. So **don't share the published link**: only the web team needs it. Don't put anyone's personal details in the Sheet unless they're needed.

## When changes appear

Your edits usually appear on the website **within 5–10 minutes**. Google takes a few minutes to update the published copy, and the website re-reads it every 5 minutes. If a change hasn't appeared after 15 minutes, check the row against the tips above, then ask the web team.

## Publishing the Sheet (one time, by whoever owns it)

1. Open the Sheet and go to **File → Share → Publish to web**.
2. Under **Link**, change "Entire document" to **only the Centres tab**.
3. Change "Web page" to **Comma-separated values (.csv)**.
4. Under "Published content and settings", make sure **Automatically republish when changes are made** is ticked.
5. Click **Publish**, copy the link, and send it privately to the web team.

**Never publish a tab with pickup requesters' details.** Requests come in through a Google Form. Keep its responses in a **separate spreadsheet**, not in this one. If they must live in this spreadsheet, check in step 2 that only the Centres tab is selected. "Entire document" would put every requester's name, address and phone number on the public link.

---

### For the web team

- Set `WARMTH_SHEET_CSV_URL` in Vercel (Production and Preview) to the published CSV link, then redeploy. Without it, the site shows a few clearly marked sample centres from `public/warmth/centres.sample.json`.
- Dates, partners, donation rules, the pickup form link and the city list live in `src/data/warmth.js`. Adding a city also means adding its slug to `CITY_SLUGS` in `api/_handlers/warmth/centres.ts`.
- Logos go in `public/warmth/` as `warmth-logo.png`, `sahara-logo.png` and `bhumi-logo.png`. Until they're added, the site shows text placeholders.
- After the drive, set `promote: false` in `src/data/warmth.js` to remove the navbar link and the home-page banner.
