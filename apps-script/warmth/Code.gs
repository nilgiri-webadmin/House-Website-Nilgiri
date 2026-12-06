/**
 * Project Warmth: the bridge between the website and the private "Centres" Sheet.
 *
 *   POST  saves an offer to host a collection centre as a new row, marked Pending,
 *         and emails the reviewers.
 *   GET   returns only the rows a reviewer has marked Approved.
 *
 * This is a copy for reference. The live code is in the Sheet owner's Apps
 * Script project ("Project Warmth bridge" at script.google.com), and has to be
 * pasted and redeployed there after a change. Setup steps are in docs/WARMTH.md.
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

  var rowNumber;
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
    rowNumber = table.sheet.getLastRow() + 1;
    table.sheet
      .getRange(rowNumber, 1, 1, values.length)
      .setNumberFormat('@') // plain text, so Sheets doesn't turn values into dates or numbers
      .setValues([values]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  // The offer is already saved, so a failed email must not look like a failed form.
  try {
    sendAlert_(offer, rowNumber);
  } catch (error) {
    console.error(error);
  }
  return { saved: true };
}

// Goes to the person who deployed this script, or to the addresses in the script
// property ALERT_EMAILS, separated by commas. Leaves out the host's name, phone and
// address, which stay in the Sheet.
function sendAlert_(offer, rowNumber) {
  var spreadsheet = spreadsheet_();
  var link = spreadsheet.getUrl() + '#gid=' + spreadsheet.getSheetByName(TAB_NAME).getSheetId() +
    '&range=A' + rowNumber;
  MailApp.sendEmail({
    to: PropertiesService.getScriptProperties().getProperty('ALERT_EMAILS') ||
      Session.getEffectiveUser().getEmail(),
    subject: 'Project Warmth: new centre offer in ' + offer.city,
    name: 'Project Warmth',
    body: [
      'Someone has offered to host a collection centre.',
      '',
      'Centre: ' + offer.centre_name,
      'Type: ' + (offer.place_type || 'Not given'),
      'Area: ' + (offer.area ? offer.area + ', ' : '') + offer.city,
      'Open: ' + (offer.open_from || '?') + ' to ' + (offer.open_to || '?'),
      '',
      'It stays off the website until you set Approval to Approved. Review it in row ' + rowNumber + ':',
      link
    ].join('\n')
  });
}

// Run this from the Apps Script editor to allow sending email and check that it arrives.
function sendTestAlert() {
  sendAlert_({ city: 'Kolkata', centre_name: 'Test alert, not a real offer', place_type: 'Other' }, 1);
}

// Reads the tab by header name, so columns can be reordered or added freely.
function readTable_() {
  var spreadsheet = spreadsheet_();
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

// The Sheet this script is attached to. If it was created on its own at
// script.google.com instead (Extensions > Apps Script can fail when several
// Google accounts are signed in), set the Sheet's ID as the script property
// SHEET_ID under Project Settings > Script Properties.
function spreadsheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  var spreadsheet = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error('No Sheet: set the SHEET_ID script property');
  return spreadsheet;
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
