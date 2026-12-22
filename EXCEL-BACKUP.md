# Excel backup in Google Drive

Every 15 minutes or so, a GitHub job copies **all dashboard data** into one Excel
(.xlsx) file in your Google Drive:

- an **Info** sheet showing when the data was copied and how many records each programme has
- **one sheet per programme** (Solar, Tree for a Tree, Kenderaan, CKS, JEK, PBJ, PMR, Hoki...),
  with the same fields as the dashboard plus the map pin, Google Maps link, number of photos,
  last-updated time and who updated it

Adds, edits and deletes in the dashboard show up in the file at the next run. The
file is only re-uploaded when something changed, so **File > Version history** in
Google Drive doubles as a history of changes.

It is a **one-way backup**: anything typed into the Excel file is overwritten and
does not go back to the dashboard. Photos themselves are not copied (only the count).

It costs nothing: GitHub runs the job free for public repositories, and the Google
Drive API is free.

---

## One-time setup (about 15 minutes)

Use the Google account that owns the Firebase project `csr-solar-dashboard`.

### 1. Create the service-account key (skip if `FIREBASE_SERVICE_ACCOUNT` already exists)
The reminders job uses the same key, so you only do this once.

1. Open the [Firebase console](https://console.firebase.google.com/project/csr-solar-dashboard/settings/serviceaccounts/adminsdk)
   > **Project settings** > **Service accounts**.
2. Click **Generate new private key** > **Generate key**. A `.json` file downloads.
   Keep it private: it gives full access to the dashboard data.
3. In GitHub, open the repository > **Settings** > **Secrets and variables** > **Actions**
   > **New repository secret**.
   - Name: `FIREBASE_SERVICE_ACCOUNT`
   - Secret: open the `.json` file in Notepad, copy **everything**, and paste it.

### 2. Turn on the Google Drive API
Open [Google Drive API for csr-solar-dashboard](https://console.cloud.google.com/apis/library/drive.googleapis.com?project=csr-solar-dashboard)
and click **Enable**.

### 3. Put the backup file in your Google Drive
1. In Google Drive, click the gear > **Settings**. Make sure
   **"Convert uploads to Google Docs editor format"** is **off**. (The file must stay a real .xlsx.)
2. Upload `TNB CSR Dashboard - Backup.xlsx` (the starter file Claude gave you; any .xlsx file works,
   since it gets completely replaced). Put it in any folder you like.
3. Right-click the file > **Share**. Paste the service account's email address. It looks like
   `firebase-adminsdk-xxxxx@csr-solar-dashboard.iam.gserviceaccount.com` and is the
   `client_email` line in the `.json` key file. Choose **Editor**, untick **Notify people**, and click **Share**.
   (Google may warn that it is outside your organisation. That is fine.)
4. Open the file and copy its id from the address bar: the part between `/d/` and `/edit`.
   Example: `https://docs.google.com/spreadsheets/d/`**`1AbC...xyz`**`/edit`

### 4. Tell GitHub which file to use
GitHub > **Settings** > **Secrets and variables** > **Actions** > **New repository secret**:
- Name: `BACKUP_DRIVE_FILE_ID`
- Secret: the id from step 3.4

### 5. Run it once
GitHub > **Actions** > **Excel backup** > **Run workflow** > tick **Upload even if nothing changed**
> **Run workflow**. After about a minute the run turns green. Open the file in Drive:
the Info sheet shows the time of the copy.

From now on it runs by itself.

---

## Good to know

- **Delay:** GitHub sometimes starts scheduled jobs late, so the file can be 15 to 30 minutes behind.
  To copy right away, use **Run workflow** (step 5).
- **Keep the file where it is.** Moving or renaming it is fine. Deleting it, or making a copy and
  using the copy, breaks the link. If that happens, redo steps 3 and 4.
- **Opening in Excel:** in Drive, right-click > **Download**, or **Open with** > Google Sheets to view.
  If you open it in Google Sheets and save a Google Sheets copy, that copy does not update.
- **Older versions:** Drive keeps earlier versions of the file for 30 days (up to 100 versions).
  Right-click > **File information** > **Manage versions** > **Keep forever** on any version you want to keep.
- **Privacy:** the job's logs are public (the repository is public), so it only ever prints counts,
  never project data. The key and file id live in GitHub secrets, which nobody else can read.
- **Copies of this template:** the job does nothing until both secrets are set.

## If the run turns red

Open the failed run > **Back up dashboard data to Google Drive** and read the last line:

| Message says | Fix |
|---|---|
| Google sign-in with the service account failed | Step 1.3: paste the whole `.json` file again. |
| backup file was not found | Step 3.3 (share with the service account) or step 4 (file id). |
| Is the Google Drive API turned on | Step 2. |
| not an .xlsx file | The file was converted to a Google Sheet. Do step 3.1, upload a new .xlsx, then redo 3.3 to 4. |
| cannot edit it | Step 3.3: share as **Editor**, not Viewer. |
| Reading the dashboard data failed (HTTP 403) | The key belongs to a different Firebase project. Redo step 1. |
