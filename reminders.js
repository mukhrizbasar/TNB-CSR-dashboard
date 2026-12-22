// Reminder rules for programme dates and memo kelulusan.
// Shared by the dashboard (Reminders panel and badges) and the daily reminder job
// (scripts/send-reminders.js), so both always agree on what is due.
// Dates are "YYYY-MM-DD" strings in Malaysia time.

export const MEMO_MIN = 10000;                 // memo kelulusan needed from RM10,000 (inclusive)
export const MEMO_ST = ["Not started", "Submitted", "Approved"];
export const PROGRAMME_BEFORE = [7, 1];        // days before the programme date
export const MEMO_START = 30;                  // first memo reminder, days before the programme date
export const MEMO_WEEKLY = [30, 23, 16, 9];    // then daily from 7 days before
export const MEMO_OVERDUE_MAX = 14;            // keep chasing an unapproved memo this many days after the date
export const UPDATE_EVERY = 3;                 // after-programme reminder repeats every 3 days
export const UPDATE_WINDOW = 30;               // stop chasing the update this many days after the date

const DAY = 864e5;
const num = v => (v === null || v === undefined || v === "" || isNaN(+v)) ? null : +v;

/** The programme / ceremony date: the handover date where a programme has one, else the new programme date. */
export const progDate = p => p.handoverDate || p.eventDate || p.programmeDate || null;
/** Amount used for the memo rule: the approved amount, or the requested amount while there is no approved amount. */
export const memoAmount = p => num(p.value) ?? num(p.amountRequested);
export const needsMemo = p => (memoAmount(p) ?? 0) >= MEMO_MIN;
export const memoStatus = p => MEMO_ST.includes(p.memoStatus) ? p.memoStatus : "Not started";

/** Whole days from a to b (both "YYYY-MM-DD"). */
export function daysBetween(a, b) {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY);
}
/** Today's date in Malaysia (UTC+8). */
export function todayMY(now = new Date()) {
  return new Date(now.getTime() + 8 * 36e5).toISOString().slice(0, 10);
}

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const inDays = n => n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;

/**
 * What is due for one project on `today`.
 * Each item: { kind: "programme" | "update" | "memo", days, text, send, urgent, cc }
 *  - days: days until the programme date (negative once it has passed)
 *  - send: true on the days the daily job emails and messages the PIC
 *  - urgent: overdue or due within a day (shown in red)
 *  - cc: copy the dashboard owner (from the second after-programme reminder)
 */
export function dueItems(p, today) {
  const out = [], date = progDate(p);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || p.status === "Rejected") return out;
  const days = daysBetween(today, date);

  if (days >= 0 && days <= Math.max(...PROGRAMME_BEFORE)) {
    out.push({ kind: "programme", days, urgent: days <= 1, send: PROGRAMME_BEFORE.includes(days),
      text: `Programme ${inDays(days)}` });
  }

  if (days < 0 && -days <= UPDATE_WINDOW && !p.postUpdated) {
    const after = -days, n = Math.floor((after - 1) / UPDATE_EVERY) + 1;
    out.push({ kind: "update", days, urgent: after > 1, send: (after - 1) % UPDATE_EVERY === 0, cc: n >= 2,
      text: after === 1 ? "Update the dashboard (programme was yesterday)" : `Dashboard update overdue (programme ${plural(after, "day")} ago)` });
  }

  if (needsMemo(p) && memoStatus(p) !== "Approved" && days <= MEMO_START && days >= -MEMO_OVERDUE_MAX) {
    const st = memoStatus(p);
    out.push({ kind: "memo", days, urgent: days <= 7, send: days <= 7 || MEMO_WEEKLY.includes(days),
      text: days < 0 ? `Memo kelulusan not approved (programme was ${plural(-days, "day")} ago)`
        : `Memo kelulusan ${st === "Submitted" ? "awaiting approval" : "due"}: programme ${inDays(days)}` });
  }
  return out;
}
