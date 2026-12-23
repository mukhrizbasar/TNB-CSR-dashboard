// Runs the backup against a fake Google (token, Firestore, Drive) on localhost
// with made-up records, then opens the uploaded .xlsx and checks it.
// Usage: npm test   (optional: RECORDS_JSON=path to a JSON array of records)
import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";

const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const sa = { project_id: "demo", client_email: "backup@demo.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) };

const toValue = v => v === null ? { nullValue: null } : typeof v === "boolean" ? { booleanValue: v } : Number.isInteger(v) ? { integerValue: String(v) }
  : typeof v === "number" ? { doubleValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(toValue) } }
  : typeof v === "object" ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toValue(x)])) } } : { stringValue: String(v) };

let records = [
  { _id: "s1", name: "Solar Sekolah A", type: "Solar Rooftop", component: "Komuniti Lestari", status: "Ongoing", state: "Johor", year: 2026, value: 120000.5, kwp: 30, appDate: "2026-03-05", lat: 1.5, lng: 103.7, locVerified: true, updatedAt: "2026-12-01T02:00:00Z", updatedBy: "editor@example.com" },
  { _id: "h1", programme: "pbj", name: "Rumah Contoh", status: "Approved", state: "Kedah", year: 2026, docs: { photo: true, eKasih: false }, value: 45000, handoverDate: "2026-11-20" },
  { _id: "c1", programme: "ceria", name: "CKS Kawasan X", status: "Planning", year: 2027, students: 300, pic: "Ali", postUpdated: false, picToken: "secret123", customNote: "x" },
];
if (process.env.RECORDS_JSON) records = JSON.parse(fs.readFileSync(process.env.RECORDS_JSON, "utf8")).map((r, i) => ({ _id: r._seedId || r._id || "r" + i, ...r, _seedId: undefined }));
const photos = { s1: 2, h1: 1 };
const drive = { mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", appProperties: {}, uploads: [] };

const server = http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  const json = (code, o) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/token") {
    const jwt = new URLSearchParams(body.toString()).get("assertion");
    const [h, p, s] = jwt.split(".");
    const ok = crypto.createVerify("RSA-SHA256").update(h + "." + p).verify(privateKey, Buffer.from(s, "base64url"));
    return ok ? json(200, { access_token: "tok" }) : json(401, { error: "bad" });
  }
  if (req.headers.authorization !== "Bearer tok") return json(401, { error: { message: "no auth" } });
  if (u.pathname.endsWith("/documents/projects")) {
    const start = +(u.searchParams.get("pageToken") || 0), size = 2;
    const docs = records.slice(start, start + size).map(({ _id, ...r }) => ({ name: `projects/demo/databases/(default)/documents/projects/${_id}`, fields: Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined).map(([k, v]) => [k, toValue(v)])) }));
    return json(200, { documents: docs, ...(start + size < records.length ? { nextPageToken: String(start + size) } : {}) });
  }
  if (u.pathname.endsWith("/documents:runQuery")) {
    const out = []; for (const [id, n] of Object.entries(photos)) for (let i = 1; i <= n; i++) out.push({ document: { name: `projects/demo/databases/(default)/documents/projects/${id}/photos/${i}` } });
    return json(200, out);
  }
  if (u.pathname === "/drive/v3/files/FILE1") return json(200, { id: "FILE1", mimeType: drive.mimeType, appProperties: drive.appProperties, capabilities: { canEdit: true } });
  if (u.pathname === "/upload/drive/v3/files/FILE1" && req.method === "PATCH") {
    const boundary = /boundary=(\S+)/.exec(req.headers["content-type"])[1];
    const parts = body.toString("latin1").split("--" + boundary);
    const meta = JSON.parse(parts[1].split("\r\n\r\n")[1]);
    const media = Buffer.from(parts[2].slice(parts[2].indexOf("\r\n\r\n") + 4, -2), "latin1");
    drive.appProperties = meta.appProperties; drive.uploads.push(media);
    return json(200, { id: "FILE1" });
  }
  json(404, { error: { message: "not found " + u.pathname } });
});
await new Promise(r => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;
Object.assign(process.env, { GOOGLE_TOKEN_URL: base + "/token", FIRESTORE_BASE: base, DRIVE_BASE: base });
const { main } = await import("../excel-backup.mjs");
const env = { FIREBASE_SERVICE_ACCOUNT: JSON.stringify(sa), BACKUP_DRIVE_FILE_ID: "FILE1" };

try {
  assert.equal(await main({}), "skipped");
  assert.equal(await main(env), "uploaded");
  assert.equal(await main(env), "unchanged", "second run with no changes should not upload");
  assert.equal(await main({ ...env, FORCE_UPLOAD: "1" }), "uploaded");

  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(drive.uploads[0]);
  const names = wb.worksheets.map(w => w.name);
  console.log("Sheets:", names.join(" | "));
  assert.equal(names[0], "Info");
  assert.equal(names.length, 10);
  if (!process.env.RECORDS_JSON) {
    const solar = wb.getWorksheet("Solar Rooftop & Streetlight");
    const head = solar.getRow(1).values.slice(1);
    const row = Object.fromEntries(head.map((h, i) => [h, solar.getRow(2).getCell(i + 1).value]));
    assert.equal(row["Project name"], "Solar Sekolah A");
    assert.equal(row["Project value (RM)"], 120000.5);
    assert.equal(new Date(row["Application received"]).toISOString().slice(0, 10), "2026-03-05");
    assert.equal(row.Photos, 2); assert.equal(row.Pin, "Exact");
    const pbj = wb.getWorksheet("Projek Baiti Jannati (PBJ)");
    const ph = pbj.getRow(1).values.slice(1);
    assert.equal(pbj.getRow(2).getCell(ph.indexOf("Documents received: House photo") + 1).value, "Yes");
    assert.equal(pbj.getRow(2).getCell(ph.indexOf("Documents received: eKasih") + 1).value, "No");
    const cks = wb.getWorksheet("Ceria Ke Sekolah (CKS)");
    const ch = cks.getRow(1).values.slice(1);
    const cv = h => cks.getRow(2).getCell(ch.indexOf(h) + 1).value;
    assert.equal(cv("PIC (person in charge)"), "Ali");
    assert.equal(cv("Dashboard updated after the programme"), "No");
    assert.equal(cv("Memo kelulusan"), null);
    assert.ok(ch.includes("customNote"), "fields the app does not list still get a column");
    assert.ok(!ch.includes("picToken"), "the Telegram sign-up code is never copied");
    // A delete in the dashboard disappears from the next backup.
    records = records.filter(r => r._id !== "h1");
    assert.equal(await main(env), "uploaded");
    const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(drive.uploads.at(-1));
    assert.equal(wb2.getWorksheet("Projek Baiti Jannati (PBJ)").rowCount, 1);
  } else {
    fs.writeFileSync(process.env.OUT_XLSX || "/tmp/backup-test.xlsx", drive.uploads[0]);
  }
  console.log("All checks passed.");
} finally { server.close(); }
