import { test } from "node:test";
import assert from "node:assert/strict";
import { dueItems, needsMemo, progDate, todayMY } from "../reminders.js";
import { plan, emailFor, ics, readTelegramUpdates, tokenMap, pruneLog, logKey } from "./reminder-core.js";

const T = "2027-03-01";
const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const P = (days, extra = {}) => ({ _id: "p" + days, name: "Majlis " + days, handoverDate: addDays(T, days), ...extra });
const sendDays = (kind, extra, from = -40, to = 40) => {
  const out = []; for (let d = from; d <= to; d++) if (dueItems(P(d, extra), T).some(i => i.kind === kind && i.send)) out.push(d); return out;
};

test("programme date falls back from handover to event to the new programme date field", () => {
  assert.equal(progDate({ eventDate: "2027-01-02" }), "2027-01-02");
  assert.equal(progDate({ programmeDate: "2027-01-03" }), "2027-01-03");
  assert.equal(progDate({ handoverDate: "2027-01-01", programmeDate: "2027-01-03" }), "2027-01-01");
});

test("programme reminders go out 7 days and 1 day before", () => {
  assert.deepEqual(sendDays("programme", {}), [1, 7]);
});

test("after-programme reminder: day after, then every 3 days, until ticked, for 30 days", () => {
  assert.deepEqual(sendDays("update", {}), [-28, -25, -22, -19, -16, -13, -10, -7, -4, -1]);
  assert.deepEqual(sendDays("update", { postUpdated: true }), []);
  assert.equal(dueItems(P(-1), T)[0].cc, false);
  assert.equal(dueItems(P(-4), T)[0].cc, true);
});

test("memo kelulusan: RM10,000 or more, approved amount first, else requested", () => {
  assert.equal(needsMemo({ value: 10000 }), true);
  assert.equal(needsMemo({ value: 9999.99 }), false);
  assert.equal(needsMemo({ amountRequested: 12000 }), true);
  assert.equal(needsMemo({ value: 8000, amountRequested: 12000 }), false);
  assert.equal(needsMemo({ value: "", amountRequested: "15000" }), true);
  assert.equal(needsMemo({}), false);
});

test("memo reminders: 30, 23, 16, 9 days before, daily from 7 days, stop at Approved", () => {
  const big = { value: 25000 };
  assert.deepEqual(sendDays("memo", big), [-14, -13, -12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 9, 16, 23, 30]);
  assert.deepEqual(sendDays("memo", { ...big, memoStatus: "Approved" }), []);
  assert.deepEqual(sendDays("memo", { value: 5000 }), []);
  assert.ok(dueItems(P(10, { ...big, memoStatus: "Submitted" }), T)[0].text.includes("awaiting approval"));
});

test("rejected projects and projects without a date get nothing", () => {
  assert.deepEqual(dueItems(P(1, { status: "Rejected", value: 50000 }), T), []);
  assert.deepEqual(dueItems({ name: "x", value: 50000 }, T), []);
});

test("Malaysia date rolls over at 4 PM UTC", () => {
  assert.equal(todayMY(new Date("2027-03-01T15:59:00Z")), "2027-03-01");
  assert.equal(todayMY(new Date("2027-03-01T16:00:00Z")), "2027-03-02");
});

test("plan groups by PIC, sends unassigned to the owner, copies the owner on overdue updates, and skips sent ones", () => {
  const projects = [
    P(7, { _id: "a", picEmail: "Ali@TNB.com.my", pic: "Ali" }),
    P(1, { _id: "b", picEmail: "ali@tnb.com.my", value: 20000 }),
    P(-4, { _id: "c", picEmail: "siti@tnb.com.my" }),
    P(1, { _id: "d" }),
    P(3, { _id: "e", picEmail: "x@tnb.com.my" }), // nothing sent 3 days before
  ];
  const groups = plan({ projects, today: T, ownerEmail: "Boss@gmail.com" });
  const by = Object.fromEntries(groups.map(g => [g.to, g]));
  assert.deepEqual(Object.keys(by).sort(), ["ali@tnb.com.my", "boss@gmail.com", "siti@tnb.com.my"]);
  assert.equal(by["ali@tnb.com.my"].entries.length, 3); // programme a, programme b, memo b
  assert.deepEqual(by["siti@tnb.com.my"].cc, ["boss@gmail.com"]);
  assert.equal(by["boss@gmail.com"].noPic, true);

  const sentLog = { a: { [logKey(projects[0], { kind: "programme" }, T)]: "x" } };
  const again = plan({ projects, today: T, ownerEmail: "boss@gmail.com", sentLog });
  assert.equal(again.find(g => g.to === "ali@tnb.com.my").entries.length, 2);
});

test("email lists every item, attaches a calendar invite for programmes, and escapes names", () => {
  const g = plan({ projects: [P(1, { _id: "a", picEmail: "a@b.co", pic: "Ali", name: "Majlis <Sekolah> & co", venue: "Dewan, Kuantan", value: 20000 })], today: T })[0];
  const m = emailFor(g, { today: T, dashboardUrl: "https://example.github.io/x/" });
  assert.equal(m.to, "a@b.co");
  assert.match(m.subject, /2 items/);
  assert.ok(m.html.includes("Majlis &lt;Sekolah&gt; &amp; co"));
  assert.ok(!m.html.includes("<Sekolah>"));
  assert.equal(m.attachments.length, 1);
  const cal = m.attachments[0].content;
  assert.ok(cal.includes("DTSTART;VALUE=DATE:20270302") && cal.includes("DTEND;VALUE=DATE:20270303"));
  assert.ok(cal.includes("LOCATION:Dewan\\, Kuantan"));
  assert.ok(m.text.includes("Hi Ali,"));
});

test("Telegram sign-up only through a valid link code, and /stop", () => {
  const tokens = tokenMap([{ picToken: "abc123", picEmail: "Ali@TNB.com.my" }, { picToken: "x", picEmail: "" }]);
  const r = readTelegramUpdates([
    { update_id: 10, message: { chat: { id: 1 }, from: { first_name: "Ali" }, text: "/start abc123" } },
    { update_id: 11, message: { chat: { id: 2 }, text: "my email is ali@tnb.com.my" } },
    { update_id: 12, message: { chat: { id: 3 }, text: "/start wrongcode" } },
    { update_id: 13, message: { chat: { id: 4 }, text: "/stop" } },
  ], 5, tokens);
  assert.deepEqual(r.link.map(l => [l.email, l.chatId]), [["ali@tnb.com.my", 1]]);
  assert.deepEqual(r.unlink, [4]);
  assert.equal(r.offset, 14);
  assert.equal(r.replies.length, 4);
  assert.equal(tokens.size, 1);
});

test("old log entries are pruned after 90 days", () => {
  assert.deepEqual(Object.keys(pruneLog({ "memo:2026-01-01:2026-11-01": 1, "memo:2027-03-01:2027-02-01": 1 }, T)), ["memo:2027-03-01:2027-02-01"]);
});

test("ics is valid enough: CRLF lines and both alarms", () => {
  const c = ics(P(2, { _id: "z" }), T);
  assert.ok(c.startsWith("BEGIN:VCALENDAR\r\n") && c.endsWith("END:VCALENDAR"));
  assert.equal((c.match(/BEGIN:VALARM/g) || []).length, 2);
});
