# FLOW — Google Play Store Submission Kit (`v1.0.0`)

Everything you need to upload **FLOW** (`com.raianvallejo.flow`) to Google Play Console, pass Closed Testing (Personal Account 12-testers / 14-days rule), and launch to Production.

---

## 1. Ready-to-Upload Files

| Purpose | File Path | Notes |
| :--- | :--- | :--- |
| **Play Store App Bundle (`.aab`)** | `play-store/FLOW-v1.0.0-playstore.aab` | Signed with your release upload key (`versionCode 4`, `versionName 1.0.0`, `targetSdk 37`) |
| **In-Place Upgrade APK (for your phone)** | `FLOW-Money-Tracker-v1.0.0-upgrade.apk` *(also copied to `FLOW-Money-Tracker.apk`)* | Signed with the same debug key as your prototype (`versionCode 4`) so it updates **without deleting your data** |
| **Hi-Res App Icon (512×512 PNG)** | `play-store/assets/app-icon-512x512.png` | Upload in **Main store listing → App icon** |
| **Feature Graphic (1024×500 PNG)** | `play-store/assets/feature-graphic-1024x500.png` | Upload in **Main store listing → Feature graphic** |
| **Phone Screenshots (6 PNGs)** | `play-store/assets/screenshots/01-*.png` … `06-*.png` | Upload in **Main store listing → Phone screenshots** |
| **Privacy Policy Page (for Vercel)** | `public/privacy.html` (mapped to `/privacy` in `vercel.json`) | Live URL after Vercel deploy: `https://flow-offlinemoneytracker.vercel.app/privacy` |

> **CRITICAL — BACK UP YOUR UPLOAD KEYSTORE!**
> Your release signing files are stored locally (and excluded from Git):
> - `android/upload-keystore.jks`
> - `android/keystore.properties`
>
> Copy both files into a secure backup (e.g., encrypted cloud drive, password manager, or USB drive). You will need them for every future Play Store update.

---

## 2. Pre-Flight Checklist (Do Before Play Console Upload)

1. **Deploy your Vercel website** (push your latest commit so `public/privacy.html` and `vercel.json` go live), then open `https://flow-offlinemoneytracker.vercel.app/privacy` in your browser and confirm it loads cleanly.
2. **Test the in-place upgrade on your own phone first:**
   - Install `FLOW-Money-Tracker-v1.0.0-upgrade.apk` directly over your current FLOW app (your data will stay 100% intact).
   - Open **Settings → Backup JSON**, choose a folder (e.g. `Downloads` or `Documents`), and save your backup file.
   - Verify the file appears in that folder in your phone's Files app.
   - *(Later, when you install the official Play Store version, Android will require uninstalling the debug prototype first—then you simply tap **Restore JSON** and pick that exact file!)*

---

## 3. Google Play Console — Create App & Store Listing

### Create App
- **App name:** `FLOW: Offline Money Tracker` *(27 / 30 chars)*
- **Default language:** English (United States)
- **App or game:** App
- **Free or paid:** Free
- **Declarations:** Check Developer Program Policies & US export laws.

### Main Store Listing (Copy-Paste)
- **App name (max 30 chars):**
  ```
  FLOW: Offline Money Tracker
  ```
- **Short description (max 80 chars):**
  ```
  Private offline money tracker for personal & business budgets, goals & local AI.
  ```
  *(80 / 80 chars)*
- **Full description (max 4,000 chars):**
  ```
  Take full control of your money without giving up your privacy. FLOW is a calm, 100% offline-first personal and business money tracker designed to make daily expense tracking effortless, visual, and completely private.

  WHY FLOW?
  • 100% Offline & Private — No accounts, no bank logins, no cloud servers, and no ads. Your financial records stay strictly on your device.
  • Personal & Business Workspaces — Keep your personal spending and business ledgers cleanly separated with custom wallets, categories, and business logos.
  • Savings Goals & Dream Vault — Create visual savings goals with custom photos, track progress at a glance, and celebrate completed milestones on your Trophy Shelf.
  • Live 3D Savings Aquarium — Watch your savings come to life with your own interactive 3D aquarium companion and rare fish unlocked as your balance grows.
  • Local Flow AI Assistant — Ask questions about your spending habits, cash flow, and budgets using a built-in on-device assistant that never sends your data anywhere.
  • Clear Summaries & Insights — View clean breakdowns by category, wallet, and time range, and export shareable PNG summary cards or CSV spreadsheets anytime.
  • Full Data Ownership — Back up your entire ledger to a JSON file in any folder you choose, and restore it whenever you switch devices.
  • Distraction-Free Design — Switch seamlessly between warm vibrant themes and calm Monochrome focus mode.

  Built by Raian Lee D. Vallejo for people who want a fast, beautiful, and genuinely private finance companion.
  ```
- **App category:** `Finance`
- **Tags (choose up to 5):** `Finance`, `Budgeting`, `Expense tracker`, `Personal finance`, `Money manager`
- **Store listing contact details:**
  - **Developer name:** `Raian Lee D. Vallejo`
  - **Email address:** `vallejoraianlee.dev@gmail.com` *(you can change this anytime later in Play Console)*
  - **Website:** `https://flow-offlinemoneytracker.vercel.app/`
  - **Phone number:** *(Optional — leave blank unless required)*

---

## 4. App Content & Policy Declarations (Exact Answers)

Go to **Monitor and improve → Policy and programs → App content** and complete each item:

1. **Privacy Policy:**
   - URL: `https://flow-offlinemoneytracker.vercel.app/privacy`
2. **App Access:**
   - Select: **All functionality in my app is available without any access restrictions** (no login required).
3. **Ads:**
   - Select: **No, my app does not contain ads.**
4. **Content Rating (IARC):**
   - Email: `vallejoraianlee.dev@gmail.com`
   - Category: **Utility, Productivity, Communication, or Other**
   - Violence / Sexual / Language / Controlled Substances / Gambling / User-generated sharing / Location sharing / Digital purchases: **No** to all.
   - Expected rating: **Everyone (E) / PEGI 3**.
5. **Target Audience & Content:**
   - Age groups: **18 and over** *(or 13–15, 16–17, 18+ — selecting **18 and over** avoids strict Families Policy review delays while still being open to general users)*.
   - Appeal to children: **No**.
6. **News Apps:** **No**.
7. **COVID-19 Contact Tracing / Status:** **No**.
8. **Data Safety:**
   - Does your app collect or share any of the required user data types? → **No**.
   - *(Because FLOW stores all data locally on-device and sends zero data off-device, you do not need to declare any collected/shared data types.)*
9. **Government Apps:** **No**.
10. **Financial Features:**
    - Select: **My app doesn't provide any financial features** *(Read Google's list carefully: Google's "Financial features" declaration applies to regulated services like Banking, Loans, Cryptocurrencies, Stock trading, Insurance, Digital wallets holding real money, or Payment transfers. Purely offline manual expense/budget trackers that do not move money or connect to banks select **"My app doesn't provide any financial features"**.)*
11. **Health:** **My app does not have any health features.**
12. **Advertising ID:** **No** (FLOW does not use the Advertising ID).

---

## 5. Personal Account Closed Testing Playbook (12 Testers / 14 Days)

Because you have a **Personal** Google Play Developer account, Google requires a Closed Test before unlocking Production:

1. In Play Console, go to **Test and release → Testing → Closed testing**.
2. Click **Manage track** on the default **Closed testing - Alpha** track (or create a new closed track).
3. **Countries / regions:** Select your target countries (e.g., Philippines + Worldwide / All countries).
4. **Testers:**
   - Create an email list (or Google Group) with **15–20 real Gmail addresses** (invite a few extra beyond 12 in case someone forgets to opt in).
   - Save changes.
5. **Create new release:**
   - Enable **Google Play App Signing** when prompted (recommended default — let Google manage and protect your app signing key).
   - Upload **`play-store/FLOW-v1.0.0-playstore.aab`**.
   - **Release name:** `1.0.0 (4)`
   - **Release notes (`en-US`):**
     ```
     Initial Play Store release of FLOW — Private Offline Money Tracker:
     • Personal & Business workspaces with custom categories, wallets & logos
     • Visual Savings Goals (Dream Vault) with photo cropper & Trophy Shelf
     • Interactive 3D Savings Aquarium & Local Flow AI assistant
     • Native folder picker for JSON backups, CSV exports & PNG summary cards
     ```
   - Click **Next → Save → Go to Publishing overview → Send changes for review**.
6. **Once Google approves the Closed Test (usually 1–3 days):**
   - Copy the **Join on Android** or **Join on the web** opt-in link from the Closed Testing → Testers tab.
   - Send it to your 12+ testers. Each tester must:
     1. Open the link and click **Become a tester** (opt in).
     2. Download **FLOW** from Google Play.
     3. Open and use the app occasionally over **14 continuous days** without opting out.
7. **After 14 continuous days with ≥12 opted-in testers:**
   - Go to **Dashboard → Apply for production access**, answer the short questions about your closed test feedback and app readiness, and submit!
   - Once approved (usually 1–3 days), promote your release to **Production** — and FLOW is officially live on the Google Play Store!
