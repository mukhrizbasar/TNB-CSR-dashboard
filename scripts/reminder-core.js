// The parts of the daily reminder job that don't talk to the outside world, kept separate so they can be tested.
import { dueItems, progDate, daysBetween } from "../reminders.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDate = d => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const KIND_TITLE = { programme: "Upcoming programme", update: "Please update the dashboard", memo: "Memo kelulusan" };
const KIND_ACTION = {
  programme: "Get ready for the programme. A calendar invite is attached so your phone reminds you on the day.",
  update: "Update the status and add photos in the dashboard, then tick “Dashboard updated after the programme”.",
  memo: "Complete and submit the memo kelulusan, and set Memo kelulusan to Approved in the dashboard once it is approved.",
};

/** Log key: one reminder of a kind, for one programme date, per day. */
export const logKey = (p, i, today) => `${i.kind}:${progDate(p)}:${today}`;

/**
 * Work out who gets what today.
 * projects: [{ _id, ...fields }]; sentLog: { [projectId]: { [key]: iso } }
 * Returns [{ to, cc: [..], noPic, entries: [{ p, i, key }] }], one per recipient.
 */
export function plan({ projects, today, sentLog = {}, ownerEmail = "" }) {
  const by = new Map();
  for (const p of projects) {
    for (const i of dueItems(p, today)) {
      if (!i.send) continue;
      const key = logKey(p, i, today);
      if (sentLog[p._id]?.[key]) continue;
      const pic = String(p.picEmail || "").trim().toLowerCase();
      const to = pic || String(ownerEmail).toLowerCase();
      if (!to) continue;
      if (!by.has(to)) by.set(to, { to, cc: new Set(), entries: [], noPic: false });
      const g = by.get(to);
      if (!pic) g.noPic = true;
      if (i.cc && ownerEmail && to !== ownerEmail.toLowerCase()) g.cc.add(ownerEmail.toLowerCase());
      g.entries.push({ p, i, key });
    }
  }
  return [...by.values()].map(g => ({ ...g, cc: [...g.cc] }));
}

const where = p => [p.venue, p.district, p.state].filter(Boolean).join(", ");

export function emailFor(g, { today, dashboardUrl = "", test = false }) {
  const n = g.entries.length, first = g.entries[0];
  const subject = (test ? "[TEST] " : "") + (n === 1 ? `Reminder: ${first.i.text} – ${first.p.name}` : `CSR reminders: ${n} items for ${fmtDate(today)}`);
  const hello = g.entries.find(e => e.p.pic)?.p.pic;
  const intro = g.noPic
    ? "These projects have no PIC email in the CSR dashboard yet, so their reminders come to you. Add the PIC in the dashboard so they get them directly."
    : "Here are your CSR programme reminders for today.";
  const blocks = g.entries.map(({ p, i }) => ({
    title: `${KIND_TITLE[i.kind]}: ${p.name}`,
    lines: [i.text, `Programme date: ${fmtDate(progDate(p))}`, where(p) && `Location: ${where(p)}`, g.noPic ? `PIC: ${p.pic || "not set yet"}` : null, KIND_ACTION[i.kind]].filter(Boolean),
  }));
  const text = [hello ? `Hi ${hello},` : "Hi,", "", intro, "",
    ...blocks.flatMap(b => [b.title, ...b.lines.map(l => "  " + l), ""]),
    dashboardUrl ? `Open the dashboard: ${dashboardUrl}` : "", "", "This is an automatic reminder from the TNB CSR Dashboard."].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#15211c;max-width:600px">
<p>${hello ? `Hi ${esc(hello)},` : "Hi,"}</p><p>${esc(intro)}</p>
${blocks.map(b => `<div style="border:1px solid #d9e0dc;border-radius:8px;padding:10px 14px;margin:10px 0"><strong>${esc(b.title)}</strong><br>${b.lines.map(esc).join("<br>")}</div>`).join("\n")}
${dashboardUrl ? `<p><a href="${esc(dashboardUrl)}" style="display:inline-block;background:#f5a623;color:#1d1300;padding:8px 14px;border-radius:6px;text-decoration:none;font-weight:bold">Open the dashboard</a></p>` : ""}
<p style="color:#5d6b64;font-size:12px">This is an automatic reminder from the TNB CSR Dashboard.</p></div>`;
  const attachments = g.entries.filter(e => e.i.kind === "programme").map(({ p }) => ({
    filename: `programme-${progDate(p)}.ics`, contentType: "text/calendar; charset=utf-8; method=PUBLISH", content: ics(p, today),
  }));
  return { to: test ? undefined : g.to, cc: test ? [] : g.cc, subject, text, html, attachments };
}

export function telegramFor(g, { today, dashboardUrl = "", test = false }) {
  return (test ? "[TEST] " : "") + "CSR reminders\n\n" + g.entries.map(({ p, i }) =>
    `• ${p.name}\n  ${i.text} (${fmtDate(progDate(p))})${where(p) ? "\n  " + where(p) : ""}`).join("\n\n")
    + (dashboardUrl ? `\n\nOpen the dashboard: ${dashboardUrl}` : "");
}

/** All-day calendar event for the programme date, with alerts at 9 AM the day before and 8 AM on the day. */
export function ics(p, today) {
  const d = progDate(p).replace(/-/g, ""), next = new Date(Date.parse(progDate(p) + "T00:00:00Z") + 864e5).toISOString().slice(0, 10).replace(/-/g, "");
  const t = s => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TNB CSR Dashboard//Reminders//EN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${p._id}-${d}@csr-dashboard`, `DTSTAMP:${today.replace(/-/g, "")}T000000Z`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`,
    `SUMMARY:${t("CSR programme: " + p.name)}`, where(p) ? `LOCATION:${t(where(p))}` : null, `DESCRIPTION:${t("Programme for " + p.name + (p.pic ? ". PIC: " + p.pic : ""))}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${t("Tomorrow: " + p.name)}`, "TRIGGER:-PT15H", "END:VALARM",
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${t("Today: " + p.name)}`, "TRIGGER:PT8H", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");
}

/**
 * Read Telegram bot messages and link chats to PIC emails.
 * A PIC taps the link from the dashboard (t.me/<bot>?start=<code>). The code is a random picToken saved with the
 * project, so nobody can sign up for another person's reminders by guessing their email.
 * tokens: Map of picToken -> PIC email.
 * Returns { link: [{email, chatId, name}], unlink: [chatId], replies: [{chatId, text}], offset }
 */
export function readTelegramUpdates(updates, offset = 0, tokens = new Map()) {
  const link = [], unlink = [], replies = [];
  for (const u of updates || []) {
    offset = Math.max(offset, u.update_id + 1);
    const m = u.message; if (!m || !m.chat || typeof m.text !== "string") continue;
    const chatId = m.chat.id, txt = m.text.trim(), name = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ");
    if (/^\/stop\b/i.test(txt)) { unlink.push(chatId); replies.push({ chatId, text: "Done. You won't get CSR reminders here any more. Tap your sign-up link again to turn them back on." }); continue; }
    const code = (txt.match(/^\/start\s+([A-Za-z0-9_-]+)/) || [])[1];
    const email = code && tokens.get(code);
    if (email) {
      link.push({ email, chatId, name });
      replies.push({ chatId, text: `Thanks${name ? ", " + name : ""}! CSR reminders for ${email} will now also come here. Send /stop to turn them off.` });
    } else {
      replies.push({ chatId, text: code
        ? "Sorry, this sign-up link is old or incomplete. Ask your CSR coordinator for a new link from the dashboard."
        : "Hi! To get CSR programme reminders here, tap the sign-up link your CSR coordinator sent you." });
    }
  }
  return { link, unlink, replies, offset };
}

/** picToken -> PIC email, from the projects. */
export const tokenMap = projects => new Map(projects.filter(p => p.picToken && p.picEmail).map(p => [String(p.picToken), String(p.picEmail).trim().toLowerCase()]));

/** Drop log keys for reminder days more than 90 days ago. */
export function pruneLog(entry, today) {
  return Object.fromEntries(Object.entries(entry || {}).filter(([k]) => { const d = k.split(":").pop(); return /^\d{4}-\d{2}-\d{2}$/.test(d) && daysBetween(d, today) <= 90; }));
}
