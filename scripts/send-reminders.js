// Daily reminder job, run by .github/workflows/reminders.yml.
// Reads projects from Firestore, emails each PIC (Gmail) and sends Telegram alerts, then records what was sent
// so a reminder never goes out twice. The log of this job is public, so it only ever prints counts.
//
// Environment (GitHub secrets):
//   FIREBASE_SERVICE_ACCOUNT  JSON key of a Firebase service account (required)
//   GMAIL_USER, GMAIL_APP_PASSWORD  sender Gmail account and its app password (required to send email)
//   TELEGRAM_BOT_TOKEN        token from @BotFather (optional: phone alerts)
//   REMINDER_OWNER_EMAIL      dashboard owner: gets reminders for projects with no PIC, and is copied on overdue updates
//   DASHBOARD_URL             optional, defaults to https://<owner>.github.io/<repo>/
//   MODE                      "send" (default), "test" (everything goes to the owner only, nothing is recorded) or "dry-run"
//   SEND_FROM_HOUR            Malaysia hour from which reminders go out (default 8)
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import nodemailer from "nodemailer";
import { todayMY } from "../reminders.js";
import { plan, emailFor, telegramFor, readTelegramUpdates, tokenMap, pruneLog } from "./reminder-core.js";

const env = process.env, MODE = (env.MODE || "send").trim();
const test = MODE === "test", dry = MODE === "dry-run";
const owner = (env.REMINDER_OWNER_EMAIL || "").trim().toLowerCase();
const [ghOwner, ghRepo] = (env.GITHUB_REPOSITORY || "/").split("/");
const dashboardUrl = env.DASHBOARD_URL || (ghOwner ? `https://${ghOwner.toLowerCase()}.github.io/${ghRepo}/` : "");
const tgToken = (env.TELEGRAM_BOT_TOKEN || "").trim();
const hourMY = (new Date().getUTCHours() + 8) % 24;

if (!env.FIREBASE_SERVICE_ACCOUNT) { console.log("Reminders are not set up yet (no FIREBASE_SERVICE_ACCOUNT secret). See REMINDERS.md."); process.exit(0); }
initializeApp({ credential: cert(JSON.parse(env.FIREBASE_SERVICE_ACCOUNT)) });
const db = getFirestore();

async function tg(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${tgToken}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`Telegram ${method} failed (${r.status})`);
  return j.result;
}

/* 1. Telegram sign-ups: PICs who tapped their sign-up link from the dashboard. Runs every hour, because
      Telegram only keeps unread messages for 24 hours. Links are stored in reminderTelegram/{email}. */
const loadProjects = async () => (await db.collection("projects").get()).docs.map(d => ({ _id: d.id, ...d.data() }));

async function syncTelegram() {
  if (!tgToken) return 0;
  const stRef = db.doc("config/reminderState");
  const st = (await stRef.get()).data() || {};
  const updates = await tg("getUpdates", { offset: st.telegramOffset || 0, timeout: 0, allowed_updates: ["message"] });
  if (!updates.length) return 0;
  const res = readTelegramUpdates(updates, st.telegramOffset || 0, tokenMap(await loadProjects()));
  if (dry) return res.link.length;
  for (const l of res.link) await db.doc(`reminderTelegram/${l.email}`).set({ chatIds: FieldValue.arrayUnion(l.chatId), name: l.name, linkedAt: new Date().toISOString() }, { merge: true });
  if (res.unlink.length) {
    const all = await db.collection("reminderTelegram").get();
    for (const d of all.docs) if ((d.data().chatIds || []).some(c => res.unlink.includes(c))) await d.ref.update({ chatIds: FieldValue.arrayRemove(...res.unlink) });
  }
  for (const r of res.replies) await tg("sendMessage", { chat_id: r.chatId, text: r.text }).catch(() => {});
  await stRef.set({ telegramOffset: res.offset }, { merge: true });
  return res.link.length;
}

/* 2. Reminders, once a day from SEND_FROM_HOUR (Malaysia time). Already-sent reminders are skipped, so the later
      hourly runs only pick up anything that failed earlier. */
async function sendReminders() {
  const today = todayMY();
  const projects = await loadProjects();
  const logDocs = test ? [] : (await db.collection("reminderLog").get()).docs;
  const sentLog = Object.fromEntries(logDocs.map(d => [d.id, d.data()]));
  const groups = plan({ projects, today, sentLog, ownerEmail: owner });
  const stats = { projects: projects.length, recipients: groups.length, items: groups.reduce((a, g) => a + g.entries.length, 0), emails: 0, telegram: 0, failed: 0 };
  if (dry || !groups.length) return stats;

  const mailer = env.GMAIL_USER && env.GMAIL_APP_PASSWORD
    ? nodemailer.createTransport({ service: "gmail", auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD.replace(/\s+/g, "") } }) : null;
  if (!mailer) console.log("Email is not set up (GMAIL_USER / GMAIL_APP_PASSWORD), so only Telegram alerts are sent.");
  const chatsOf = async email => tgToken && email ? ((await db.doc(`reminderTelegram/${email}`).get()).data()?.chatIds || []) : [];

  for (const g of groups) {
    let ok = false;
    if (mailer) {
      const m = emailFor(g, { today, dashboardUrl, test });
      try {
        await mailer.sendMail({ from: `"TNB CSR Reminders" <${env.GMAIL_USER}>`, to: test ? owner : m.to, cc: m.cc.length ? m.cc : undefined, subject: m.subject, text: m.text, html: m.html, attachments: m.attachments });
        stats.emails++; ok = true;
      } catch (e) { stats.failed++; console.log(`An email could not be sent (${e.code || e.responseCode || "error"}).`); }
    }
    for (const chatId of await chatsOf(test ? owner : g.to)) {
      try { await tg("sendMessage", { chat_id: chatId, text: telegramFor(g, { today, dashboardUrl, test }), disable_web_page_preview: true }); stats.telegram++; ok = true; }
      catch (e) { stats.failed++; console.log("A Telegram alert could not be sent."); }
    }
    if (ok && !test) {
      const byProject = {};
      for (const e of g.entries) (byProject[e.p._id] ||= {})[e.key] = new Date().toISOString();
      for (const [id, keys] of Object.entries(byProject)) {
        const ref = db.doc(`reminderLog/${id}`);
        await ref.set({ ...pruneLog(sentLog[id], today), ...keys });
        sentLog[id] = { ...(sentLog[id] || {}), ...keys };
      }
    }
  }
  return stats;
}

const linked = await syncTelegram().catch(e => { console.log("Telegram sign-ups could not be read: " + e.message); return 0; });
console.log(`Mode: ${MODE}. Telegram sign-ups processed: ${linked}.`);
if (test || dry || hourMY >= Number(env.SEND_FROM_HOUR || 8)) {
  const s = await sendReminders();
  console.log(`Projects checked: ${s.projects}. Reminders due: ${s.items} for ${s.recipients} recipient(s). Emails sent: ${s.emails}. Telegram alerts sent: ${s.telegram}. Failed: ${s.failed}.`);
  if (s.failed) process.exitCode = 1;
} else console.log(`It is ${hourMY}:00 in Malaysia; reminders go out from ${env.SEND_FROM_HOUR || 8}:00.`);
