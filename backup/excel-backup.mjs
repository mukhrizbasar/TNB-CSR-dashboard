// Excel backup: copies every dashboard record from Firestore into one .xlsx
// file in Google Drive, one sheet per programme. Run by
// .github/workflows/excel-backup.yml every 15 minutes. Setup: EXCEL-BACKUP.md.
//
// Needs two settings (GitHub secrets):
//   FIREBASE_SERVICE_ACCOUNT  the Firebase service-account key (whole JSON)
//   BACKUP_DRIVE_FILE_ID      id of the .xlsx file in Google Drive, shared with
//                             the service account's email as Editor
// Optional: FORCE_UPLOAD=1 uploads even when nothing changed.
//
// The repository is public and so are the job's logs: this script only ever
// prints counts, never project data.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import ExcelJS from "exceljs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOKEN_URL = process.env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token";
const FIRESTORE = process.env.FIRESTORE_BASE || "https://firestore.googleapis.com/v1";
const DRIVE = process.env.DRIVE_BASE || "https://www.googleapis.com";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const TZ = "Asia/Kuala_Lumpur";

class Fail extends Error {}

/* ---------- Programme definitions, read from the dashboard's own app.js ---------- */
// Columns follow the fields the dashboard shows, so a field added to the app
// shows up in the backup without touching this script.
export async function loadDefinitions(appJsPath = path.join(HERE, "..", "app.js")) {
  const src = fs.readFileSync(appJsPath, "utf8");
  const a = src.indexOf("/* ================= PILLARS");
  const b = src.indexOf("const S = {");
  if (a < 0 || b < 0 || b < a) throw new Fail("Could not find the programme definitions in app.js.");
  // The definitions may use app.js's own imports (e.g. reminders.js as R), so
  // load those local modules and hand them to the definitions.
  const ctx = {};
  for (const m of src.slice(0, a).matchAll(/^import\s+(.+?)\s+from\s+["'](\.\/[^"'?]+)[^"']*["'];?/gm)) {
    let mod;
    try { mod = await import(pathToFileURL(path.join(path.dirname(appJsPath), m[2])).href); } catch { continue; }
    const what = m[1].trim(), ns = /^\*\s+as\s+(\w+)$/.exec(what);
    if (ns) ctx[ns[1]] = mod;
    else for (const part of what.replace(/[{}]/g, "").split(",")) {
      const [from, as] = part.trim().split(/\s+as\s+/);
      if (from) ctx[(as || from).trim()] = mod[from.trim()];
    }
  }
  return vm.runInNewContext(src.slice(a, b) + "\n;({PROGRAMMES, PILLARS, programmeOf});", ctx, { timeout: 2000 });
}

/* ---------- Google sign-in with the service account ---------- */
async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = b64({ alg: "RS256", typ: "JWT" }) + "." + b64({
    iss: sa.client_email, aud: TOKEN_URL, iat: now, exp: now + 3600,
    scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/drive",
  });
  const sig = crypto.createSign("RSA-SHA256").update(unsigned).sign(sa.private_key).toString("base64url");
  const r = await fetch(TOKEN_URL, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: unsigned + "." + sig }),
  });
  if (!r.ok) throw new Fail(`Google sign-in with the service account failed (HTTP ${r.status}). Check the FIREBASE_SERVICE_ACCOUNT secret.`);
  return (await r.json()).access_token;
}

async function api(token, url, opts = {}, what = "request") {
  const r = await fetch(url, { ...opts, headers: { authorization: "Bearer " + token, ...(opts.headers || {}) } });
  if (!r.ok) {
    let msg = "";
    try { msg = (await r.json()).error?.message || ""; } catch {}
    const e = new Fail(`${what} failed (HTTP ${r.status})${msg ? ": " + msg.slice(0, 300) : ""}`);
    e.status = r.status;
    throw e;
  }
  return r.json();
}

/* ---------- Firestore (REST) ---------- */
function fromValue(v) {
  if (v == null) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("geoPointValue" in v) return v.geoPointValue;
  if ("referenceValue" in v) return v.referenceValue;
  if ("bytesValue" in v) return "(binary)";
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromValue);
  if ("mapValue" in v) return fromFields(v.mapValue.fields || {});
  return null;
}
const fromFields = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, fromValue(v)]));

async function readProjects(token, projectId) {
  const root = `${FIRESTORE}/projects/${projectId}/databases/(default)/documents`;
  const out = [];
  let pageToken = "";
  do {
    const q = new URLSearchParams({ pageSize: "300" });
    if (pageToken) q.set("pageToken", pageToken);
    const j = await api(token, `${root}/projects?${q}`, {}, "Reading the dashboard data");
    for (const d of j.documents || []) out.push({ _id: d.name.split("/").pop(), ...fromFields(d.fields || {}) });
    pageToken = j.nextPageToken || "";
  } while (pageToken);

  // Count photos per record without downloading them: ask only for document names.
  const photos = {};
  const res = await api(token, `${root}:runQuery`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "photos", allDescendants: true }], select: { fields: [{ fieldPath: "__name__" }] } } }),
  }, "Counting photos");
  for (const row of res) {
    const parts = row.document?.name?.split("/") || [];
    const i = parts.lastIndexOf("photos");
    if (i > 1 && parts[i - 2] === "projects") photos[parts[i - 1]] = (photos[parts[i - 1]] || 0) + 1;
  }
  return { records: out, photos };
}

/* ---------- Building the workbook ---------- */
// Friendly headers for fields stored on records but not (yet) listed in app.js.
const EXTRA_LABELS = { no: "No.", pic: "PIC", picEmail: "PIC email", programmeDate: "Programme date", memoStatus: "Memo kelulusan status", postUpdated: "Dashboard updated after programme" };
const SKIP = new Set(["picToken", "programme", "lat", "lng", "locVerified", "updatedAt", "updatedBy", "createdAt", "_id"]);

function cellFor(field, v) {
  if (v == null || v === "") return null;
  switch (field.t) {
    case "money": case "num": case "pct": case "year": {
      const n = Number(v);
      return Number.isFinite(n) ? n : String(v);
    }
    case "date": {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
      return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : String(v);
    }
    default:
      if (typeof v === "boolean") return v ? "Yes" : "No";
      if (typeof v === "object") return JSON.stringify(v);
      return String(v);
  }
}

function sheetName(p, used) {
  let n = String(p.name).replace(/[\[\]:*?/\\]/g, "-").slice(0, 31);
  if (n.length < String(p.name).length || used.has(n)) n = String(p.short || p.id).replace(/[\[\]:*?/\\]/g, "-").slice(0, 31);
  while (used.has(n)) n = n.slice(0, 28) + "-" + used.size;
  used.add(n);
  return n;
}

const fmtStamp = iso => {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d) ? String(iso) : d.toLocaleString("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

// Returns the sheets as plain rows, so the change check (hash) does not depend
// on how the xlsx file is zipped.
export function buildSheets(defs, records, photos) {
  const { PROGRAMMES, programmeOf } = defs;
  const used = new Set(["Info"]);
  const byProg = Object.fromEntries(PROGRAMMES.map(p => [p.id, []]));
  for (const r of records) (byProg[programmeOf(r)] ||= []).push(r);

  return PROGRAMMES.map(p => {
    const cols = [];
    for (const fd of p.fields) {
      if (fd.k === "picToken") continue; // Telegram sign-up code: never copy it
      if (fd.t === "checks") for (const [k, label] of fd.keys) cols.push({ header: `${fd.label}: ${label}`, get: r => (r[fd.k] && r[fd.k][k]) ? "Yes" : "No", width: 12 });
      else cols.push({ header: fd.label, get: r => cellFor(fd, r[fd.k]), t: fd.t, width: fd.full ? 40 : fd.t === "date" ? 13 : 18 });
    }
    const known = new Set([...SKIP, ...p.fields.map(fd => fd.k)]);
    const extraKeys = [...new Set(byProg[p.id].flatMap(r => Object.keys(r).filter(k => !known.has(k) && r[k] != null && r[k] !== "")))].sort();
    for (const k of extraKeys) cols.push({ header: EXTRA_LABELS[k] || k, get: r => cellFor({ t: "text" }, r[k]), width: 18 });
    cols.push(
      { header: "Latitude", get: r => r.lat ?? null, width: 11 },
      { header: "Longitude", get: r => r.lng ?? null, width: 11 },
      { header: "Pin", get: r => r.lat == null ? "No pin" : r.locVerified ? "Exact" : "Approximate", width: 12 },
      { header: "Google Maps", get: r => r.lat == null ? null : `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`, width: 30 },
      { header: "Photos", get: r => photos[r._id] || 0, width: 8 },
      { header: "Last updated", get: r => fmtStamp(r.updatedAt), width: 20 },
      { header: "Updated by", get: r => r.updatedBy || null, width: 26 },
      { header: "Record ID", get: r => r._id, width: 22 },
    );
    const rows = byProg[p.id]
      .slice()
      .sort((a, b) => (+a.year || 0) - (+b.year || 0) || String(a.name || "").localeCompare(String(b.name || "")) || a._id.localeCompare(b._id))
      .map(r => cols.map(c => c.get(r)));
    return { id: p.id, name: sheetName(p, used), title: p.name, cols, rows };
  });
}

export function dataHash(sheets) {
  const plain = sheets.map(s => [s.name, s.cols.map(c => c.header), s.rows.map(r => r.map(v => v instanceof Date ? v.toISOString() : v))]);
  return crypto.createHash("sha256").update(JSON.stringify(plain)).digest("hex");
}

export async function buildWorkbook(sheets, syncedAt) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "TNB CSR Dashboard backup";
  wb.created = syncedAt;

  const info = wb.addWorksheet("Info");
  info.columns = [{ width: 34 }, { width: 18 }];
  info.addRow(["TNB CSR Dashboard: backup"]).font = { bold: true, size: 14 };
  info.addRow(["Data as of", fmtStamp(syncedAt.toISOString()) + " (Malaysia time)"]);
  info.addRow(["This file is rewritten automatically about every 15 minutes when the dashboard changes. Edits made here are not copied back to the dashboard and will be overwritten. Older copies: File > Version history in Google Drive."]);
  info.getRow(3).getCell(1).alignment = { wrapText: true };
  info.mergeCells("A3:D3");
  info.getRow(3).height = 48;
  info.addRow([]);
  info.addRow(["Programme", "Records"]).font = { bold: true };
  let total = 0;
  for (const s of sheets) { info.addRow([s.title, s.rows.length]); total += s.rows.length; }
  info.addRow(["Total", total]).font = { bold: true };

  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = s.cols.map(c => ({ header: c.header, width: c.width }));
    ws.getRow(1).font = { bold: true };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EEF6" } };
    s.cols.forEach((c, i) => {
      const col = ws.getColumn(i + 1);
      if (c.t === "money") col.numFmt = "#,##0.00";
      else if (c.t === "date") col.numFmt = "dd/mm/yyyy";
    });
    for (const r of s.rows) ws.addRow(r);
    if (s.cols.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: s.cols.length } };
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/* ---------- Google Drive ---------- */
async function driveFile(token, fileId) {
  try {
    return await api(token, `${DRIVE}/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,mimeType,appProperties,capabilities(canEdit)&supportsAllDrives=true`, {}, "Opening the backup file in Google Drive");
  } catch (e) {
    if (e.status === 404) throw new Fail("The backup file was not found in Google Drive. Check BACKUP_DRIVE_FILE_ID, and that the file is shared with the service account's email as Editor.");
    if (e.status === 403) throw new Fail(e.message + " (Is the Google Drive API turned on for this Firebase project? See EXCEL-BACKUP.md.)");
    throw e;
  }
}

async function uploadXlsx(token, fileId, buf, appProperties) {
  const boundary = "csrbackup" + crypto.randomBytes(8).toString("hex");
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ appProperties })}\r\n--${boundary}\r\nContent-Type: ${XLSX_MIME}\r\n\r\n`),
    buf,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  return api(token, `${DRIVE}/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=multipart&supportsAllDrives=true&fields=id`, {
    method: "PATCH", headers: { "content-type": `multipart/related; boundary=${boundary}` }, body,
  }, "Uploading the backup to Google Drive");
}

/* ---------- Main ---------- */
export async function main(env = process.env) {
  if (!env.FIREBASE_SERVICE_ACCOUNT || !env.BACKUP_DRIVE_FILE_ID) {
    console.log("Excel backup is not set up yet (FIREBASE_SERVICE_ACCOUNT or BACKUP_DRIVE_FILE_ID missing). Skipping. See EXCEL-BACKUP.md.");
    return "skipped";
  }
  let sa;
  try { sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT); } catch { throw new Fail("FIREBASE_SERVICE_ACCOUNT is not valid JSON. Paste the whole downloaded key file."); }
  if (!sa.client_email || !sa.private_key || !sa.project_id) throw new Fail("FIREBASE_SERVICE_ACCOUNT is missing client_email, private_key or project_id.");
  const fileId = env.BACKUP_DRIVE_FILE_ID.trim();

  const defs = await loadDefinitions();
  const token = await accessToken(sa);
  const file = await driveFile(token, fileId);
  if (file.mimeType !== XLSX_MIME) throw new Fail(`The backup file in Google Drive is not an .xlsx file (it is ${file.mimeType}). Upload a real .xlsx file and turn off "Convert uploads" in Drive settings. See EXCEL-BACKUP.md.`);
  if (file.capabilities && file.capabilities.canEdit === false) throw new Fail("The service account can see the backup file but cannot edit it. Share it as Editor.");

  const { records, photos } = await readProjects(token, sa.project_id);
  const sheets = buildSheets(defs, records, photos);
  const hash = dataHash(sheets);
  const counts = sheets.map(s => `${s.id}=${s.rows.length}`).join(" ");
  console.log(`Read ${records.length} records (${counts}).`);

  if (file.appProperties?.dataHash === hash && env.FORCE_UPLOAD !== "1" && env.FORCE_UPLOAD !== "true") {
    console.log("No changes since the last backup. Nothing uploaded.");
    return "unchanged";
  }
  const now = new Date();
  const buf = await buildWorkbook(sheets, now);
  await uploadXlsx(token, fileId, buf, { dataHash: hash, syncedAt: now.toISOString() });
  console.log(`Backup uploaded (${Math.round(buf.length / 1024)} KB, ${sheets.length} sheets).`);
  return "uploaded";
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => {
    // Only our own messages are printed; unexpected errors print their type, not data.
    console.error(e instanceof Fail ? e.message : `Unexpected error: ${e?.name || "Error"}: ${String(e?.message || "").slice(0, 200)}`);
    process.exit(1);
  });
}
