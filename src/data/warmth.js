// Project Warmth — everything the team may change without touching components.
// Centres themselves live in a private Google Sheet (see docs/WARMTH.md), not here.

export const warmth = {
  // Set to false after the drive to hide the navbar item and the home-page banner.
  promote: true,

  title: 'Project Warmth',
  tagline: 'A Nilgiri × Sahara initiative, in association with Bhumi',
  intro:
    'Give your old winter clothes a second winter. Drop them at a collection centre in your city, or ask a volunteer to pick them up, and Bhumi will pass them on to people who need them.',

  // Missing image files fall back to a text badge.
  logo: { src: '/warmth/warmth-logo.png', alt: 'Project Warmth logo' },
  partners: [
    { name: 'Nilgiri', role: 'House', logo: '/nilgiri.webp' },
    { name: 'Sahara', role: 'Welfare Society', logo: '/warmth/sahara-logo.png' },
    { name: 'Bhumi', role: 'NGO partner', logo: '/warmth/bhumi-logo.png' },
  ],

  // YYYY-MM-DD. Still tentative: change here and every page follows.
  dates: {
    examCentreCollectionFrom: '2026-12-05',
    cityCollectionFrom: '2026-12-06',
    collectionUntil: '2026-12-12',
    tentative: true,
  },

  donate: {
    items: ['Jackets', 'Sweaters', 'Caps', 'Mufflers', 'Blankets'],
    conditions: [
      'Washed and clean',
      'Wearable: no big tears, broken zips or missing buttons',
      'Dry, with no damp or mould',
      'Packed in a bag if you can',
    ],
  },

  // Lets people offer their home or society as a centre at /warmth/host.
  // Set to false to stop taking offers; approved centres stay listed.
  acceptHosts: true,

  // Google Form for home pickup requests. Leave empty to hide the pickup section.
  pickupFormUrl: '',

  shareMessage:
    'Donate your old winter clothes with Project Warmth. Find a collection centre near you:',

  // slug is the URL (/warmth/<slug>) and must match the Sheet's city column.
  // lat/lng is the approximate city centre, used to pick the nearest city.
  // Adding a city? Also add it to api/_handlers/warmth/shared.ts, to the Apps Script
  // (apps-script/warmth/Code.gs) and to the Sheet's City dropdown.
  cities: [
    { slug: 'chennai', name: 'Chennai', lat: 13.0827, lng: 80.2707 },
    { slug: 'bengaluru', name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
    { slug: 'mumbai', name: 'Mumbai', lat: 19.076, lng: 72.8777 },
    { slug: 'hyderabad', name: 'Hyderabad', lat: 17.385, lng: 78.4867 },
    { slug: 'chandigarh', name: 'Chandigarh', lat: 30.7333, lng: 76.7794 },
    { slug: 'kolkata', name: 'Kolkata', lat: 22.5726, lng: 88.3639 },
    { slug: 'delhi', name: 'Delhi', lat: 28.6139, lng: 77.209 },
    { slug: 'lucknow', name: 'Lucknow', lat: 26.8467, lng: 80.9462 },
    { slug: 'patna', name: 'Patna', lat: 25.5941, lng: 85.1376 },
  ],

  // Extra spellings accepted in the URL, e.g. /warmth/bangalore.
  cityAliases: { bangalore: 'bengaluru', 'new-delhi': 'delhi', 'new delhi': 'delhi' },
};
