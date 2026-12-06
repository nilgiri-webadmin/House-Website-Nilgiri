# Project Warmth: approving collection centres

This guide is for the people who review centres. Anyone can offer their home, housing society or another place at https://house-website-nilgiri.vercel.app/warmth/host. Each offer becomes a row in a private Google Sheet, and the website lists only the rows you approve. You don't need a website login.

## Reviewing an offer

1. Open the **Centres** tab. New offers are at the bottom, marked **Pending**.
2. Call the contact person to confirm the place, dates and hours.
3. Fix any typos in the row.
4. Set **Approval** to **Approved** or **Rejected**.

An approved centre appears on its city's page in about 1–3 minutes. To take it down, change **Approval** back to Pending or Rejected. This takes about the same time.

## The columns

| Column | What it means |
|---|---|
| Approval | Pending, Approved or Rejected. Only Approved rows are on the website. |
| Submitted at | When the offer came in (Indian time). |
| City | One of the nine cities in the dropdown. |
| Centre name, Area, Address, Landmark, Pincode | Shown on the website. |
| Place type | Home, Housing society or Other. Not shown. |
| Open from, Open to | Written as YYYY-MM-DD, such as 2026-12-06. A centre disappears the day after its last day. |
| Timings, Notes | Shown on the website. |
| Contact name, Contact phone | Shown only if **Show contact** is Yes. |
| Show contact | Yes if this person agreed to have their name and number on the public website. **Don't change No to Yes without asking them.** |
| Status | For approved centres. Active is open, Full adds a "Full" badge, and Closed hides the centre. |
| Lat, Lng | The exact location, used for distances. See below. |
| Map link | A Google Maps link for the Directions button. Optional. |
| Accepts pickup | Yes adds an "Accepts pickup requests" badge. Optional. |
| Review notes | For the team. Never shown. |
| ID | Filled in by the form. Leave it alone. |

You can move columns or add your own, but don't rename these headers.

**Adding a centre yourself:** type a new row with at least a city, name and address, and set Approval to Approved.

**Finding Lat and Lng:** in Google Maps, right-click the spot on a computer, or press and hold it on a phone. Copy the two numbers, such as `22.5868, 88.4171`. The first is Lat and the second is Lng.

## Keeping people's details safe

The Sheet holds home addresses and phone numbers, including those of people you haven't approved.

- Share it only with reviewers, by email address. Under **Share → General access**, it must say **Restricted**. With "Anyone with the link", strangers could read it or approve themselves.
- Never use **File → Share → Publish to web** on it.
- Delete the rows when the drive is over.

---

## For the web team

The website talks to the Sheet through a Google Apps Script web app. The script runs as the person who deploys it, so the Sheet can stay restricted. It returns approved rows only.

### First-time setup

1. Open the Sheet as its owner and go to **Extensions → Apps Script**.
2. Replace everything in `Code.gs` with [apps-script/warmth/Code.gs](../apps-script/warmth/Code.gs), and save.
3. Click **Deploy → New deployment** and choose the type **Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone**. It must not be "Anyone with Google account".
4. Click **Deploy**, allow access when asked, and copy the **Web app URL** ending in `/exec`.
5. In Vercel, add it as `WARMTH_APPS_SCRIPT_URL` for Production and Preview, then redeploy.
6. Open `/api/warmth/centres` on the site. It should say `"source":"sheet"`. If it says `"none"`, the variable isn't set for that deployment.

After changing the script, use **Deploy → Manage deployments → Edit → New version**. This keeps the same URL.

### Other settings

- Dates, partners, donation rules and the city list are in `src/data/warmth.js`. Adding a city also means adding it to `api/_handlers/warmth/shared.ts`, to the script, and to the Sheet's City dropdown.
- Logos go in `public/warmth/` as `warmth-logo.png`, `sahara-logo.png` and `bhumi-logo.png`. Missing ones show a placeholder.
- To stop taking offers, set `acceptHosts: false` in `src/data/warmth.js`. Approved centres stay listed.
- After the drive, also set `promote: false` there to remove the navbar link and home-page banner.
