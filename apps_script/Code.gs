/**
 * MOS result collector — Google Apps Script web app bound to a Google Sheet.
 *
 * Setup (once):
 *  1. Create an empty Google Sheet → Extensions → Apps Script → paste this file → Save.
 *  2. Deploy → New deployment → type "Web app"
 *       Execute as: Me          Who has access: Anyone
 *  3. Copy the URL ending in /exec into APPS_SCRIPT_URL in config.js.
 *  After any edit here: Deploy → Manage deployments → Edit → Version: New version (the URL stays the same).
 *
 * Each submission appends one row per rated clip to a sheet named after test_id.
 * Resubmissions append again; tools/analyze_mos.py keeps the last row per (session, page, clip).
 */
const ALLOWED_TEST_IDS = ["foley-tta-mos-v2"];   // keep in sync with TEST_ID in config.js
const MAX_ROWS = 3000;

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (ALLOWED_TEST_IDS.indexOf(d.test_id) < 0) throw new Error("unknown test_id");
    if (!Array.isArray(d.rows) || !d.rows.length || d.rows.length > MAX_ROWS) throw new Error("bad rows");
    const header = ["received_at"].concat(d.columns);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(d.test_id) || ss.insertSheet(d.test_id);
    if (sh.getLastRow() === 0) sh.appendRow(header);
    const now = new Date().toISOString();
    const rows = d.rows.map(function (r) {
      if (r.length !== d.columns.length) throw new Error("row width mismatch");
      return [now].concat(r);
    });
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, header.length).setValues(rows);
    return json_({ ok: true, n: rows.length });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return json_({ ok: true, status: "alive" });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
