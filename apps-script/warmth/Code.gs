/**
 * Project Warmth: the bridge between the website and the private "Centres" Sheet.
 *
 *   POST  saves an offer to host a collection centre as a new row, marked Pending.
 *   GET   returns only the rows a reviewer has marked Approved.
 *
 * This is a copy for reference. The live code is in the Sheet itself, under
 * Extensions > Apps Script, and has to be pasted and redeployed there after a
 * change. Setup steps are in docs/WARMTH.md.
 *
 * Deploy as a web app that executes as you, with access for anyone. The Sheet
 * stays private: pending and rejected rows, review notes, and contact details
 * without consent never leave this script.
 */

var TAB_NAME = 'Centres';

// Must match the City dropdown in the Sheet and CITIES in api/_handlers/warmth/shared.ts.
var CITIES = [
  'Chennai', 'Bengaluru', 'Mumbai', 'Hyderabad', 'Chandigarh', 'Kolkata', 'Delhi', 'Lucknow', 'Patna'
];

// What the website may send, and the longest value kept for each.
var SUBMITTED_FIELDS = {
  city: 40, centre_name: 120, place_type: 40, area: 100, address: 300, landmark: 150,
  pincode: 6, open_from: 10, open_to: 10, timings: 80, contact_name: 80, contact_phone: 10,
  show_contact: 3, notes: 300, lat: 20, lng: 20
};
var REQUIRED_FIELDS = ['city', 'centre_name', 'address', 'contact_name', 'contact_phone'];

// What the website may read from an approved row.
var PUBLIC_FIELDS = [
  'id', 'city', 'centre_name', 'area', 'address', 'landmark', 'pincode', 'open_from', 'open_to',
  'timings', 'notes', 'status', 'lat', 'lng', 'map_link', 'accepts_pickup'
];

function doGet() {
  return reply_(function () {
    return { centres: approvedCentres_() };
  });
}

function doPost(e) {
  return reply_(function () {
    return saveOffer_(JSON.parse((e && e.postData && e.postData.contents) || '{}'));
  });
}

function approvedCentres_() {
  var table = readTable_();
  return table.rows
    .filter(function (row) { return row.approval.toLowerCase() === 'approved'; })
    .map(function (row) {
      var centre = {};
      PUBLIC_FIELDS.forEach(function (key) { centre[key] = row[key] || ''; });
      if ((row.show_contact || '').toLowerCase() === 'yes') {
        centre.contact_name = row.contact_name || '';
        centre.contact_phone = row.contact_phone || '';
      }
      return centre;
    });
}

function saveOffer_(input) {
  var offer = {};
  Object.keys(SUBMITTED_FIELDS).forEach(function (key) {
    offer[key] = plainText_(input[key], SUBMITTED_FIELDS[key]);
  });

  REQUIRED_FIELDS.forEach(function (key) {
    if (!offer[key]) throw new Error('Missing ' + key);
  });
  if (CITIES.indexOf(offer.city) === -1) throw new Error('Unknown city');
  if (!/^[6-9]\d{9}$/.test(offer.contact_phone)) throw new Error('Invalid contact_phone');
  if (input.consent !== true) throw new Error('Missing consent');
  offer.show_contact = offer.show_contact === 'Yes' ? 'Yes' : 'No';

  // One at a time, so two people submitting together can't write to the same row.
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var table = readTable_();

    // Someone retrying after a slow connection shouldn't appear twice.
    var alreadySaved = table.rows.some(function (row) {
      return row.approval.toLowerCase() !== 'rejected' &&
        row.contact_phone === offer.contact_phone &&
        (row.address || '').toLowerCase() === offer.address.toLowerCase();
    });
    if (alreadySaved) return { saved: false, duplicate: true };

    offer.approval = 'Pending';
    offer.status = 'Active';
    offer.submitted_at = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm');
    offer.id = Utilities.getUuid().slice(0, 8);

    var values = table.keys.map(function (key) { return offer[key] || ''; });
    table.sheet
      .getRange(table.sheet.getLastRow() + 1, 1, 1, values.length)
      .setNumberFormat('@') // plain text, so Sheets doesn't turn values into dates or numbers
      .setValues([values]);
    SpreadsheetApp.flush();
    return { saved: true };
  } finally {
    lock.releaseLock();
  }
}

// Reads the tab by header name, so columns can be reordered or added freely.
function readTable_() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = spreadsheet.getSheetByName(TAB_NAME);
  if (!sheet) throw new Error('The Sheet has no "' + TAB_NAME + '" tab');

  var timeZone = spreadsheet.getSpreadsheetTimeZone();
  var values = sheet.getDataRange().getValues();
  var keys = values[0].map(function (header) {
    return String(header).trim().toLowerCase().replace(/\s+/g, '_');
  });
  Object.keys(SUBMITTED_FIELDS).concat(['approval', 'submitted_at', 'status', 'id']).forEach(function (key) {
    if (keys.indexOf(key) === -1) throw new Error('The Sheet has no "' + key + '" column');
  });

  var rows = values.slice(1).map(function (cells) {
    var row = {};
    keys.forEach(function (key, i) {
      var cell = cells[i];
      row[key] = cell instanceof Date
        ? Utilities.formatDate(cell, timeZone, 'yyyy-MM-dd')
        : String(cell).trim();
    });
    return row;
  });
  return { sheet: sheet, keys: keys, rows: rows };
}

// One line of text that Sheets can't read as a formula.
function plainText_(value, maxLength) {
  if (value === undefined || value === null) return '';
  return String(value).replace(/\s+/g, ' ').replace(/^[\s=+\-@']+/, '').trim().slice(0, maxLength);
}

function reply_(work) {
  var body;
  try {
    body = { success: true, data: work() };
  } catch (error) {
    console.error(error);
    body = { success: false, error: String((error && error.message) || error) };
  }
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
