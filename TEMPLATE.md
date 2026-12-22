# Make your own copy of this dashboard

This guide is for anyone who wants their own CSR dashboard, with their own data and their own sign-in list, built from this one.
You don't need to write code. You need a **Google account** and a **free GitHub account** (sign up at https://github.com/signup). It takes about 30 minutes.

**What you get:** the full dashboard (map, status pipeline, charts, filters, photos, Excel import and export), running free on GitHub Pages, with your data in your own free Firebase database.

**What you don't get:** none of the original dashboard's records, photos or sign-in list. Those live in the original owner's Firebase, not in this repository. Your copy starts empty.

---

## Step 1. Copy the repository
1. Sign in to GitHub and open https://github.com/mukhrizbasar/TNB-CSR-dashboard
2. Click the green **Use this template** button, then **Create a new repository**.
   (No such button? Click **Fork** instead. It works the same way for this guide.)
3. **Owner:** your account. **Repository name:** anything, for example `csr-dashboard`. This name becomes part of your web address.
4. Choose **Public**. GitHub Pages is free only for public repositories on free accounts. Your data is still private, because it is kept in Firebase, not in the repository.
5. Click **Create repository**.

Your dashboard's address will be `https://YOUR-GITHUB-NAME.github.io/REPOSITORY-NAME/`. Write it down.

## Step 2. Create your Firebase project (database and sign-in)
1. Go to https://console.firebase.google.com and click **Create a project**. Any name works. Google Analytics is not needed.
2. In the left menu, **Build > Firestore Database > Create database**. Pick a location near you (in Malaysia, `asia-southeast1 (Singapore)`) and start in **production mode**.
3. Still in Firestore, open the **Rules** tab. Delete everything there, paste the whole contents of the `firestore.rules` file from your repository, and click **Publish**.
4. Open the **Data** tab and click **Start collection**:
   - Collection ID: `config`, then Document ID: `access`
   - Add field `editors`, type **array**: your Google email in lowercase. Add more people who may edit.
   - Add field `viewers`, type **array**: emails that may only look (can be left empty).
   - Add field `publicRead`, type **boolean**, value `false`. Set it to `true` only if anyone with the link may see the data. Keep `false` if your records hold names or addresses.
   - Click **Save**.
5. **Build > Authentication > Get started**. Choose **Google**, switch it on, pick your support email, and **Save**.
6. Click the gear icon **Project settings > General**. Under **Your apps**, click the web icon `</>`, give it any nickname, and click **Register app** (Firebase Hosting is not needed). You now see a block of settings with `apiKey`, `authDomain`, `projectId` and `appId`. Keep this page open for the next step.

## Step 3. Put your settings in config.js
1. In your new GitHub repository, click the file **config.js**, then the pencil icon (**Edit this file**).
2. Change these lines, keeping the quote marks:
   - `siteHost`: `YOUR-GITHUB-NAME.github.io` (your GitHub name, in lowercase, with no `https://` and no repository name)
   - `apiKey`, `authDomain`, `projectId`, `appId`: copy each one from the Firebase page in step 2.6
   - `title`: the name to show at the top, for example `ABC Foundation CSR Dashboard`
   - `shortName`: a short version, for example `ABC CSR`
3. Click **Commit changes**, then **Commit changes** again.

Until you do this, your copy shows "Setup needed" and does not connect to any database. It never connects to the original dashboard's database.

## Step 4. Turn on the website (GitHub Pages)
1. In your repository, open **Settings > Pages**.
2. Under **Build and deployment**, Source: **Deploy from a branch**. Branch: `main`, folder `/ (root)`. Click **Save**.
3. Wait one or two minutes, then refresh the page. It shows "Your site is live at ...". That is your dashboard's address.

## Step 5. Allow sign-in from your website
1. In Firebase, **Build > Authentication > Settings > Authorized domains > Add domain**.
2. Type `YOUR-GITHUB-NAME.github.io` (no `https://`, no repository name) and click **Add**.

## Step 6. Open your dashboard and add your data
1. Open your dashboard's address and click **Sign in with Google** with the email you put in `editors`.
2. The note at the top should say "Live. You can edit". The dashboard is empty.
3. Add records in either way:
   - **One at a time:** pick a pillar and a programme along the top, then click **+ Add**.
   - **From Excel:** add one record by hand, click **Export to Excel**, and use the downloaded sheet as your template. Fill in your rows with the same column names, then open the same programme and click **Import list**. Importing the same file twice is safe: records already there are skipped.
4. Records imported from Excel have no map pin yet. Open each one, click **Edit**, then **Pick on map**.

## Step 7. Share it
- Send your dashboard's address to your team.
- To let someone edit or view, add their Google email to `editors` or `viewers` in Firestore **Data > config > access**. They sign in with that Google account.

How to use the dashboard day to day (filters, photos, export, years) is in [SETUP.md](SETUP.md), from "Day-to-day" onwards.

---

## Something not working?
| What you see | What to do |
|---|---|
| "Setup needed: this copy still has the original dashboard's settings" | Step 3: `siteHost` must be your own `YOUR-GITHUB-NAME.github.io`, and the Firebase values must be yours. |
| "Setup needed: add the Firebase settings" | Step 3: the Firebase values in `config.js` are empty or still placeholders. |
| Sign-in window says `auth/unauthorized-domain` | Step 5: add your `github.io` address to Authorized domains. |
| "Your account doesn't have access yet" | Step 2.4: your email isn't in `editors` or `viewers`, or has capital letters. Use lowercase. |
| Signed in but "View only" | Your email is in `viewers` but not in `editors`. |
| Page shows 404 | Step 4: wait a few minutes after turning on Pages, and check the address uses your repository name. |
| A change to `config.js` doesn't show | Wait a minute for GitHub Pages to update, then refresh with **Ctrl+F5** (Cmd+Shift+R on Mac). |

## Changing the programmes (optional, needs someone comfortable editing code)
The pillars, programmes, form fields and statuses are TNB's. They are defined near the top of `app.js`, in `PILLARS` and `PROGRAMMES`. You can rename them or change their fields there. If you only want different names in the header, `title` and `shortName` in `config.js` are enough.

## Free limits
Firebase's free plan (Spark) gives 1 GB of storage and 50,000 reads a day, which covers a team of dozens and about 3,000 photos. No credit card is needed. GitHub Pages is free for public repositories.
