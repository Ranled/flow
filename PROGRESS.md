# FLOW — Project Progress & Handoff Log

> **App Vision:** A friendly, uncluttered, screenshot-worthy mobile-first digital wallet & personal/multi-business money tracker showing **where, when, and how** your money flows — presented in an interactive **Phone Mockup** on the web first, ready to build into a mobile **APK** on command.

---

## Where We Left Off (Quick Resume)

- **Current Phase:** **Phase 3 Complete — Phone Mockup, 1:1 Blender 3D Mascot, Flow Aquarium Mini-Game Pet, Swimming Splash Intro, Interactive Spotlight Tour, Custom Titled Summaries (Highlighted Exact "Where"), Multi-Business, Default/Monochrome Themes & Talk with Flow AI Live at `http://localhost:5173/`**
- **Developer Credit:** **Developed by Raian Lee D. Vallejo** (displayed in the animated launch intro, onboarding welcome, stage footer, spotlight tour, and Settings).
- **How to Run Locally Anytime:** Run `npm run dev` in `c:\Users\User\Desktop\FLOW` and open `http://localhost:5173/`.
- **Color Palette & Theme Toggle (`/settings` + Stage Controls):**
  - **Default Theme (`default`):** Luminous **yellowish-white** background (`#FCFBF4` with soft lemon-white to gray-blue top aura), crisp white cards (`#FFFFFF`), **grayish-blue** tinted surfaces & accents (`#E9EEF4`, `#4E647D`), and sleek matte **black** (`#111318`) hero cards & primary controls.
  - **Monochrome Theme (`monochrome`):** Pure architectural black, white, and neutral grays (`#F9F9FA`, `#FFFFFF`, `#0A0A0B`) toggleable in 1 tap from `/settings` or the Phone Stage controls.
- **3D Mascot Collection (`public/mascots/flow-3d-*.png`, transparent PNGs) + Classic 2D Suits (`flow-*.jpg`):**
  - **Alive Peeking 3D Mascot (`flow-3d-peeking.png`):** Perches directly on top of the main Home & Quick Log card rim (gentle breathing, subtle 3D pointer tilt, tap-to-hop + rising water droplets + live contextual tips!).
  - **3D Plush Icons:** `flow-3d-coach.png` (default primary 3D icon), `flow-3d-happy.png` (payday/goals celebration), `flow-3d-focused.png` (Statistics & Select-to-Summary analyst).
  - **All 4 Classic 2D Suits** remain selectable in `/mascot`!
- **Multiple Separate Businesses (`Personal` vs. `Site Works Co.` / `Brew & Bake Kiosk` / `+ Add business`):**
  - Strict isolation per business (`businessId` stamped on wallets, categories, transactions, guards, and goals).
  - `Site Works Co.` includes the exact ₱3,300 Select-to-Summary demo (`Construction ₱1,000`, `Food ₱1,000`, `Transportation ₱1,000`, `Gas ₱300`).
  - `Brew & Bake Kiosk` provides a clean second isolated business (`Kiosk Cash Register`, `Kiosk GCash`, coffee/pastries/rent/sales).
- **Phone Mockup Stage (`src/ui/shell/AppShell.tsx`):**
  - Centered `396px` matte-black interactive Phone Mockup frame (Dynamic Island, `9:41` status bar, pinned 4-tab + `+` dock, contained bottom sheets & toasts) alongside clean Stage Controls (`Default | Monochrome`, `Personal | Business`, `Phone mockup | Full width`, quick route jumps). On real phones (`<540px`), automatically goes edge-to-edge native.
- **Talk with Flow AI Companion (`/chat` — `src/core/flowAiEngine.ts`, `src/ui/mascot/FlowAnimatedStage.tsx`, `src/ui/routes/chat/`):**
  - Clickable right from the **3D Focused Flow insight banner** on Statistics (`/insights`), from the peeking Flow speech bubble on Home (`/`), from 3D Mascot Studio (`/mascot`), and from Stage Controls (`Ask Flow`).
  - **7 animated 3D reactions** (`curious` + typing wiggle, `thinking` + rising water-thought bubbles, `happy` / `excited` squish-hop + droplet accents, `analyst` lean-in sway, `coach` warm nod, `careful` wobble + sweat drop), plus tap-to-poke interaction.
  - **100% Data-Grounded Local Financial Brain** (works offline & instantly across Personal + ALL businesses: stats breakdowns, affordability checks for any PHP amount, multi-business comparison `Site Works Co.` vs `Brew & Bake Kiosk`, instant Custom Summaries, concrete savings math examples & tips, 1-tap action links) + **Optional Gemini 2.5 Flash BYOK** (`src/adapters/web/webAiClient.ts`) inside the Chat AI sheet!
- **Flow Aquarium Pet Mini-Game (`/aquarium` — `src/core/aquarium.ts`, `src/ui/routes/aquarium/AquariumTank.tsx`, `src/ui/routes/aquarium/index.tsx`):**
  - Accessible from Home (`Flow Aquarium` live status banner), 3D Mascot Studio, Desktop Sidebar, and Phone Stage Quick Jump.
  - **Live 60fps Swimming Tank & Tap-to-Feed:** Fish swim smoothly with swaying kelp, caustics, and rising air bubbles; clicking `Feed` or tapping directly inside the water drops golden pellets that living fish chase and eat with `+Fed` pop bursts.
  - **Wealth-Driven Rarity, Size & School Multiplication:** `<= ₱0` = **Perished** (murky water, belly-up ghostly fish with halo + `Revive` income link); low funds (`₱1–₱2,999`) = **Common Skinny Minnow** (visibly smaller & skinnier); higher wealth evolves through **Uncommon** (`₱3k+`), **Rare** (`₱15k+`, **2 fish** + sparkles), **Epic** (`₱50k+`, **3 fish** + royal crown), and **Legendary** (`₱150k+` **5 fish**, `₱300k+` **6 fish**). Includes a live-defaulting wealth preview bar (`Live balance`, `₱0 Dead`, `₱1.2k Skinny`, `₱35k Rare`, `₱85k Epic`, `₱250k Legend`) to test every state instantly.
  - **Per-Fish Naming & Live 3D Blender Inspect Card:** Every fish has a persistent custom name (editable inline) displayed above its swimming sprite and in the school roster, paired with our real Blender 3D `<FlowLiveCharacter>` whose expression reacts live to feeding, hunger, and wealth.
- **iOS Native Project & iPhone PWA Ready (`ios/`, `.github/workflows/ios-build.yml`, `public/manifest.webmanifest`):**
  - Scaffolded native **Capacitor iOS Xcode project** (`ios/App/App.xcodeproj`, `com.raianvallejo.flow`, iOS 16+) with opaque 1024×1024 3D Flow `AppIcon`, warm `#FCFBF4` `Splash` images, dark status bar (`UIStatusBarStyleDarkContent`), and `ios.contentInset: 'never'` for crisp Dynamic Island / safe-area alignment.
  - Added **GitHub Actions macOS build workflow** (`.github/workflows/ios-build.yml`) that runs `npx cap sync ios` + `xcodebuild` on `macos-15` to package a downloadable `FLOW-Money-Tracker-unsigned.ipa` (ready for AltStore / Sideloadly or Xcode signing).
  - Configured **Full-Screen iPhone PWA ("Add to Home Screen")** with `public/manifest.webmanifest`, `public/sw.js` (prod-only offline service worker), opaque `180×180` `apple-touch-icon.png`, iOS standalone meta tags in `index.html`, and automatic edge-to-edge standalone mobile detection in `AppShell.tsx`.
- **Android APK Ready (`FLOW-Money-Tracker.apk`):**
  - Built locally via **Capacitor + Gradle 9.8.2** (`com.raianvallejo.flow`, v1.0, `minSdk 26`, `targetSdk 37`) from the verified production web bundle (`dist/`).
  - Includes native edge-to-edge detection (`Capacitor.isNativePlatform()`), safe-area insets, Android hardware Back button handling (`@capacitor/app`), custom 3D Flow Coach launcher icons (`mipmap-*`), and warm `#FCFBF4` splash screens.
  - Raw Blender source saved safely in `blender/flow-mascot.blend` so only the runtime `flow-mascot.glb` ships inside the APK.
  - To rebuild anytime after web changes: `npm run cap:sync`, then run `.\gradlew.bat assembleDebug` in `android/`.

---

## Verified Test & Build Status

- `npm test` (`vitest run`): **18/18 passing** (PHP formatting, Personal vs. Business isolation, Multi-Business `Site Works Co.` vs `Brew & Bake Kiosk` isolation, `₱3,300` Select-to-Summary builder, legacy theme migration, `flowAiEngine` AI Q&A/affordability/business comparison tests, and 3 Flow Aquarium wealth-rarity/death/feeding/renaming tests).
- `npm run build` (`tsc -b && vite build`): **Clean 0 errors**.
- Live browser visual verification across Phone Mockup, Alive Peeking 3D Mascot, Default & Monochrome themes, Statistics area chart, Multi-Business switcher, and 3D Mascot Studio.

---

## Changelog

### 2026-12-17
- **Generated** 4 transparent 3D Pixar/Blender-style FLOW mascots (`flow-3d-peeking.png`, `flow-3d-coach.png`, `flow-3d-happy.png`, `flow-3d-focused.png`) inspired by the Hushroom 3D plush & translucent aesthetic.
- **Redesigned** FLOW into an interactive **Phone Mockup** web app matching Reference Image 1 (Home 4 circular actions + Statistics smooth area chart + Wallet hero card), Image 2 (alive 3D mascot peeking over card rim), Image 3 (yellowish-white, grayish-blue & black palette + goal bars), and Image 4 (3D emotional transformation studio).
- **Added** 1-tap **Default vs. Monochrome** theme switcher in `/settings` and Stage Controls.
- **Added** **Multiple Businesses** (`Site Works Co.`, `Brew & Bake Kiosk`, plus `+ Add business`) with strict isolated ledgers, wallets, custom categories, and summaries.
- **Added** **"Talk with Flow" AI Companion (`/chat`)** — clicking the Statistics insight banner (or Home peeking Flow) jumps straight into animated multi-reaction 3D chat powered by real ledger data + optional Gemini BYOK.
- **Added** **Swimming Flow Wave & Money Coins Splash Intro** (`FlowSplashIntro.tsx`) with **`Developed by Raian Lee D. Vallejo`** credit + `Intro` replay button, plus **6-Step Interactive Spotlight Onboarding Tour** (`FlowSpotlightTour.tsx`) with animated 3D Flow reactions and shadowed cutouts highlighting every main control.
- **Upgraded** **Custom Summary (`/summary`)** with `+ Add expense` (custom title + amount + optional Save to ledger), inline `Edit items` drawer, smooth animations, and a **Highlighted "Where it went"** block showing every exact item/origin & amount (`₱X for <Exact Place/Item>`) directly under each category bar.
- **Built** **True 1:1 Blender + Three.js 3D Living Flow (`public/models/flow-mascot.glb`, `public/models/flow-mascot.blend`, `FlowLiveCharacter.tsx`)** — sculpted 1:1 from `flow-3d-coach.png` in Blender 4.5.3 LTS with sculpted fish scales on temples & tail flank, embedded PBR normal/color maps (micro-plush skin, woven camel wool blazer with notched lapels & pocket flaps, pebbled bifold black leather wallet with snap strap, slate silk tie with pointed tip), giant recessed glassy obsidian-espresso eyes with softbox catchlights, pearlescent frosted fin rays, and 3/4 hero pose sweeping the tail gracefully out — rendered live at 60fps in WebGL with drag-to-turn orbit, autonomous blinking, gaze tracking, and 6 true 3D expressions (`Curious`, `Smile`, `Thinking`, `Sad`, `Angry`, `Surprised`).
- **Upgraded** **Zero-Overlap Swimming Flow Launch Intro (`FlowSplashIntro.tsx`)** — rebuilt into a strict 3-band flexbox layout (Band 1: lively multi-crest swimming Flow + outer-lane bubbles; Band 2: protected overlap-free `FLOW · Money Tracker` + `Enter FLOW` band; Band 3: 3 multi-speed rolling ocean waves + 6 3D-spinning `₱` money coins + `Developed by Raian Lee D. Vallejo` credit).
- **Added** **Flow Aquarium Mini-Game Pet (`/aquarium`)** — live 60fps swimming tank where Flow mascots chase & eat dropped food pellets, evolve across 6 wealth-driven rarity tiers (`Perished` -> `Common Skinny Minnow` -> `Uncommon` -> `Rare` -> `Epic` -> `Legendary`), shrink/get skinny on low funds, perish belly-up at `₱0`, multiply up to 6 fish as balances grow, support persistent custom naming/renaming per fish, and feature a live Blender 3D inspect card.
- **Built** **Installable Android APK (`FLOW-Money-Tracker.apk`)** — wrapped FLOW with Capacitor (`@capacitor/core`, `@capacitor/android`, `@capacitor/app`), generated all 15 custom 3D Flow launcher icons & 11 warm-cream splash screens, added native Android Back button & safe-area handling, moved raw `.blend` source to `blender/`, and verified APK signature with `apksigner`.
- **Added** **iOS Native Xcode Project (`ios/`), GitHub Actions macOS `.ipa` Workflow (`.github/workflows/ios-build.yml`), & Full-Screen iPhone PWA (`public/manifest.webmanifest`, `public/sw.js`, `public/icons/*`)** — opaque 1024px iOS AppIcon, warm `#FCFBF4` iOS splash screens, iPhone `apple-touch-icon`, standalone display detection in `AppShell.tsx`, and CI workflow for compiling `.ipa` on macOS runners.
- **Upgraded** **Logo, From-Scratch First Launch, Dual Persistence & Landing Page Downloads** — applied the new orange squircle Flow logo (`public/logo.png`, `flow-icon.png`, Android adaptive/round/legacy icons, iOS 1024px AppIcon & splashes, PWA icons); switched first open to a 100% clean scratch state (`createBlankInitialSnapshot` -> `Intro` -> `3-step Onboarding & Setup` -> `Home` + 1-time Spotlight Tour); added dual `localStorage` + `IndexedDB` persistence (`webStorage.ts`); rebuilt `FLOW-Money-Tracker.apk` (`16.13 MB`); switched to `capacitor.config.json` + Node 24 macOS CI workflow publishing `FLOW-Money-Tracker.ipa` + APK to GitHub Releases; and updated the landing page with Android APK + iOS IPA downloads.
