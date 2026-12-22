// Dashboard settings. If you copied this dashboard from the template, replace the values below with your own
// (step by step in TEMPLATE.md). None of these values are secret: your data is protected by your Firestore rules.
export const CONFIG = {
  // The web address this copy runs at, without https:// (for example "your-github-name.github.io").
  // The dashboard only connects to the Firebase project below when it is opened at this address,
  // so a fresh copy never touches the original dashboard's database by mistake.
  siteHost: "mukhrizbasar.github.io",

  // Your Firebase web app settings (Firebase console > Project settings > Your apps > Web app > Config).
  firebase: {
    apiKey: "AIzaSyCg6AN7zSiCVydvf5bCLwW9svtLYeSnt7k",
    authDomain: "csr-solar-dashboard.firebaseapp.com",
    projectId: "csr-solar-dashboard",
    appId: "1:476559184445:web:f2392d7902b8f255431054"
  },

  // Name shown at the top of the page and in the browser tab.
  title: "TNB CSR Dashboard",
  // Short name shown above the title and in exported file names.
  shortName: "TNB CSR",

  // Username of your Telegram reminder bot (for PIC phone alerts), e.g. "TNBCSRReminderBot". Leave "" until it is set up (REMINDERS.md).
  telegramBot: "TNBCSRReminderBot",

  // Google Maps JavaScript API key. Leave empty ("") to use the free OpenStreetMap map.
  googleMapsKey: ""
};
