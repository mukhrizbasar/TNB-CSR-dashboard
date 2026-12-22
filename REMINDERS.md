# PIC reminders: setup guide

The dashboard can remind each project's **PIC (person in charge)** by **email** and by a **Telegram alert on their phone**:

| Reminder | When |
|---|---|
| Programme / ceremony coming up | 7 days before and 1 day before. The email has a calendar invite, so the phone also alerts on the day. |
| Update the dashboard after the programme | The day after, then every 3 days until the PIC ticks **Dashboard updated after the programme** (for up to 30 days). You are copied from the second reminder. |
| Memo kelulusan (approved amount RM10,000 or more; the requested amount is used until there is an approved amount) | 30, 23, 16 and 9 days before, then every day from 7 days before. It stops once **Memo kelulusan** is set to **Approved**. |

Reminders go out at about 8 AM Malaysia time. A PIC with several reminders on the same day gets one email listing them all. Projects with no PIC email send their reminders to you instead.

The dashboard also has a **Reminders** button (next to Filters) that lists everything due, and each project shows its reminders in its details.

## Where the dates come from

* **Programme / ceremony date:** the **Handover date** for PBJ, PMR, CKS, Kenderaan Terpakai and Sekolah Hoki Angkat. Solar, Tree for a Tree, other environment projects and Sekolah Angkat JEK have a new **Programme / ceremony date** field.
* Every programme has new fields: **PIC**, **PIC email**, **Memo kelulusan** (shown only when the amount is RM10,000 or more) and **Dashboard updated after the programme**.

## One-time setup (about 20 minutes)

The reminders are sent by a free scheduled job on GitHub (the free Firebase plan can't run scheduled jobs). You give it four secrets. Secrets are hidden: nobody can read them back, not even from the public repository.

To add a secret: on GitHub, open the repository, then **Settings → Secrets and variables → Actions → New repository secret**. Type the **Name** exactly as shown, paste the value, and click **Add secret**.

### 1. Firebase key: `FIREBASE_SERVICE_ACCOUNT`
*Skip this if you already added it for the Excel backup. Both jobs use the same secret.*

1. Open [Firebase console](https://console.firebase.google.com/) → project **csr-solar-dashboard** → ⚙ **Project settings** → **Service accounts**.
2. Click **Generate new private key** → **Generate key**. A `.json` file downloads.
3. Open the file in Notepad, copy **everything**, and save it as the secret `FIREBASE_SERVICE_ACCOUNT`.
4. Delete the downloaded file afterwards. Don't email it or put it in the repository.

### 2. Sender Gmail: `GMAIL_USER` and `GMAIL_APP_PASSWORD`
1. Create a new Gmail account for the reminders, for example `tnbcsr.reminder@gmail.com`.
2. In that account, turn on **2-Step Verification** ([myaccount.google.com/security](https://myaccount.google.com/security)). Google requires it for the next step.
3. Open [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), type the name `CSR reminders`, and click **Create**. Copy the 16-letter password.
4. Add the secrets: `GMAIL_USER` = the Gmail address, `GMAIL_APP_PASSWORD` = the 16-letter password.

### 3. Your email: `REMINDER_OWNER_EMAIL`
Your own email address. You receive reminders for projects that have no PIC yet, test emails, and copies of overdue dashboard updates.

### 4. Telegram bot for phone alerts: `TELEGRAM_BOT_TOKEN`
1. In Telegram, open **@BotFather** (the official one, with a blue tick) and send `/newbot`.
2. Give it a name, such as `TNB CSR Reminders`, and a username that ends in `bot`, such as `TNBCSRReminderBot`.
3. BotFather replies with a token like `123456789:AAH...`. Save it as the secret `TELEGRAM_BOT_TOKEN`.
4. Put the bot's username in `config.js` (on GitHub: open `config.js`, click ✏ **Edit**), for example `telegramBot: "TNBCSRReminderBot",` then **Commit changes**. This turns on the **Copy link** button for PICs in the dashboard.

### 5. Send a test
1. Open the repository's **Actions** tab → **PIC reminders** → **Run workflow**.
2. Choose **test** and click **Run workflow**. Everything due today is sent **to you only**, marked `[TEST]`, and nothing is recorded, so the PICs still get their real reminders.
3. If you linked your own Telegram (see below), the test alert arrives there too.

After that, it runs by itself every hour (most runs only check for new Telegram sign-ups; reminders go out once a day).

## Adding PICs

1. In the dashboard, edit a project and fill in **PIC** and **PIC email**. Add the programme / ceremony date if it is missing.
   To give a whole pillar the same PIC, open **Reminders** and use **Set the PIC for a whole pillar** at the bottom. It fills only projects without a PIC, unless you tick **Also replace PICs already set**.
2. **For phone alerts:** open the project, and under **Reminders** click **Copy link**. Send that link to the PIC (for example on WhatsApp). They tap it, then tap **Start** in Telegram. The bot confirms within the hour.
3. A PIC who no longer wants Telegram alerts sends `/stop` to the bot.

Each link carries a random code that is saved with the project, so nobody can sign up for someone else's reminders by guessing their email. If you change a project's PIC email, the old link stops working and **Copy link** gives a new one. Projects saved before the bot was set up need to be edited and saved once to get their link.

A PIC's Telegram is linked by email, so one sign-up covers every project where that email is the PIC.

## Good to know

* **The job's log is public** (the repository is public), so it only prints counts, never project names or emails.
* **GitHub pauses scheduled jobs after 60 days with no changes to the repository.** GitHub emails you before that happens. If it pauses, open **Actions → PIC reminders** and click **Enable workflow**.
* Gmail can send up to 500 emails a day, far more than this needs.
* The job keeps its records in Firestore under `reminderLog`, `reminderTelegram` and `config/reminderState`. The dashboard can't read or change them, and your Firestore rules don't need any change.
* To change the timings, edit the numbers at the top of `reminders.js`.
