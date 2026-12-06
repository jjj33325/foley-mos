/**
 * MOS result collector + Table 9 summary — Google Apps Script bound to a Google Sheet.
 *
 * Setup (once): see README "결과 수집".  After editing this file:
 *   Deploy → Manage deployments → ✎ Edit → Version: New version → Deploy  (the /exec URL stays the same)
 *
 * Sheets this script maintains
 *   <TEST_ID>  raw rows, one per rated clip (every submission is appended; nothing is overwritten)
 *   Table9     mean ± 95 % CI per system × Eval group × axis, rebuilt after every submission
 *              and from the menu "MOS → Table 9 갱신"
 */
const TEST_ID = "foley-tta-mos-v4";          // must equal TEST_ID in config.js
const SYSTEMS = [                             // folder name → row label of Table 9, in table order
  ["Original",  "Ground truth"],
  ["AudioLDM2", "AudioLDM 2"],
  ["MMAudio",   "MMAudio"],
  ["MeanAudio", "MeanAudio, in-domain"],
  ["TangoFlux", "TangoFlux, in-domain"],
  ["SB-CFM",    "SB-CFM (ours)"]
];
const GROUPS = ["Eval1", "Eval2"];
const AXES = ["OVL", "REL"];
const N_ITEMS = 7;
const REFERENCE = "Original";                // listened to as reference, not rated → "–" in Table 9
// a session counts only if every item × rated system (7 × 5 = 35) has both ratings
const MAX_ROWS = 3000;

/* ------------------------------------------------------------------ web app */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.test_id !== TEST_ID) throw new Error("unknown test_id: " + d.test_id);
    if (!Array.isArray(d.rows) || !d.rows.length || d.rows.length > MAX_ROWS) throw new Error("bad rows");
    const header = ["received_at"].concat(d.columns);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(TEST_ID) || ss.insertSheet(TEST_ID);
    if (sh.getLastRow() === 0) { sh.appendRow(header); sh.setFrozenRows(1); }
    const now = new Date().toISOString();
    const rows = d.rows.map(function (r) {
      if (r.length !== d.columns.length) throw new Error("row width mismatch");
      return [now].concat(r);
    });
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, header.length).setValues(rows);
    try { updateTable9(); } catch (err) { console.error(err); }   // never lose a submission over the summary
    return json_({ ok: true, n: rows.length });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
function doGet() { return json_({ ok: true, status: "alive", test_id: TEST_ID }); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function onOpen() {
  SpreadsheetApp.getUi().createMenu("MOS").addItem("Table 9 갱신", "updateTable9").addToUi();
}

/* ------------------------------------------------------------------ summary */
function updateTable9() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const raw = ss.getSheetByName(TEST_ID);
  if (!raw || raw.getLastRow() < 2) return;
  const values = raw.getDataRange().getValues();
  const out = summarize(values[0], values.slice(1), new Date().toISOString());
  const sh = ss.getSheetByName("Table9") || ss.insertSheet("Table9");
  sh.clear();
  const w = Math.max.apply(null, out.map(function (r) { return r.length; }));
  const grid = out.map(function (r) { return r.concat(Array(w - r.length).fill("")); });
  sh.getRange(1, 1, grid.length, w).setValues(grid);
  sh.getRange(1, 1).setFontWeight("bold");
  sh.autoResizeColumns(1, w);
}

/** Pure function (no Apps Script services) so it can be unit-tested outside Google. */
function summarize(header, rows, stamp) {
  const c = {};
  header.forEach(function (h, i) { c[h] = i; });
  // 1) test phase only; 2) a resubmission replaces earlier rows of the same session/item/system
  const last = {};
  rows.forEach(function (r) {
    if (String(r[c.phase]) !== "test") return;
    last[[r[c.session_id], r[c.rid], r[c.sid]].join("|")] = r;
  });
  const dedup = Object.keys(last).map(function (k) { return last[k]; });
  // 3) complete sessions only (every item × system rated on both axes)
  const per = {};
  dedup.forEach(function (r) {
    const ok = AXES.every(function (a) { return r[c[a]] !== "" && r[c[a]] !== null; });
    if (ok) per[r[c.session_id]] = (per[r[c.session_id]] || 0) + 1;
  });
  const need = N_ITEMS * SYSTEMS.filter(function (s) { return s[0] !== REFERENCE; }).length;
  const done = {};
  Object.keys(per).forEach(function (s) { if (per[s] >= need) done[s] = true; });
  const nDone = Object.keys(done).length, nAll = Object.keys(per).length;
  const use = dedup.filter(function (r) { return done[r[c.session_id]]; });

  const cell = {};
  GROUPS.forEach(function (g) { SYSTEMS.forEach(function (s) { AXES.forEach(function (a) {
    const x = use.filter(function (r) { return r[c.eval_group] === g && r[c.sid] === s[0]; })
                 .map(function (r) { return Number(r[c[a]]); });
    cell[[g, s[0], a].join("|")] = stats(x);
  }); }); });

  const fmt = function (st) { return st.n ? st.mean.toFixed(2) + " ± " + st.ci.toFixed(2) : "–"; };
  const tex = function (st) { return st.n ? st.mean.toFixed(2) + " $\\pm$ " + st.ci.toFixed(2) : "--"; };
  const out = [];
  out.push(["Table 9 — mean ± 95% CI (t-interval over ratings)", "", "", "", ""]);
  out.push(["Listeners (complete sessions)", nDone, "", "incomplete / in progress", nAll - nDone]);
  out.push(["Updated", stamp]);
  out.push([]);
  out.push(["System", "Eval1 OVL", "Eval1 REL", "Eval2 OVL", "Eval2 REL"]);
  SYSTEMS.forEach(function (s) {
    out.push([s[1]].concat([].concat.apply([], GROUPS.map(function (g) {
      return AXES.map(function (a) { return fmt(cell[[g, s[0], a].join("|")]); }); }))));
  });
  out.push([]);
  out.push(["LaTeX rows"]);
  SYSTEMS.forEach(function (s) {
    out.push([s[1] + " & " + [].concat.apply([], GROUPS.map(function (g) {
      return AXES.map(function (a) { return tex(cell[[g, s[0], a].join("|")]); }); })).join(" & ") + " \\\\"]);
  });
  out.push([]);
  out.push(["Detail", "group", "axis", "N ratings", "mean", "SD", "95% CI half-width"]);
  GROUPS.forEach(function (g) { SYSTEMS.forEach(function (s) { AXES.forEach(function (a) {
    const st = cell[[g, s[0], a].join("|")];
    out.push([s[1], g, a, st.n, round_(st.mean), round_(st.sd), round_(st.ci)]);
  }); }); });
  return out;
}

function stats(x) {
  const n = x.length;
  if (!n) return { n: 0, mean: NaN, sd: NaN, ci: NaN };
  const m = x.reduce(function (a, b) { return a + b; }, 0) / n;
  if (n < 2) return { n: n, mean: m, sd: NaN, ci: NaN };
  const sd = Math.sqrt(x.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / (n - 1));
  return { n: n, mean: m, sd: sd, ci: tq975_(n - 1) * sd / Math.sqrt(n) };
}
/** 97.5 % quantile of Student's t (Cornish–Fisher expansion; error < 0.002 for df ≥ 5). */
function tq975_(df) {
  const z = 1.959963985, z3 = z * z * z, z5 = z3 * z * z, z7 = z5 * z * z;
  return z + (z3 + z) / (4 * df) + (5 * z5 + 16 * z3 + 3 * z) / (96 * df * df)
           + (3 * z7 + 19 * z5 + 17 * z3 - 15 * z) / (384 * df * df * df);
}
function round_(v) { return isFinite(v) ? Math.round(v * 1000) / 1000 : ""; }

if (typeof module !== "undefined") module.exports = { summarize: summarize, stats: stats, tq975_: tq975_ };
