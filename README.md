# Ledger — Native Android Budget App

This turns the Ledger budget app into a real Android app using **Capacitor**.
Your data is stored in the app's own private storage on the phone (via the
Capacitor Preferences plugin). It survives reboots and is not browser site-data,
so it won't be wiped by clearing a browser. There is also a Backup/Restore
button inside the app that writes a `.json` file to your phone for safekeeping.

---

## What you need (one-time setup on a computer)

1. **Node.js** (v18 or newer) — https://nodejs.org  (the LTS version is fine)
2. **Android Studio** — https://developer.android.com/studio
   - During install, let it install the **Android SDK** and an emulator if you
     want to test without a phone.
3. **Java JDK 17** — Android Studio bundles this, so you usually don't need a
   separate install.

> You build the app on a computer (Windows, macOS, or Linux), then install the
> finished `.apk` on your Android phone. You don't need a paid developer account
> for personal use.

---

## Build steps

Open a terminal **inside this `ledger` folder**, then run:

```bash
npm install            # installs Capacitor
npx cap add android    # creates the native Android project
npx cap sync           # copies the app + plugins into it
npx cap open android   # opens the project in Android Studio
```

Then, in Android Studio:

1. Wait for it to finish "Gradle sync" (first time can take a few minutes).
2. Connect your phone by USB **with USB debugging on** (Settings → About phone →
   tap "Build number" 7 times to unlock Developer options → enable USB
   debugging), **or** start an emulator.
3. Press the green **Run ▶** button. The app installs and launches.

### To get an installable APK file (to keep / share)

In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
When it finishes, click **locate** — you'll get `app-debug.apk`, which you can
copy to your phone and tap to install (allow "install from unknown sources").

---

## Updating the app later

If you change `www/index.html`, run:

```bash
npm install            # picks up any new plugins (e.g. Filesystem, Share)
npx cap sync
```

then Run again from Android Studio.

> Note: this version added the Filesystem and Share plugins so "Export to Excel"
> and "Backup data" can save real files via Android's share sheet. The first
> rebuild after updating must run `npm install` so those plugins are installed.

---

## Notes

- **App name / icon:** set in `capacitor.config.json` (`appName`) and via Android
  Studio's image-asset tool for the icon.
- **App ID:** currently `com.ledger.budget` — change it in
  `capacitor.config.json` before your first `cap add android` if you want your own.
- **Where the data lives:** the app's private app-storage sandbox on the device.
  Uninstalling the app removes it — use the in-app **Backup** button first if you
  want to keep a copy.
