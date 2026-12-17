# FLOW — Parallel Web MVP Build Plan

> **Goal:** Ship the React + Vite + TypeScript Web MVP rapidly using a parallel multi-agent Swarm with **zero file conflicts**, strict **Personal vs. Business Mode** isolation, **Flow Coach Blazer** (`public/mascots/flow-coach-blazer.jpg`) as default mascot & app icon, instant **Select-to-Summary** demo readiness on first launch, and 100% Expo-portable logic in `src/core/`.
> **Upstream Specs:** [design-system.md](design-system.md) · [ux-routes.md](ux-routes.md) · `docs/core-architecture.md` · `docs/mascot-playbook.md`

---

## 1. Tech Stack & Canonical Build Decisions

| Concern | Choice | Why |
| --- | --- | --- |
| **Framework & Bundler** | React 19 + TypeScript 5 + Vite 6 | Instant HMR, fast static build, clean TypeScript enforcement. |
| **Routing** | `react-router-dom` v7 (`createBrowserRouter`) | Exact 1-to-1 URL parity with future Expo Router (`app/`). |
| **State Store** | `zustand` v5 (injecting `StorageAdapter`) | Zero React Context re-render storms; runs verbatim in Expo later. |
| **Icons** | `lucide-react` (`strokeWidth={1.75}`) | Crisp rounded-stroke SVGs — zero OS emojis as UI icons. |
| **Card PNG Export** | `html-to-image` (`toPng` / `toBlob`) | Accurate WYSIWYG PNG export for `/summary` & `/share` cards. |
| **Styling** | `tokens.css` + `global.css` + co-located `*.module.css` | 100% OKLCH token fidelity, `@media (hover: hover)`, zero shared CSS conflicts across parallel agents. |
| **Unit Testing** | `vitest` (pure TS tests in `src/core/`) | Verifies minor-unit money math, workspace isolation, and `summaryBuilder` in < 1s. |
| **First-Launch Boot** | Pre-seeded Demo Mode (`onboarded: true`, `demoMode: true`) | User lands directly on `/` and can test **Select-to-Summary**, **Personal ↔ Business**, **Privacy Blur**, and **Screenshots** within 5 seconds (`/welcome` stays 1 click away via Settings or `"Start Fresh"`). |

### Canonical Responsive Breakpoints & Global Shortcuts
- **Mobile (`< 768px`):** Floating glass bottom dock (`64px + env(safe-area-inset-bottom)`) with **4 tabs** (`Home`, `Activity`, `Wallets`, `Insights`) + centered elevated **`+`** Tailored Navy pill (`52px`); top bar holds sliding `[ Personal | Business ]` pill, Privacy Shield (`Eye`), and Settings (`Gear`).
- **Tablet (`768px – 1023px`):** Slim `80px` left icon rail + top `+` CTA; centered `max-width: 720px` canvas.
- **Desktop (`>= 1024px`):** Fixed `236px` left sidebar rail (`FLOW` wordmark, `[ Personal | Business ]` pill, `+ Log Flow (N)`, 4 Primary tabs, hairline divider, Secondary links: `Flow Guards`, `Savings Pots`, `Custom Summary`, `Share Studio`, `Flow Wardrobe`, `Settings`); centered `max-width: 1040px` editorial canvas.
- **Business Mode Cue:** `2px` top viewport hairline (`--color-business-rail`), Tailored Slate-Navy active pill thumb, `/add` Scope Lock badge, and `BUSINESS LEDGER` mono stamp on receipts/summaries.
- **0ms Keyboard Shortcuts (Desktop):** `N` → `/add`, `P` → toggle Privacy Blur, `W` → toggle Personal/Business workspace, `/` → focus `/activity` search, `Esc` → close sheet/modal.

---

## 2. Exact React Router Route Table (All 13 Routes + Fallback)

Every screen maps 1:1 to a dedicated folder under `src/ui/routes/`. All routes except `/welcome` render inside `<AppShell />` (which hosts the responsive dock/rail, top workspace & privacy chrome, `<ToastHost />`, and global hotkeys).

| # | URL Path | Route Component | Query Params / State | Shell Chrome | Active Nav Highlight | Default Mascot Suit (Auto-Tailored) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `/` | `HomeRoute` | — | Full Shell (Dock / Rail) | Tab 1: `Home` | `coach-camel` *(Personal)* / `ceo-navy` *(Business)* |
| 2 | `/add` | `AddFlowRoute` | `?type=expense\|income\|transfer&wallet=&goal=&category=&workspace=` | Sheet/Modal over Shell | Center `+` | Dynamic: `coach-camel` / `tuxedo-midnight` (Income) / `ceo-navy` (Transfer) |
| 3 | `/activity` | `ActivityRoute` | `?q=&type=&wallet=&category=&month=YYYY-MM` | Full Shell + Select Action Pill | Tab 2: `Activity` | `coach-camel` / `ceo-navy` *(subtle)* |
| 4 | `/activity/:id` | `ReceiptDetailRoute` | Param `:id` | Back Top Bar (Dock hidden on mobile) | Tab 2: `Activity` | Context-matched (`coach-camel` / `analyst-pinstripe` / `tuxedo-midnight`) |
| 5 | `/wallets` | `WalletsRoute` | — | Full Shell + `[Wallets \| Pots]` pill | Tab 3: `Wallets` | `coach-camel` *(Personal)* / `ceo-navy` *(Business)* |
| 6 | `/goals` | `GoalsRoute` | — | Full Shell + `[Wallets \| Pots]` pill | Tab 3: `Wallets` (`Pots`) | `tuxedo-midnight` *(milestones)* / `coach-camel` |
| 7 | `/insights` | `InsightsRoute` | `?period=week\|month\|30d` | Full Shell + `[Insights \| Guards]` pill | Tab 4: `Insights` | `analyst-pinstripe` |
| 8 | `/budgets` | `BudgetsRoute` | — | Full Shell + `[Insights \| Guards]` pill | Tab 4: `Insights` (`Guards`) | `coach-camel` |
| 9 | `/summary` | `SummaryRoute` | State `{ selectedIds }` or `?ids=id1,id2&title=` | Studio Back Bar (Dock hidden on mobile) | Secondary: `Custom Summary` | `coach-camel` *(1-tap switcher for all 4 core suits)* |
| 10 | `/share` | `ShareStudioRoute` | `?template=weekly\|monthly\|selection\|goal\|streak\|receipt&flow=&goal=&ids=` | Studio Back Bar (Dock hidden on mobile) | Secondary: `Share Studio` | Template smart default *(all unlocked selectable)* |
| 11 | `/mascot` | `MascotRoute` | — | Back Top Bar (Dock hidden on mobile) | Secondary: `Flow Wardrobe` | Interactive stage for all 4 core + 6 habit-unlocked suits |
| 12 | `/settings` | `SettingsRoute` | — | Back Top Bar (Dock hidden on mobile) | Secondary: `Settings` | `coach-camel` *(footer)* / `tuxedo-midnight` *(backup toast)* |
| 13 | `/welcome` | `WelcomeRoute` | — | **Standalone Full-Screen (`100svh`, No Shell)** | None | `coach-camel` *(default hero)* |
| — | `*` | `<Navigate to="/" replace />` | — | Redirects to `/` | — | — |

### Canonical Router Structure (`src/ui/router.tsx`)
```tsx
export const router = createBrowserRouter([
  { path: '/welcome', element: <WelcomeRoute /> },
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomeRoute /> },
      { path: 'add', element: <AddFlowRoute /> },
      { path: 'activity', element: <ActivityRoute /> },
      { path: 'activity/:id', element: <ReceiptDetailRoute /> },
      { path: 'wallets', element: <WalletsRoute /> },
      { path: 'goals', element: <GoalsRoute /> },
      { path: 'insights', element: <InsightsRoute /> },
      { path: 'budgets', element: <BudgetsRoute /> },
      { path: 'summary', element: <SummaryRoute /> },
      { path: 'share', element: <ShareStudioRoute /> },
      { path: 'mascot', element: <MascotRoute /> },
      { path: 'settings', element: <SettingsRoute /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
```
*Note on `/add` and `/summary` handoffs:* Navigating to `/add` stores `location.state.from` so closing returns cleanly to the caller. Navigating from `/activity` Select Mode to `/summary` persists `selectedTransactionIds` in `useFlowStore` AND mirrors `?ids=...` in the URL so refreshing or clicking `Edit Picks` never loses selection state.

---

## 3. Clean File & Component Tree (`src/core/` vs `src/ui/`)

**Hard Portability Rule:** `src/core/` and `src/state/` MUST contain **zero** imports of `react-dom`, `window`, `document`, `localStorage`, or CSS files. Moving to Expo later copies `src/core/` + `src/state/` verbatim and swaps only `src/adapters/web/` → `src/adapters/expo/` and `src/ui/` → React Native screens.

```text
FLOW/
├── index.html                           # Pre-paint theme script, Google Fonts, Coach Blazer favicon
├── package.json                         # Minimal deps + build/test scripts
├── tsconfig.json / vite.config.ts
├── public/
│   └── mascots/                         # Existing shipped mascot assets (read-only)
│       ├── flow-coach-blazer.jpg        # DEFAULT primary mascot & app icon ('coach-camel')
│       ├── flow-ceo-suit.jpg            # Selectable alternate ('ceo-navy')
│       ├── flow-celebration-tux.jpg     # Selectable alternate ('tuxedo-midnight')
│       └── flow-analyst-suit.jpg        # Selectable alternate ('analyst-pinstripe')
│
└── src/
    ├── main.tsx                         # Boots Web adapters + mounts <App />
    ├── App.tsx                          # <RouterProvider /> + <AppIconSync /> + theme sync
    │
    ├── core/                            # ══ 100% PURE TYPESCRIPT (EXPO-PORTABLE) ══
    │   ├── types.ts                     # FROZEN CONTRACT: WorkspaceScope, Wallet, Category,
    │   │                                # Transaction, FlowGuard, SavingsPot, CustomSummary,
    │   │                                # MascotPreferences, SuitId, AppIconId, FlowSnapshot
    │   ├── constants.ts                 # 8 OKLCH stationery category swatches, currencies, suit catalog
    │   ├── moneyFormat.ts               # Integer minor-unit formatting (symbol/int/cents, +/-/⇄, zero-decimal)
    │   ├── dateUtils.ts                 # Relative day headers, period ranges, date-span formatting
    │   ├── ledger.ts                    # Workspace-scoped selectors, wallet balances, safe-to-spend, day grouping
    │   ├── summaryBuilder.ts            # Select-to-Summary engine (Total, Where bars, What/When items, date span)
    │   ├── guards.ts                    # Water-level %, tide status (smooth/cozy/brim), gentle rebalance math
    │   ├── goals.ts                     # Pot progress %, milestone detector (25/50/75/100)
    │   ├── insights.ts                  # Where/When/How aggregations, calm-day counter, Analyst headline
    │   ├── mascotEngine.ts              # Mood state machine, Auto-Tailored suit resolver, habit unlock checks
    │   ├── mascotCopy.ts                # Structured dialogue bank (boop, quick-log, summary, guard, milestone)
    │   ├── exportData.ts                # Workspace-aware CSV serializer & versioned JSON backup validator
    │   ├── seedData.ts                  # Complete Personal + Business demo seed dataset (Section 4 below)
    │   └── __tests__/
    │       └── core.test.ts             # Vitest suite: money math, workspace isolation, Select-to-Summary
    │
    ├── adapters/                        # ══ THIN PLATFORM BOUNDARY ══
    │   ├── interfaces.ts                # StorageAdapter, ShareAdapter, AppIconAdapter, HapticsAdapter
    │   └── web/
    │       ├── webStorage.ts            # localStorage JSON persistence (key: 'flow:snapshot:v1')
    │       ├── webShare.ts              # html-to-image PNG download/copy, CSV/JSON file download
    │       ├── webAppIcon.ts            # Dynamic <link rel="icon"> & apple-touch-icon switcher
    │       └── webHaptics.ts            # Safe navigator.vibrate fallback (no-op on unsupported browsers)
    │
    ├── state/                           # ══ PLATFORM-AGNOSTIC STORE ══
    │   └── useFlowStore.ts              # Zustand store: workspace, privacy, selectionIds, CRUD, undo toast
    │
    ├── styles/                          # ══ DESIGN SYSTEM TOKENS & BASE ══
    │   ├── tokens.css                   # Exact OKLCH light/dark tokens + 8 swatches + --color-business-rail
    │   └── global.css                   # Reset, font-synthesis:none, 100dvh, overflow-x:clip, reduced-motion
    │
    └── ui/                              # ══ REACT WEB MVP PRESENTATION LAYER ══
        ├── router.tsx                   # All 13 routes wired upfront (ZERO edits in Wave 2/3)
        ├── shell/                       # Navigation & Persistent Chrome
        │   ├── AppShell.tsx / .module.css
        │   ├── MobileBottomDock.tsx / .module.css
        │   ├── DesktopSidebar.tsx / .module.css
        │   ├── TopChromeBar.tsx / .module.css
        │   └── useGlobalShortcuts.ts    # 0ms hotkeys: N, P, W, /, Esc
        ├── mascot/                      # Interactive Mascot Components
        │   ├── FlowMedallion.tsx / .module.css   # Enamel Medallion Frame (fixes .jpg white edges!)
        │   ├── FlowInteractive.tsx / .module.css # Tap squish, 3 rising SVG aqua bubbles, speech popover
        │   └── AppIconSync.tsx          # Syncs store.mascotPrefs.appIconId -> browser favicon
        ├── components/                  # Reusable Design-System Primitives
        │   ├── MoneyAmount.tsx / .module.css     # Sculptural symbol/int/cents + Water-Glass Privacy Blur
        │   ├── TactileCard.tsx / .module.css     # Surface ladder rung 4 (light shadow / dark 1px ring)
        │   ├── BottomSheet.tsx / .module.css     # Momentum swipe-to-dismiss mobile sheet / desktop dialog
        │   ├── WaterCapsule.tsx / .module.css    # scaleX water-level gauge (calm/cozy/brim)
        │   ├── WorkspaceSwitcher.tsx / .module.css # Sliding [ Personal | Business ] pill
        │   ├── PrivacyToggle.tsx / .module.css   # Eye icon toggle (P shortcut)
        │   ├── CategoryBadge.tsx / .module.css   # Lucide icon + 8-swatch stationery circle
        │   ├── ToastHost.tsx / .module.css       # Lightweight confirmation toast with 1-tap Undo
        │   └── iconRegistry.ts          # Maps string icon keys -> Lucide React components
        └── routes/                      # 13 Isolated Route Folders (1 folder = 1 owner, ZERO conflicts)
            ├── home/        (index.tsx, HomeRoute.module.css)
            ├── add/         (index.tsx, NumericKeypad.tsx, CategorySheet.tsx, AddFlowRoute.module.css)
            ├── activity/    (index.tsx, ReceiptDetailRoute.tsx, FilterSheet.tsx, ActivityRoute.module.css)
            ├── wallets/     (index.tsx, WalletCard.tsx, WalletDetailSheet.tsx, WalletsRoute.module.css)
            ├── goals/       (index.tsx, PotCard.tsx, PotTopUpSheet.tsx, GoalsRoute.module.css)
            ├── insights/    (index.tsx, InsightsRoute.module.css)
            ├── budgets/     (index.tsx, GuardDetailSheet.tsx, BudgetsRoute.module.css)
            ├── summary/     (index.tsx, CustomSummaryCard.tsx, SummaryRoute.module.css)
            ├── share/       (index.tsx, WeeklyFlowCard.tsx, ReceiptShareCard.tsx, ShareStudioRoute.module.css)
            ├── mascot/      (index.tsx, WardrobeGrid.tsx, MoodSheet.tsx, MascotRoute.module.css)
            ├── settings/    (index.tsx, CategoryManagerSheet.tsx, BackupSheet.tsx, SettingsRoute.module.css)
            └── welcome/     (index.tsx, WelcomeRoute.module.css)
```

---

## 4. Demo Seed Dataset (`src/core/seedData.ts`) — Personal & Business Modes

**Design Goals for Immediate First-Launch Testing:**
1. All timestamps use relative helpers (`daysAgo(days, hour, minute)`) so the timeline always shows **Today**, **Yesterday**, and **This Week** cleanly regardless of when the app is opened.
2. All amounts are stored in **integer minor units** (cents, e.g., `$1,000.00` = `100000`, default currency `USD` — cleanly formatted if user switches currency in `/settings`).
3. **Personal Mode** includes a zero-spend **Calm Day** (`daysAgo(2)`), a **Cozy Tide** Food Guard (`~76%`), a **75% Kyoto Trip Pot**, and a **100% Completed Desk Pot** so Coach Blazer, Analyst Suit, and Celebration Tuxedo all trigger naturally.
4. **Business Mode** is 100% isolated (`workspace: 'business'`) and includes the **exact 4-item Select-to-Summary test scenario** (`Construction 1,000`, `Food 1,000`, `Transportation 1,000`, `Gas 300` → **`$3,300.00`**) right at the top of `/activity` so testing Select-to-Summary takes 4 taps!

### 4.1 Default App & Mascot Seed State
```ts
export const SEED_MASCOT_PREFS = {
  defaultSuitId: 'coach-camel',        // public/mascots/flow-coach-blazer.jpg (Default Primary)
  appIconId: 'coach-camel',            // Default App Icon (switchable across all 4 core suits)
  autoTailor: true,                    // Contextual swaps (Analyst on Insights, CEO in Business, Tux on Payday)
  unlockedSuits: ['coach-camel', 'ceo-navy', 'tuxedo-midnight', 'analyst-pinstripe', 'trench-rainy'],
};
```

### 4.2 Personal Mode Seed (`workspace: 'personal'`)

**Wallets (`personal`):**
| ID | Name | Type | Finish | Starting / Current Balance | Default |
| --- | --- | --- | --- | --- | --- |
| `w-p-bank` | Everyday Bank | `bank` | Slate Navy | `$3,420.50` (`342050`) | Yes |
| `w-p-ewallet` | Pocket E-Wallet | `ewallet` | Bubble Aqua | `$640.00` (`64000`) | — |
| `w-p-cash` | Cash Envelope | `cash` | Linen Pearl | `$285.00` (`28500`) | — |
| `w-p-card` | Everyday Card | `credit` | Warm Charcoal | `-$210.00` (`-21000`, limit `$2,000`) | — |

**Custom Categories (`personal`):**
| ID | Name | Swatch Token | Lucide Icon | Kind |
| --- | --- | --- | --- | --- |
| `cat-p-food` | Food | `terracotta` | `utensils` | `expense` |
| `cat-p-transport` | Transportation | `aqua` | `bus` | `expense` |
| `cat-p-gas` | Gas | `ochre` | `fuel` | `expense` |
| `cat-p-savings` | Savings | `sage` | `piggy-bank` | `transfer` |
| `cat-p-coffee` | Coffee & Treats | `brick` | `coffee` | `expense` |
| `cat-p-home` | Home & Bills | `slate` | `home` | `expense` |
| `cat-p-payday` | Payday Income | `sage` | `wallet` | `income` |

**Transactions (`personal` — note `daysAgo(2)` intentionally has 0 outflows for a "Calm Day" badge!):**
| ID | When (`daysAgo`) | Type | Category (Where) | Merchant / Note (What) | Wallet (How) | Amount |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-p-01` | `0d, 09:15` | `expense` | Food | Corner Bakery — Morning matcha & toast | Pocket E-Wallet | `-$12.50` |
| `tx-p-02` | `0d, 13:10` | `expense` | Transportation | City Metro — Weekly commuter pass | Everyday Bank | `-$36.00` |
| `tx-p-03` | `1d, 18:40` | `expense` | Food | Harbor Market — Weekly groceries | Everyday Bank | `-$114.20` |
| `tx-p-04` | `1d, 16:05` | `expense` | Gas | Shell Station — Full tank refill | Everyday Card | `-$54.00` |
| `tx-p-05` | `3d, 09:00` | `income` | Payday Income | Monthly Salary — Direct deposit | Everyday Bank | `+$3,200.00` |
| `tx-p-06` | `3d, 09:20` | `transfer` | Savings | Monthly Savings — Transfer to Kyoto & Rainy Day | Everyday Bank → Pocket E-Wallet | `⇄ $450.00` |
| `tx-p-07` | `4d, 19:30` | `expense` | Food | Kissa Bistro — Dinner with family | Everyday Card | `-$78.50` |
| `tx-p-08` | `5d, 11:20` | `expense` | Transportation | Airport Express & ride share | Pocket E-Wallet | `-$42.00` |
| `tx-p-09` | `6d, 14:15` | `expense` | Gas | Highway Station — Weekend fuel top-up | Cash Envelope | `-$38.50` |
| `tx-p-10` | `7d, 10:00` | `expense` | Home & Bills | Fiber Internet & Electric utility | Everyday Bank | `-$96.00` |
| `tx-p-11` | `8d, 15:45` | `expense` | Food | Noodle House — Lunch & iced tea | Cash Envelope | `-$24.80` |

**Flow Guards & Savings Pots (`personal`):**
- **Flow Guards:** `Food` limit `$300` (currently `$230.00` = **77% Cozy Tide** → triggers Coach Blazer calm nudge) · `Transportation` limit `$160` (`$78.00` = **49% Smooth**) · `Gas` limit `$140` (`$92.50` = **66% Smooth**).
- **Savings Pots:** `Rainy Day Fund` (`$1,650 / $3,000` · 55%) · `Kyoto Autumn Trip` (`$1,500 / $2,000` · **75% milestone**) · `Ergonomic Desk` (`$600 / $600` · **100% Achieved** → Celebration Tuxedo & Share Win ready).

---

### 4.3 Business Mode Seed (`workspace: 'business'` — Strictly Isolated)

**Wallets (`business`):**
| ID | Name | Type | Finish | Balance | Default |
| --- | --- | --- | --- | --- | --- |
| `w-b-op` | Business Operating Bank | `bank` | Slate Navy | `$14,850.00` (`1485000`) | Yes |
| `w-b-petty` | Site Petty Cash | `cash` | Linen Pearl | `$1,120.00` (`112000`) | — |
| `w-b-ewallet` | Business E-Wallet | `ewallet` | Bubble Aqua | `$2,340.00` (`234000`) | — |
| `w-b-reserve` | Project Reserve Vault | `savings` | Warm Charcoal | `$6,500.00` (`650000`) | — |

**Custom Categories (`business`):**
| ID | Name | Swatch Token | Lucide Icon | Kind |
| --- | --- | --- | --- | --- |
| `cat-b-construction` | Construction | `terracotta` | `hard-hat` | `expense` |
| `cat-b-materials` | Materials | `ochre` | `package` | `expense` |
| `cat-b-food` | Food | `brick` | `utensils` | `expense` |
| `cat-b-transport` | Transportation | `aqua` | `truck` | `expense` |
| `cat-b-gas` | Gas | `stone` | `fuel` | `expense` |
| `cat-b-logistics` | Logistics | `indigo` | `route` | `expense` |
| `cat-b-clients` | Client Payments | `sage` | `briefcase` | `income` |

**Transactions (`business` — Top 4 expenses form the exact `$3,300.00` Select-to-Summary demo!):**
| ID | When (`daysAgo`) | Type | Category (Where) | Merchant / Note (What) | Wallet (How) | Amount |
| --- | --- | --- | --- | --- | --- | --- |
| `tx-b-01` | `0d, 10:15` | `expense` | **Construction** | Hardware Supply Co. — Site Phase 2 framing | Business Operating Bank | **`-$1,000.00`** |
| `tx-b-02` | `0d, 12:40` | `expense` | **Food** | Team Catering — Crew lunches (Week 2) | Business E-Wallet | **`-$1,000.00`** |
| `tx-b-03` | `1d, 16:20` | `expense` | **Transportation** | Metro Fleet — Site van & equipment transport | Business Operating Bank | **`-$1,000.00`** |
| `tx-b-04` | `1d, 08:05` | `expense` | **Gas** | Fleet Fuel Depot — Delivery truck & generator fuel | Site Petty Cash | **`-$300.00`** |
| `tx-b-05` | `2d, 14:00` | `income` | Client Payments | Northgate Remodel — Milestone 2 invoice | Business Operating Bank | `+$8,500.00` |
| `tx-b-06` | `3d, 11:30` | `expense` | Materials | Ridge Timber — Lumber, cement & drywall batch | Business Operating Bank | `-$1,840.00` |
| `tx-b-07` | `4d, 09:45` | `expense` | Logistics | Swift Freight — Crane & pallet site delivery | Business E-Wallet | `-$460.00` |
| `tx-b-08` | `5d, 15:10` | `transfer` | Materials *(Reserve)* | Project Reserve — Set aside 15% from Milestone 2 | Operating Bank → Reserve Vault | `⇄ $1,500.00` |
| `tx-b-09` | `6d, 10:20` | `income` | Client Payments | Oakridge Retail — Design & prep retainer | Business Operating Bank | `+$3,200.00` |
| `tx-b-10` | `7d, 13:50` | `expense` | Materials | Apex Electrical — Conduit, breakers & fixtures | Business Operating Bank | `-$620.00` |

**Business Cost Guards & Reserve Pots (`business`):**
- **Cost Guards:** `Construction` limit `$1,500` (`$1,000` = **67% Smooth**) · `Materials` limit `$3,000` (`$2,460` = **82% Cozy Tide**) · `Logistics` limit `$1,000` (`$460` = **46% Smooth**).
- **Business Reserves:** `Q2 Tax & Permits Reserve` (`$2,400 / $4,000` · 60%) · `Service Van Upgrade` (`$3,500 / $10,000` · 35%).

---

## 5. Parallel Swarm Build Waves (Zero Merge Conflicts)

### Zero-Conflict Operating Rules
1. **Strict Path Ownership:** Every file belongs to **one** agent per wave. No agent edits another agent's files.
2. **Pre-Wired Router Trick:** `Wave 1` writes `src/ui/router.tsx` upfront referencing all 12 route folders (`src/ui/routes/<name>/index.tsx`) with minimal stub files. During `Wave 2` and `Wave 3`, route agents **only** replace files inside their assigned `src/ui/routes/<name>/` folder — zero agents touch `router.tsx`, `App.tsx`, `package.json`, or `tokens.css`!
3. **Co-Located CSS Modules:** Every component/route styles itself via its own `*.module.css` consuming CSS variables from `src/styles/tokens.css` — zero shared stylesheet collisions.
4. **Frozen Type Gate:** `Wave 1A` (a single 60-second bootstrap step) lands `package.json` + `src/core/types.ts` + `src/core/constants.ts` and runs `npm install` before `Wave 1B` fans out in parallel, so every agent typechecks cleanly against real TypeScript interfaces from minute 1.

### Wave 1 — Foundation (1A Bootstrap → 1B 3 Parallel Agents)

| Step / Agent | Exact Owned Files (Exclusive) | Deliverables & Done Criteria |
| --- | --- | --- |
| **1A: `scaffold-lock`** *(runs first, ~1 min)* | `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/core/types.ts`, `src/core/constants.ts`, `src/styles/tokens.css`, `src/styles/global.css` | Initializes Vite + React 19 + TS, installs deps (`react-router-dom`, `zustand`, `lucide-react`, `html-to-image`, `vitest`), ships `tokens.css` (OKLCH Light/Dark + 8 swatches + `--color-business-rail`), pre-paint theme script + Google Fonts + Coach Blazer favicon in `index.html`, and freezes `src/core/types.ts`. |
| **1B-1: `core-engine`** *(parallel)* | `src/core/moneyFormat.ts`, `src/core/dateUtils.ts`, `src/core/ledger.ts`, `src/core/summaryBuilder.ts`, `src/core/guards.ts`, `src/core/goals.ts`, `src/core/insights.ts`, `src/core/mascotEngine.ts`, `src/core/mascotCopy.ts`, `src/core/exportData.ts`, `src/core/seedData.ts`, `src/core/__tests__/core.test.ts`, `src/adapters/**`, `src/state/useFlowStore.ts` | Implements 100% pure TS logic, Personal + Business seed data, Zustand store with workspace isolation & undo stack, web adapters (`localStorage`, `html-to-image`, dynamic favicon), and passes `npx vitest run`. |
| **1B-2: `ui-primitives`** *(parallel)* | `src/ui/components/**` (`MoneyAmount`, `TactileCard`, `BottomSheet`, `WaterCapsule`, `WorkspaceSwitcher`, `PrivacyToggle`, `CategoryBadge`, `ToastHost`, `iconRegistry.ts` + their `.module.css`) | Implements design-system primitives with `tabular-nums`, Water-Glass Privacy Blur, momentum swipe-to-dismiss sheets, `:active { scale(0.97) }`, and `@media (hover: hover)` guards. |
| **1B-3: `shell-mascot`** *(parallel)* | `src/main.tsx`, `src/App.tsx`, `src/ui/router.tsx`, `src/ui/shell/**`, `src/ui/mascot/**`, plus 5-line placeholder stubs in `src/ui/routes/*/index.tsx` (`activity/index.tsx` exporting both `ActivityRoute` & `ReceiptDetailRoute`) | Builds responsive 4-tab + center `+` mobile dock, tablet `80px` rail, desktop `236px` sidebar, `2px` Business top rail, 0ms shortcuts (`N`/`P`/`W`/`/`/`Esc`), Enamel Medallion Frame (`FlowMedallion` + `FlowInteractive` bubble tap), `AppIconSync`, and wires all 13 routes. |

> **Wave 1 Gate:** `npx vitest run` and `npm run build` pass cleanly with all 13 routes navigable as stubs before launching Wave 2.

---

### Wave 2 — Core Money Flows (4 Parallel Agents, ZERO Shared Files)

| Agent | Exclusive Owned Folders | Screens & Key Interactions Delivered |
| --- | --- | --- |
| **`route-home-welcome`** | `src/ui/routes/home/**`, `src/ui/routes/welcome/**` | **`/` Home Wallet Pulse:** Sculptural balance + safe-to-spend pill, interactive `FlowCoachBlazer` medallion + speech bubble, 2-up Glance Strip (Guards + Top Pot), capped recent flows (5 mobile / 7 desktop). **`/welcome`:** 3-step serene onboarding with live Wallet Card preview, Business Mode toggle, and `"Explore Demo Data"` shortcut. |
| **`route-quick-add`** | `src/ui/routes/add/**` | **`/add` 3-Second Flow Log:** `Spend \| Income \| Transfer` sliding pill, **Scope Lock Badge** (`Personal` vs `Business`), dynamic `tabular-nums` amount + tactile keypad (mobile) / auto-focused numeric input (desktop), Where/How/When pills, inline **+ Custom Category** creator (8 stationery swatches), and live Flow suit swaps (Coach Blazer / Celebration Tux / CEO Suit). |
| **`route-activity-receipt`** | `src/ui/routes/activity/**` | **`/activity` Timeline & Select Mode:** Month picker, instant search, type/wallet/category Filter Sheet, In/Out/Net ribbon, day-grouped stream with `Calm Day` badge, **checkbox-free Select Mode** (`Select` button / long-press → slide-in check medallions + floating Selection Action Pill showing count, live subtotal, `Recategorize`, and **`Create summary` → `/summary`**). **`/activity/:id`:** Scalloped Aesthetic Flow Receipt (Where/When/How), Flow margin stamp, Edit sheet, Duplicate, Delete, and `Share Receipt`. |
| **`route-wallets-goals`** | `src/ui/routes/wallets/**`, `src/ui/routes/goals/**` | **`/wallets`:** `[Wallets \| Pots]` switcher, liquid balance summary, matte collectible Wallet Cards (Cash/Bank/E-Wallet/Credit), Wallet Detail Sheet (`Adjust Balance`, set default, recent flows), and `⇄ Move Money` CTA. **`/goals`:** Rising-fill Savings Pots grid, quick `+ Top Up` preset sheet (`+$10/+$25/+$50/Custom`), Achieved Milestones shelf triggering **Celebration Tuxedo** + `Share Win`. |

> **Wave 2 Gate:** `npm run build` passes; core loop (`/` → `/add` → `/activity` → Select Mode → `/activity/:id` → `/wallets` → `/goals`) verified across both Personal and Business workspaces.

---

### Wave 3 — Insights, Select-to-Summary, Share Studio, Wardrobe & QA (4 Parallel Agents)

| Agent | Exclusive Owned Folders | Screens & Key Interactions Delivered |
| --- | --- | --- |
| **`route-insights-budgets`** | `src/ui/routes/insights/**`, `src/ui/routes/budgets/**` | **`/insights`:** `[Insights \| Guards]` switcher, `Week \| Month \| 30d` pills, **Analyst Suit** headline card (tap Flow to cycle 3 data takeaways), strictly 3 clean modules (**Where** horizontal bars, **When** rhythm cadence + calm-day dots, **How** source mix bar) with drill-down sheet. **`/budgets`:** **Coach Blazer** Tidal Banner, Water-Level `WaterCapsule` gauges (`Smooth` / `Cozy` / `Over the brim`), Guard Detail Sheet + 1-tap **Gentle Rebalance**. |
| **`route-summary-share`** | `src/ui/routes/summary/**`, `src/ui/routes/share/**` | **`/summary` (Select-to-Summary Studio):** Template C card displaying **Total**, **Where** (custom category bars), **What & When** (itemized ledger + `Auto/Compact/Full` toggle), `BUSINESS LEDGER` stamp, editable title, 1-tap **4-Suit Flow Switcher** (defaulting to Coach Blazer), Privacy Blur, `4:5`/`9:16`/`1:1` ratios, **Save PNG / Copy Image**, and Export Selected CSV. **`/share`:** Full Card Studio (`Weekly`, `Monthly`, `Selection`, `Goal Win`, `Calm Streak`, `Receipt`), **% Only (Safe)** default privacy bar, `Warm Pearl / Midnight Navy / Aqua Glass` themes, PNG export. |
| **`route-mascot-settings`** | `src/ui/routes/mascot/**`, `src/ui/routes/settings/**` | **`/mascot`:** Large floating Flow Enamel Stage with poppable SVG aqua bubbles, 3-factor Mood Breakdown sheet, `Auto-Tailored` vs `Pin Outfit` toggle, **4 Core Selectable App Icons & Outfits** (`Wear` + `Use as App Icon` updating live favicon!), and 6 habit-unlocked bonus suits. **`/settings`:** Theme (`Light/Dark/System`), Currency, App Icon quick picker, Business Mode visibility toggle, **Custom Category Manager** (add/edit/recolor per workspace), CSV/JSON Export & Restore Preview, Demo Sandbox reset, Replay `/welcome`. |
| **`qa-polish-verifier`** *(starts as Wave 3 completes)* | *Read-only audit + reports targeted fixes to owners* | Runs `npx vitest run`, `npm run build`, and headless browser verification across mobile (`390×844`) & desktop (`1280×800`) against the 7 acceptance checks below. |

---

## 6. Fast End-to-End MVP Verification Checklist

Before declaring the Web MVP ready for user screenshots:
1. **Build & Core Tests:** `npx vitest run` (0 failures) and `npm run build` (0 TypeScript errors).
2. **Default Mascot & Icon Switcher:** Fresh load renders **Flow Coach Blazer** (`flow-coach-blazer.jpg`) cleanly inside the Enamel Medallion (no raw white box in Light or Midnight Navy Dark Mode) and sets favicon; switching icon on `/mascot` updates the browser tab icon immediately.
3. **Strict Personal ↔ Business Isolation:** Toggling `[ Personal | Business ]` (or pressing `W`) swaps balances, wallets, categories, activity, guards, and goals with zero cross-leakage and shows the `2px` Business rail + `BUSINESS LEDGER` stamp.
4. **Select-to-Summary Showstopper:** In Business Mode → `/activity` → `Select` → pick `Construction $1,000`, `Food $1,000`, `Transportation $1,000`, `Gas $300` → tap **`Create summary`** → `/summary` renders `$3,300.00`, Where bars, What & When ledger, 1-tap suit switcher, Privacy Blur, and downloads a crisp PNG.
5. **Custom Categories & 3-Second Add:** Create a custom category on `/add`, log an expense/income/transfer, verify instant wallet balance update, live mascot reaction, and `Undo` toast.
6. **Privacy Mode & Dark Mode:** Press `P` (0ms frosted Water-Glass Blur with zero layout jump); switch to Midnight Navy Dark Mode (lightness-stepped cards, 1px rings, zero flash on reload).
7. **Responsive & Touch Ergonomics:** Zero horizontal overflow at `390px` and `1280px`; mobile bottom dock clears `safe-area-inset-bottom`; `prefers-reduced-motion` disables idle float cleanly.
