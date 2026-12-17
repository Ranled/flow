# FLOW — UI/UX Route Architecture & Navigation Spec

> **Product Promise:** Know **where, when, and how** your money went — in a friendly, uncluttered, screenshot-worthy companion that cleanly separates **Personal** and **Business** finances and turns everyday logs into shareable summaries.
> **Visual & Mascot Anchor:** Rooted in `FLOW MASCOT.png` and our 4 shipped mascot artworks in `public/mascots/`. **Flow Coach Blazer** (`public/mascots/flow-coach-blazer.jpg` — warm camel-brown blazer holding the stitched mini slate-navy wallet) is the **default primary mascot & official app icon**, while **Classic Slate-Navy CEO Suit** (`flow-ceo-suit.jpg`), **Midnight Celebration Tuxedo** (`flow-celebration-tux.jpg`), and **Charcoal Pinstripe Analyst Suit** (`flow-analyst-suit.jpg`) ship built-in as **user-selectable app icons, everyday outfit options, and Auto-Tailored contextual swaps**.
> **Companion Spec:** Aligns 1:1 with `docs/design-system.md` (OKLCH Pearl-Cream & Midnight Navy tokens, `Bricolage Grotesque` + `Hanken Grotesk` `tabular-nums`, Enamel Portrait Medallions, Water-Glass Privacy Blur, and Shareable Card Templates A/B/C).

---

## 1. UX North Star & Core Pillars

### 1.1 The "Where · When · How" Lens (+ "What" on Selected Summaries)
Every transaction, timeline entry, receipt, and custom summary answers human questions instead of accounting jargon:
- **Where** — Custom or default category & merchant/place (*e.g., Construction · Hardware Supply, Food · Matcha Bar, Transportation · Van Rental, Gas · Shell*)
- **What** — Crisp line item / memo describing what the flow paid for
- **When** — Natural local date, exact time, and daily cadence (*e.g., Apr 13 · 12:40 PM · Calm Tuesday*)
- **How** — Wallet or payment source (*e.g., Cash Envelope, Mint Debit, GCash E-Wallet, Business Checking, Credit Card*)

### 1.2 Four Non-Negotiable Product Pillars
1. **Zero-Shame Calm & Anti-Clutter:** Warm pearl-cream breathing room, zero cards-inside-cards, zero flashing panic reds. Budgets are tranquil horizontal **Water-Level Flow Guards**; nudges sound like a sharp, calm friend across a café table.
2. **Isolated Personal vs. Business Mode:** A quiet, 1-tap sliding pill (`Personal | Business`) separates personal life from business operations completely. Every wallet, custom category, transaction log, Flow Guard, Savings Pot, Insight, and Summary belongs strictly to `workspace: 'personal' | 'business'` — business money **never** mixes with personal money.
3. **Custom User-Defined Categories:** Users are never boxed into fixed defaults. Both Personal and Business workspaces support **unlimited custom spending & income categories** (*Construction, Food, Transportation, Gas, Materials, Client Meals*, etc.) styled from a restrained 8-swatch stationery palette + crisp SVG icons (never clashing neon rainbows or OS emoji clutter).
4. **Select-to-Summary & Screenshot-Worthiness:** Every route is engineered to look great in screenshots with 1-tap **Water-Glass Privacy Blur** (`P`). On `/activity`, users can enter clean **Select Mode** (zero checkboxes until needed), pick specific logs, and tap **`Create Summary`** to generate an instant, itemized, screenshot-worthy **Custom Flow Summary** (`/summary`) showing **Total, Where, What, and When** with Flow dressed to match.

### 1.3 Mobile-Native & Tactile Ergonomics Baseline
Applied consistently across all routes in the React Web MVP:
- **Viewport & Safe Areas:** App shell uses `100dvh` (`100svh` on `/welcome`) with `viewport-fit=cover` and `env(safe-area-inset-*)` padding on top headers, bottom dock, and sheets.
- **Native Touch Feel:** `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation` on controls, `user-select: none` on UI buttons/chips (never on receipt text), minimum `16px` input font size (preventing iOS Safari auto-zoom), `inputmode="decimal"` on amount fields, and hover states strictly gated behind `@media (hover: hover) and (pointer: fine)`.
- **Motion Discipline:** Animate GPU-only `transform` and `opacity` (`<300ms`, `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`). Press feedback uses `:active { transform: scale(0.97) }` (`120ms`). Popovers enter from `scale(0.95)` + `opacity: 0` (never `scale(0)`), origin-aware. Sheets use `overscroll-behavior: contain` and momentum flick-to-dismiss. Keyboard shortcuts (`N`, `P`, `/`, `Esc`) run at `0ms`. All idle bobbing/bubbles respect `prefers-reduced-motion`.
- **Mascot Framing:** The 4 shipped `.jpg` artworks render inside the **Enamel Portrait Medallion** frame (circular or squircle mat with crisp `1.5px` semantic ring, or alpha cutouts when free-floating) so neither Warm Pearl-Cream Light Mode nor Midnight Navy Dark Mode ever displays a raw white rectangle.

---

## 2. Navigation Architecture (4 Tabs + Central Quick-Log)

Navigation stays dead-simple: **4 primary bottom tabs + 1 elevated center `+` Quick-Log button** — zero hamburger menus, zero 6-tab crowding. Secondary hubs pair naturally via crisp 2-pill top mode switchers (`Wallets | Pots` and `Insights | Guards`), while contextual workflows (`Receipt Detail`, `Select-to-Summary`, `Share Studio`, `Flow Wardrobe`, `Settings`) launch in 1 tap from their parent screen.

```mermaid
flowchart LR
  Welcome["/welcome<br/>3-Step Onboarding"] -.->|"First launch"| Home

  subgraph BottomNav["Primary Shell: 4 Tabs + Center Quick-Log (Scoped by Personal | Business Pill)"]
    direction TB
    Home["Tab 1: /<br/>Home Wallet Pulse"]
    Activity["Tab 2: /activity<br/>Money Timeline + Select Mode"]
    Add["Center (+): /add<br/>3-Second Flow Log"]
    Wallets["Tab 3: /wallets<br/>Digital Wallets"]
    Insights["Tab 4: /insights<br/>Spending Insights"]
  end

  Home -->|"Tap Flow Medallion"| Mascot["/mascot<br/>Companion, Wardrobe & Icons"]
  Home -->|"Header Gear"| Settings["/settings<br/>Preferences, Categories & Export"]
  Home -->|"Weekly Card Nudge"| Share["/share<br/>Shareable Flow Card Studio"]
  Activity -->|"Tap Row"| Receipt["/activity/:id<br/>Flow Receipt Detail"]
  Activity -->|"Select Mode -> Create Summary"| Summary["/summary<br/>Custom Selection Summary"]
  Summary -->|"Full Studio / More Templates"| Share
  Receipt -->|"Share Receipt"| Share
  Wallets <-->|"Top Pill: Wallets | Pots"| Goals["/goals<br/>Savings Pots & Reserves"]
  Goals -->|"Share Milestone"| Share
  Insights <-->|"Top Pill: Insights | Guards"| Budgets["/budgets<br/>Flow Guards"]
  Insights -->|"Header CTA"| Share
```

### 2.1 Responsive Shell & Workspace Switcher Behavior
| Viewport | Navigation Shell | Personal / Business Switcher Placement | Content Canvas |
| --- | --- | --- | --- |
| **Mobile (`< 768px`)** | Fixed floating bottom dock (`64px + safe-area-bottom`) with 4 crisp tabs (`Home`, `Activity`, `Wallets`, `Insights`) + centered elevated **`+`** Tailored Navy pill (`52px`). | Compact `32px` sliding **`[ Personal \| Business ]`** pill seated cleanly in the top-left header of `/` Home (and persistent slim top scope bar on `/activity`, `/wallets`, `/insights` when in Business Mode so context is unmistakable). | Single-column scrollable canvas (`16px` gutter, `20–24px` section rhythm). In Business Mode, a refined `2px` `--color-business-rail` hairline crowns the viewport edge. |
| **Tablet (`768px – 1023px`)** | Slim collapsible left icon rail (`80px`) with top `+` CTA button. | Compact `Personal \| Business` pill in the top header bar alongside Privacy Blur & Settings. | Centered editorial container (`max-w-[720px]`) with 2-column grids on Wallets, Pots, Guards. |
| **Desktop (`>= 1024px`)** | Airy fixed left rail (`236px`) housing FLOW wordmark, **`[ Personal \| Business ]`** sliding pill, prominent **`+ Log Flow (N)`** button, 4 Primary items, and a quiet hairline above Secondary links (`Flow Guards`, `Savings Pots`, `Custom Summary`, `Share Studio`, `Flow Wardrobe`, `Settings`). | Always visible right at the top of the left rail (`W` keyboard shortcut toggles cleanly at `0ms`). | Centered editorial container (`max-w-[1040px]`) with calm 2-column splits — never a stretched Wall-Street table wall. |

### 2.2 Global Cross-Route Controls
- **Personal / Business Mode Isolation:** Switching workspaces swaps every selector (`wallets`, `categories`, `flows`, `guards`, `pots`, `insights`) instantaneously (`0ms` data swap, `200ms` pill thumb glide) and shows subtle Business cues (`Tailored Slate-Navy` active pill thumb, `2px` top hairline, `BUSINESS LEDGER` receipt/summary stamp, and optional Auto-Tailored Flow suit shift to **CEO Suit** / **Analyst Suit**).
- **Water-Glass Privacy Blur (`Eye` icon / `P` key at `0ms`):** Frosts all currency values (`filter: blur(9px)`) or switches to `Pearl Dots` (`$ ••••`) while leaving category names, custom bars, water levels, and Flow Mascot razor-sharp for public screenshots.
- **Query-Param Presets for `/add` & `/summary`:** Deep links carry exact intent cleanly (`/add?type=transfer&from=w1`, `/add?workspace=business&category=construction`, `/summary?ids=f1,f2,f3,f4`).

### 2.3 Master Route Directory (12 Core & Utility Routes + Dedicated `/summary` View)
| # | URL Path | Screen Name | Nav Tier | Default Mascot Suit (Auto-Tailored) | Primary User Action |
| --- | --- | --- | --- | --- | --- |
| 1 | `/` | Home Wallet Pulse | Primary Tab 1 | **Coach Blazer** *(Personal)* / **CEO Suit** *(Business)* | Check balance, safe-to-spend, pulse & switch workspace |
| 2 | `/add` | Quick 3-Second Flow Log | Center `+` Modal Route | Dynamic: **Coach Blazer** / **Celebration Tux** / **CEO Suit** | Log spend, income, or transfer + custom category |
| 3 | `/activity` | Money Timeline & Select Mode | Primary Tab 2 | **Coach Blazer** / **CEO Suit** *(unobtrusive)* | Browse, search, filter, multi-select logs -> Summary |
| 4 | `/activity/:id` | Aesthetic Flow Receipt Detail | Detail Route | Context-matched (**Coach** / **Analyst** / **Tux**) | Inspect where/when/how, edit, share receipt |
| 5 | `/wallets` | Digital Wallets & Sources | Primary Tab 3 | **Coach Blazer** *(Personal)* / **CEO Suit** *(Business)* | Manage Cash, Bank, E-Wallets, Credit & transfers |
| 6 | `/insights` | Spending Insights | Primary Tab 4 | **Charcoal Pinstripe Analyst Suit** | Visual "where, when, how my money went" |
| 7 | `/budgets` | Flow Guards | Paired Tab 4 (`Guards`) | **Flow Coach Blazer** | Calm water-level spending limits & gentle nudges |
| 8 | `/goals` | Savings Pots & Milestones | Paired Tab 3 (`Pots`) | **Midnight Celebration Tuxedo** *(milestones)* / **Coach** | Fund goals/business reserves & celebrate milestones |
| 9 | `/summary` | Custom Selection Summary | Contextual from `/activity` | **Flow Coach Blazer** *(1-tap switchable across all 4)* | Review & export Total/Where/What/When for chosen logs |
| 10 | `/share` | Shareable Flow Card Studio | Contextual Studio | Smart default per template *(all unlocked selectable)* | Craft & export privacy-safe aesthetic PNG cards |
| 11 | `/mascot` | Flow Companion, Wardrobe & Icons | Companion Hub | All 4 Core Icons/Suits + 6 Habit-Unlocked Suits | Interact with Flow, check mood, pick app icon & outfit |
| 12 | `/welcome` | Friendly 3-Step Onboarding | Full-Screen Entry | **Flow Coach Blazer** *(default hero)* | Set currency, first wallet, workspace & meet Flow |
| 13 | `/settings` | Preferences, Categories & Export | Utility Route | **Flow Coach Blazer** *(trust footer)* | Privacy defaults, custom categories, CSV/JSON backup |

*(Note: Bottom mobile navigation remains strictly **4 primary tabs + central `+`**; `/summary` opens cleanly from `/activity`'s Select Mode and hands off seamlessly to `/share`.)*

---

## 3. Detailed Route-by-Route Specifications

---

### Route 1: `/` — Home Wallet Pulse

- **URL Path:** `/`
- **Screen Goal:** Give a serene 2-second pulse check on your active workspace (**Personal** or **Business**) — total balance, safe-to-spend / net operating headroom, live Flow Mascot companion, and latest flows.

#### Layout Anatomy
- **Mobile (`375px–767px`):**
  1. **Minimal Top Bar:** Left: compact `32px` sliding **`[ Personal | Business ]`** Workspace Switcher pill. Right: strictly **2 icon controls** — Water-Glass Privacy Blur (`Eye`) and Settings (`Gear` -> `/settings`). *(In Business Mode, a crisp `2px` tailored slate-navy hairline crowns the top viewport edge.)*
  2. **Wallet Pulse Hero Card (Focal Point):**
     - Left: Workspace-aware label (`Total Balance` in Personal / `Business Cash` in Business), sculptural `Hanken Grotesk 700 tabular-nums` currency balance (`$4,820.50`), and one calm translucent aqua pill underneath: **`$64.00 safe to spend today`** *(Personal)* or **`+$2,140 net this month`** *(Business)*.
     - Right: **Flow Mascot Enamel Portrait Medallion** (`76px`) with subtle floating aqua bubbles and a clean single-line live speech pill tucked beneath the hero (`"Wallet checked — smooth currents today."`). A subtle wardrobe dot signals 1-tap access to `/mascot`.
  3. **2-Up Calm Glance Strip (Strictly 2 Mini-Tiles):**
     - Left tile: **Flow Guards** (`Cost Guards` in Business) mini horizontal water-level capsule (`62% calm` -> `/budgets`).
     - Right tile: **Active Savings Pot** (`Business Reserve` in Business) mini progress fill (`Kyoto · 68%` -> `/goals`).
  4. **Conditional Share Nudge (Dismissible):** Quiet 1-line pill appearing only on weekly recap days or new milestones (`"Weekly Flow Card ready →"` -> `/share`).
  5. **Recent Flows Card (Capped at 5 rows):** Header `Recent Flows` + subtle `See all →` (`/activity`). Each row shows custom-category SVG swatch medallion, **Where** (merchant/category), **When · How** metadata (`2:14 PM · GCash`), and right-aligned signed `tabular-nums` amount. Tapping opens `/activity/:id`.
- **Desktop (`>= 1024px`):**
  - Balanced asymmetric **2-column editorial layout** inside `max-w-[1040px]`:
    - **Left (`58%`):** Spacious Wallet Pulse Hero Card + 2-Up Glance Strip (`Flow Guards` + `Savings Pots`) + compact `Wallets Snapshot` strip (top 3 pinned wallets -> `/wallets`).
    - **Right (`42%`):** Elevated `Recent Flows` panel (up to 7 rows) with `See full timeline →` footer and a quick `Select logs for summary →` shortcut (`/activity?select=1`).
  - Instant `0ms` keyboard shortcuts: `N` -> `/add`, `P` -> Privacy Blur, `W` -> toggle Personal/Business, `/` -> `/activity` search.

#### Anti-Clutter Guardrails
- **Kept Out:** No pie/donut walls, no multi-row banking shortcut icon grids ("Bills / Loans / Crypto / QR"), no promotional banners, no raw combined Personal+Business totals (ledgers stay strictly isolated!), no tracked ALL-CAPS eyebrow noise.
- **Tucked Into Sheets / Popovers:** Safe-to-spend calculation breakdown lives in a tiny origin-aware popover when tapping the aqua pill; full wallets live in `/wallets`; full timeline & multi-select live in `/activity`.
- **Hard Caps:** Max **2** right header icons, max **2** glance tiles, max **5** recent flows on mobile.

#### Interactive Flow Mascot Role
- **Suit:** **Flow Coach Blazer** (`public/mascots/flow-coach-blazer.jpg`, holding the mini navy wallet) by default in Personal Mode; in Auto-Tailored Business Mode, shifts smoothly to **Classic Slate-Navy CEO Suit** (`flow-ceo-suit.jpg`) as a calm visual scope cue (or stays locked to whichever suit the user pinned in `/mascot`).
- **Trigger:** Logging a new flow, switching Personal ↔ Business, toggling Privacy Blur (Flow enters serene `resting` state: *"Amounts blurred and ready to share."*), or hitting a daily calm milestone.
- **Interaction:**
  - **Tap Flow Medallion:** Crisp squish-rebound (`scale(0.95) -> 1.03 -> 1`, `240ms`), spawns 3 rising SVG aqua bubbles (`transform`/`opacity`), and cycles a short, data-backed one-liner (`6–14` words).
  - **Tap Speech Pill / Wardrobe Cue:** Navigates to `/mascot` (Wardrobe & App Icon Picker).

#### Why It's Screenshot-Worthy
Warm pearl-cream breathing room, bold sculptural `tabular-nums` balance, one quiet `Personal | Business` pill, Flow Coach Blazer clutching the mini navy wallet in a crisp enamel medallion, and Water-Glass Privacy Blur make Home immediately recognizable and proudly shareable.

---

### Route 2: `/add` — Quick 3-Second Flow Log

- **URL Path:** `/add` *(optional query params: `?type=expense|income|transfer`, `?workspace=personal|business`, `?wallet=<id>`, `?category=<id>`, `?goal=<id>`)*
- **Screen Goal:** Log **where, what, when, and how** in <= 3 seconds with thumb-first ergonomics, zero workspace mistakes, instant custom-category creation, and a live Flow Mascot reaction.

#### Layout Anatomy
- **Mobile (`375px–767px`):** Tactile `94dvh` bottom-sheet modal route with grabber handle, layered over the active route to preserve scroll position underneath.
  1. **Top Sheet Header + Scope Lock Badge:**
     - Left: Quiet 1-tap **Scope Lock Pill** (`Personal` in pearl well vs. `Business` in tailored slate-navy with crisp briefcase line icon) — confirms at a glance which ledger receives the log, and lets users flip workspace on the spot without closing the sheet!
     - Center: Compact 3-segment switcher **`Spend` | `Income` | `Transfer`** (`200ms` sliding indicator pill).
     - Right: `×` close button.
  2. **Hero Amount & Live Mascot Strip:**
     - Centered sculptural `tabular-nums` amount display (`$0.00`, auto-scales smoothly for long currencies like `₱ 125,000` or `¥ 85,000`).
     - Compact `52px` **Flow Mascot Medallion** perched cleanly beside the amount with a live 1-line reaction bubble.
  3. **Thumb-Reachable "Where · What · How · When" Zone (Above Keypad):**
     - **Row 1 — WHERE (Custom & Default Categories):** Horizontal snap-scrolling pill rail of the active workspace's top categories (*e.g., Personal: Food, Coffee, Transit, Groceries; Business: Construction, Materials, Transportation, Gas, Client Meals*) + a crisp **`+ New`** pill right at the end (and `All` chip) so users can add a custom category in 2 taps (Name + 8-swatch stationery color + SVG icon) without leaving `/add`! *(In `Transfer` mode, Row 1 transforms into a clean **`From Wallet → To Wallet`** card with a 1-tap swap arrow!)*
     - **Row 2 — WHAT (Concise Note / Merchant) + HOW (Wallet) + WHEN (Time):**
       - Inline quick-note pill (`What for? e.g. Hardware supply, Team lunch`, `16px` font to prevent iOS zoom).
       - Active Wallet chip (`How`, defaults to last-used wallet in current workspace -> opens fast wallet picker sheet).
       - Compact Date/Time chip (`Now`, -> opens quick Today / Yesterday / Custom picker sheet only when backdating).
  4. **Built-In Tactile Numeric Keypad + Primary CTA:** Clean 3x4 pad (`52px` hit targets, `touch-action: manipulation`, `:active { scale(0.97) }`) + full-width Tailored Navy **`Save Flow`** CTA pinned cleanly above `safe-area-inset-bottom`.
- **Desktop (`>= 1024px`):**
  - Centered floating modal dialog (`480px` wide, `transform-origin: center`) with instant keyboard focus on amount, visible 2-row category chip grid (with `+ New Category` inline button), inline `What / Note` field, `How` wallet dropdown, `When` picker, and **`Save Flow (Enter)`** CTA.

#### Anti-Clutter Guardrails
- **Kept Out:** No mandatory merchant/address fields, no multi-page wizard, no cross-workspace wallet mixing (only wallets matching the locked `Personal` or `Business` scope appear!), no camera-scanner interruption, no tax/split-bill wall.
- **Tucked Into Sheets:** Full category manager & `+ New Category` mini-creator (Name, 8 curated stationery swatches, clean SVG icon), backdate/time picker, optional receipt photo attachment, and recurring reminder sit behind lightweight sheets so the default path stays strictly 3 seconds.

#### Interactive Flow Mascot Role
- **Suit (Live Real-Time Reaction):**
  - `Spend` (default): **Flow Coach Blazer** (`flow-coach-blazer.jpg`) clutching the mini wallet — medallion ring softly warms to Koi Amber if the entered amount pushes a Flow Guard past 80% (*"Takes Food to 84% — still calm."*).
  - `Income`: Instant `180ms` crossfade to **Midnight Celebration Tuxedo** (`flow-celebration-tux.jpg`) with sea-mint ring (*"Inflow logged! Want to tuck a slice into a Pot?"*).
  - `Transfer`: **Classic Slate-Navy CEO Suit** (`flow-ceo-suit.jpg`) with aqua-bubble ring (*"Moving between wallets — total stays steady."*).
- **Trigger:** Digit entry (`$0` -> real value perks Flow subtly at `scale(1.02)`), switching `Spend`/`Income`/`Transfer`, toggling `Personal`/`Business` scope, or tapping `Save Flow`.
- **Interaction:** Saving fires a crisp fin-flick confirmation toast (`Logged − $1,000 · Construction`) with 1-tap **`Undo`** and **`View Receipt`**.

#### Why It's Screenshot-Worthy
Effortless pastel stationery typography, a clean `Personal | Business` scope badge, live custom categories like *Construction* and *Gas*, and Flow swapping smoothly from Coach Blazer to Celebration Tuxedo as you switch to Income.

---

### Route 3: `/activity` — Money Timeline & Select Mode

- **URL Path:** `/activity` *(optional query params: `?q=<term>`, `?type=spend|income|transfer`, `?wallet=<id>`, `?category=<id>`, `?month=YYYY-MM`, `?select=1`)*
- **Screen Goal:** Browse, search, and filter *"where, when, and how my money went"* as a calm, checkbox-free chronological journal — and switch cleanly into **Select Mode** to build an instant **Custom Flow Summary** from any chosen set of logs.

#### Layout Anatomy
- **Mobile (`375px–767px`):**
  1. **Sticky Clean Header:** Left: `Activity` (or `Business Activity` in Business Mode) + compact Month pill (`Apr 2026 ▾`). Right: quiet **`Select`** text pill + Filter icon (with active-filter dot) + Privacy Blur toggle.
  2. **Search & Quick-Type Bar:** Clean `16px` search pill (`Search construction, lunch, GCash...`) + 4 quick chips (`All`, `Spend`, `Income`, `Transfers`) + active custom-category filter chips if applied.
  3. **Slim Period Ribbon:** Single calm bar showing `In +$4,800 · Out −$3,300 · Net +$1,500` in crisp `tabular-nums` (scoped strictly to the active workspace).
  4. **Chronological Day-Grouped Stream (Zero Checkboxes by Default!):**
     - Day headers (`Today`, `Yesterday`, `Mon, Apr 13`) with subtle right-aligned daily net total.
     - Crisp breathable rows: Stationery Category Swatch + SVG Icon | **Where & What** (e.g., `Hardware supply` + subtle `Construction` pill) + **When · How** line (`10:15 AM · Business Bank`) | Right-aligned signed `tabular-nums` amount.
     - **Single-tap** opens `/activity/:id` Aesthetic Flow Receipt Detail.
     - **Calm Day Marker:** Zero-outflow days display a serene 1-line aqua bubble badge (`"Calm Day · $0 spent"`).
  5. **Clean Select Mode (Activated via `Select` button or Long-Pressing any row):**
     - Smooth `160ms` leading-column glide (`translateX(-8px) -> 0; opacity: 0 -> 1`, zero row-height shift!) revealing crisp `20px` circular check medallions. Selected rows gain a gentle `--color-paper-well` tint.
     - Top bar quietly shifts to: `Cancel` | `N selected` | `Select all` (within current filter!).
     - **Floating Selection Action Pill** glides up cleanly above the bottom dock (`translateY(16px) -> 0`, `220ms --ease-drawer`) in Tailored Slate-Navy (`--color-action-primary`):
       - Displays count + live running **`tabular-nums` subtotal** (e.g., `4 selected · 3,300.00`)
       - Quiet secondary icon button: **`Recategorize`** (opens custom category picker sheet for bulk reassignment — great when tidying imported or rushed logs!)
       - Primary tactile button: **`Create Summary →`** (routes directly to **`/summary?ids=...`**!)
- **Desktop (`>= 1024px`):**
  - Clean `max-w-[1040px]` **Split Editorial Layout**:
    - **Left (`62%`):** Search, quick filters, `Select` toggle, and Day-Grouped Timeline (supports `Shift+Click` range select in Select Mode!).
    - **Right (`38%`, sticky):**
      - Default mode: Month Summary Card + Category/Wallet quick facets OR inline **Receipt Preview** of clicked row.
      - Select Mode: Live **Mini Selection Tally Card** showing running total, live mini category breakdown of selected logs, `Bulk Recategorize`, and prominent **`Create Summary Card →`** CTA!

#### Anti-Clutter Guardrails
- **Kept Out:** No persistent checkboxes cluttering every row in normal browsing, no multi-column spreadsheet grid, no inline edit fields inside rows, no noisy bulk-delete toolbar staring at users by default, no cross-workspace transaction bleed.
- **Tucked Into Sheets:** Multi-facet filtering (by Custom Categories, Wallets, Date Range, Amount Range) and Bulk Recategorize live in crisp bottom sheets; deleting requires explicit confirmation.

#### Interactive Flow Mascot Role
- **Suit:** **Flow Coach Blazer** (`flow-coach-blazer.jpg`, Personal) / **Classic Slate-Navy CEO Suit** (`flow-ceo-suit.jpg`, Business) — purposefully quiet so the timeline stays ultra-scannable.
- **Trigger:** Appears in three helpful states:
  1. **Calm Day Streak badge** in the summary ribbon (*"Quiet day — current stayed calm."*).
  2. **Zero-Match Search / Empty State:** Gentle portrait medallion (*"No logs match 'gas' in Apr — check All Time?"* or *"Log your first flow to start your stream."*).
  3. **Select Mode Hint (First Time Only):** Tiny dismissible tip (*"Pick any logs to bundle a clean summary card!"*).
- **Interaction:** Tapping Flow in empty states triggers 1-tap `Clear filters` or `Log first flow -> /add`.

#### Why It's Screenshot-Worthy
Serene grouped stationery rows with custom stationery swatches (*Construction, Food, Transportation, Gas*) and a razor-sharp floating Navy Selection Pill totaling selected expenses live before launching `/summary`.

---

### Route 4: `/activity/:id` — Aesthetic Flow Receipt Detail

- **URL Path:** `/activity/:id`
- **Screen Goal:** Elevate any individual log into a collectible, editorial digital receipt answering **Where, What, When, and How** at a glance — effortlessly editable and shareable.

#### Layout Anatomy
- **Mobile (`375px–767px`):**
  1. **Quiet Top Bar:** `← Back` + right actions: `Share` (`/share?template=receipt&flow=:id`) and `Edit`.
  2. **Template B — Aesthetic Flow Receipt Card** (centered `max-w-[420px]`, `--color-paper-elevated`, subtle scalloped paper tear footer):
     - **Receipt Top Stamp:** Custom Category Swatch Medallion (`40px`), Merchant/What title (`Bricolage Grotesque 700`), subtle `IBM Plex Mono` serial (`FLW-0412-09A`) + **`BUSINESS LEDGER`** tag if belonging to Business Mode.
     - **Sculptural Hero Amount:** `<MoneyAmount />` (`− $1,000.00`, `44px` `Hanken Grotesk 700 tabular-nums`) + 1-tap Privacy Blur icon beside it.
     - **Dashed Stationery Divider** (`1px dashed --color-rule-strong`).
     - **Structured "Where · When · How" Ledger (`<dl>`):**
       - **WHERE:** Custom Category chip (`Construction`) + Place/Merchant (`Hardware Supply`)
       - **WHAT:** Note/memo line (rendered only if entered — zero empty placeholder boxes!)
       - **WHEN:** Exact Date & Local Time (`Sun, Apr 12, 2026 · 10:15 AM`)
       - **HOW:** Source Wallet tactile pill (`Business Checking` or `Bank → Cash` for transfers, tappable to filter `/activity?wallet=...`)
     - **Optional Attached Photo:** Shown cleanly only if attached; tap to expand lightbox.
     - **Flow Cameo Strip (Tinted Well):** Compact `48px` Flow Portrait Medallion beside a contextual 1-line margin note.
  3. **Calm Footer Actions (Outside Receipt):** `Add to Custom Summary` (quick jump into `/activity?select=1&preselect=:id`), `Duplicate`, and quiet `Delete` (deliberate confirmation sheet / hold-to-delete).
- **Desktop (`>= 1024px`):**
  - Centered focused receipt card (`max-w-[480px]`) on warm pearl-cream canvas with crisp action pills aligned neatly below (`Edit Flow`, `Share Receipt Card`, `Duplicate`, `Delete`).

#### Anti-Clutter Guardrails
- **Kept Out:** No editable form inputs visible on initial view (read-first boutique craft!), no system audit metadata ("Updated 3m ago / ID #98a2"), no empty "Add a note / Add photo / Add tag" boxes spoiling the receipt silhouette.
- **Tucked Into Sheets:** Editing opens the pre-filled tactile `Edit Flow Sheet` (reusing `/add` components cleanly, including workspace reassignment if a flow was logged in the wrong mode!).

#### Interactive Flow Mascot Role
- **Suit (Context-Matched):**
  - Everyday log -> **Flow Coach Blazer** (`flow-coach-blazer.jpg`) (*"Tidy record — logged right on time."*)
  - Pattern / notable category frequency -> **Charcoal Pinstripe Analyst Suit** (`flow-analyst-suit.jpg`) (*"3rd Food & Drink log this week · $38.00 total."*)
  - Income / Business revenue -> **Midnight Celebration Tuxedo** (`flow-celebration-tux.jpg`) (*"Sweet inflow — smooth sailing ahead."*)
- **Trigger:** Computed deterministically in `src/core/mascot/mascotEngine.ts` from the entry's workspace, type, and recent frequency.
- **Interaction:** Tapping Flow gently tilts the cameo (`transform: rotate(-2deg)`) and surfaces a quick `Share Receipt Card →` prompt.

#### Why It's Screenshot-Worthy
Every single transaction — whether a $6 matcha or a $1,000 Construction hardware supply invoice — looks like a crisp Japanese stationery receipt stamped with a suited goldfish note and optional `BUSINESS LEDGER` seal.

---

### Route 5: `/wallets` — Digital Wallets & Sources

- **URL Path:** `/wallets`
- **Screen Goal:** Make every money container (Cash, Bank Accounts, E-Wallets, Credit Cards) inside the active **Personal** or **Business** workspace feel tactile, collectible, and effortless to transfer between — anchoring the **"How"** pillar.

#### Layout Anatomy
- **Mobile (`375px–767px`):**
  1. **Top Bar:** Clean 2-pill switcher **`[ Wallets | Pots ]`** (switches smoothly between `/wallets` and `/goals`) + right `+` button (`Add Wallet` sheet). *(Business Mode renders the crisp `2px` slate-navy top rail + `Business` badge.)*
  2. **Liquid Summary Header:** Total available balance across active wallets in the current workspace (`Available Cash · $4,820.50` in `tabular-nums`), plus a quiet `Credit Used` chip ONLY if credit cards exist.
  3. **Collectible Tactile Wallet Card Stack:**
     - Breathable matte stationery cards (`Cash` Warm Linen Pearl, `Bank` Tailored Slate-Navy, `E-Wallet` Calm Bubble Aqua, `Credit` Brushed Warm Charcoal):
       - Top: Wallet Type icon + Name (`GCash`, `Business Checking`, `Petty Cash`) + subtle primary star dot.
       - Bottom: Crisp `tabular-nums` balance + `Last flow 2h ago` (plus a serene utilization bar on Credit cards only).
  4. **Pinned Quick Action:** One tactile **`⇄ Move Money`** pill floating cleanly above the bottom dock -> `/add?type=transfer`.
- **Desktop (`>= 1024px`):**
  - `max-w-[1040px]` **2- or 3-column Collectible Card Gallery** with the Summary & `Move Money` header bar. Clicking any wallet card slides open a sleek right-hand **Wallet Detail Drawer** (recent flows, quick balance reconcile, archive, default toggle).

#### Anti-Clutter Guardrails
- **Kept Out:** No bank-password linking walls, no 16-digit PANs, no edit/delete/transfer button clusters cluttering individual card faces, no mixing Personal wallets into Business Mode.
- **Tucked Into Sheets:** Tapping a wallet card opens the **Wallet Detail Sheet** (`Recent 5 flows`, `Adjust / Reconcile Balance`, `Set Default`, `Exclude from Safe-to-Spend`, `Card Finish`, `Archive`).

#### Interactive Flow Mascot Role
- **Suit:** **Flow Coach Blazer** (`flow-coach-blazer.jpg`, literally holding the mini wallet!) in Personal Mode; **Classic Slate-Navy CEO Suit** (`flow-ceo-suit.jpg`) in Business Mode; switches briefly to **Charcoal Pinstripe Analyst Suit** inside `Reconcile Balance` (*"Let's tidy the difference with a clean +$15 adjustment."*).
- **Trigger:** Viewing `/wallets`, completing a transfer, or reconciling a wallet balance.
- **Interaction:** Tapping Flow in the summary bar gives a concise wallet tidbit (*"4 Personal wallets synced · GCash is your top source this week."*).

#### Why It's Screenshot-Worthy
Four restrained matte stationery finishes (Linen Pearl, Slate Navy, Bubble Aqua, Brushed Charcoal) paired with Flow clutching its own stitched navy wallet look like collectible designer cards — especially clean under Water-Glass Privacy Blur.

---

### Route 6: `/insights` — Spending Insights

- **URL Path:** `/insights` *(optional query params: `?period=week|month|30d`)*
- **Screen Goal:** Answer *"where, when, and how did my money go?"* in 3 seconds through calm, story-led visuals guided by Flow in the **Analyst Suit** — including full support for custom user-defined categories.

#### Layout Anatomy
- **Mobile (`375px–767px`):**
  1. **Top Bar:** Clean 2-pill switcher **`[ Insights | Guards ]`** (`/insights` ↔ `/budgets`) + right **`Share`** button -> `/share`.
  2. **Period & Privacy Strip:** Compact toggle (`This Week` | `This Month` | `Last 30d`) + Privacy Blur button.
  3. **Analyst Flow Takeaway Banner (Hero):**
     - **Flow Mascot in Charcoal Pinstripe Analyst Suit with glasses & loupe** (`flow-analyst-suit.jpg`) paired with ONE clear plain-English insight sentence: *"Construction and Transportation made 61% of Business outflow — $420 calmer than last month."*
     - Small `Next note ↻` cue (tap Flow to cycle 3 computed takeaways: Top Where, Calmest When, Main How).
  4. **Module 1 — WHERE It Went (Custom Category Horizontal Bars):**
     - Clean zero-based horizontal bars (`14px` thick, `2px` end radius, 8-swatch stationery colors, NO pie/donut charts!) showing top 5 categories (including user-created ones like *Construction, Food, Transportation, Gas*) + `Other` rolled up. Tapping any bar opens a focused sheet of those flows (with a 1-tap `Summarize these →` shortcut to `/summary`!).
  5. **Module 2 — WHEN It Flowed (Calm Cadence Strip):**
     - Minimal 7-day or weekly rhythm bars highlighting zero-spend days with soft aqua bubble dots (`"3 calm days"`).
  6. **Module 3 — HOW You Paid (Source Mix):**
     - Crisp horizontal proportion bar comparing active workspace wallets (`54% E-Wallet · 31% Bank · 15% Cash`).
- **Desktop (`>= 1024px`):**
  - Clean editorial **Bento Layout** (`max-w-[1040px]`): Full-width **Analyst Flow Headline Banner** (with `Create Recap Card →` CTA) above a 2-column split (Left: **WHERE It Went**; Right stacked: **WHEN It Flowed** + **HOW You Paid**).

#### Anti-Clutter Guardrails
- **Kept Out:** No pie charts, no donut walls, no multi-axis line charts, no 20-category rainbow legends, no accounting jargon ("EBITDA", "burn rate"), no mixing Personal and Business analytics.
- **Tucked Into Sheets:** Tapping any category bar, day bar, or wallet slice opens a clean **Slice Detail Sheet** with matching transactions and deep links to `/activity` or `/summary`.
- **Hard Cap:** Strictly **3 visual modules** answering Where, When, and How.

#### Interactive Flow Mascot Role
- **Suit:** **Charcoal Pinstripe Analyst Suit** (`public/mascots/flow-analyst-suit.jpg`, gold-rim glasses + brass magnifying glass).
- **Trigger:** Entering `/insights`, changing period, switching Personal ↔ Business, or tapping a specific category bar (Flow reacts specifically to that category!).
- **Interaction:** Tapping Flow triggers a subtle curious tilt (`rotate(2.5deg)`) and cycles through 3 calculated takeaways, ending with a gentle nudge to craft a shareable card on `/share`.

#### Why It's Screenshot-Worthy
Flow in pinstriped wool and gold-rim spectacles beside one razor-sharp headline and three serene horizontal stationery charts reads like an editorial magazine page — and looks effortless in `% Only` Privacy Mode.

---

### Route 7: `/budgets` — Flow Guards

- **URL Path:** `/budgets`
- **Screen Goal:** Make spending limits (Personal Flow Guards or Business Cost Guards) feel calm and constructive through horizontal **Water-Level Capsules** and zero-shame coaching led by **Flow Coach Blazer**.

#### Layout Anatomy
- **Mobile (`375px–767px`):**
  1. **Top Bar:** Clean 2-pill switcher **`[ Insights | Guards ]`** + right `+` button (`New Flow Guard` sheet — supports ANY custom category like *Construction*, *Food*, or *Gas*!).
  2. **Coach Flow Tidal Summary Card:**
     - **Flow Mascot in Flow Coach Blazer** (`flow-coach-blazer.jpg`) beside overall workspace headroom: **`$460 remaining across 4 Guards · 11 days left`**, paired with one calm coaching line (*"Steady tide! Food is cozy, while Transit has room to glide."*).
  3. **Water-Level Flow Guard Cards (1-column breathable stack on mobile, 2-column `>= 480px`):**
     - Each card features a `14px`-tall rounded **Water-Level Capsule** filled smoothly via GPU `transform: scaleX(ratio)` (`transform-origin: left`):
       - **Calm Tide (`0–74%`):** Translucent Bubble Aqua (`--color-aqua-bubble` + `--color-aqua` meniscus) — *"Smooth"*
       - **Cozy Tide (`75–94%`):** Warm Koi Amber (`--color-caution`) — *"Getting cozy"*
       - **Over the Brim (`95%+`):** Soft Terracotta-Coral (`--color-spend`, NEVER alarm siren red!) — *"Over the brim"*
     - Strictly **4 elements per card**: Custom Category Icon & Name, Water-Level Capsule, **`$124 left`** (abundance-first `tabular-nums`), and subtle `of $300` caption.
- **Desktop (`>= 1024px`):**
  - `max-w-[1040px]` layout: Top **Coach Flow Tidal Banner** + **2- or 3-column Water-Level Guard Grid**. Clicking any guard opens a right-hand **Guard Detail Drawer** (daily safe pace, linked flows, rollover toggle, 1-tap rebalance).

#### Anti-Clutter Guardrails
- **Kept Out:** No harsh red alert banners, no guilt-trip warning icons, no mandatory zero-based budgeting setup blocking app use, no multi-month variance spreadsheets.
- **Tucked Into Sheets:** Editing limit cap, choosing custom categories, rollover toggle, cycle reset date, linked flows, and the **1-Tap Gentle Rebalance** helper (*"Borrow $25 from Fun Money → Food"*) live cleanly inside the Guard Detail Sheet.

#### Interactive Flow Mascot Role
- **Suit:** **Flow Coach Blazer** (`public/mascots/flow-coach-blazer.jpg` — warm camel blazer & mini navy wallet).
- **Trigger:** Opening `/budgets`, a guard crossing `75%` or `95%`, or completing a rebalance.
- **Interaction:** Tapping Flow offers a calm daily pacing note (*"Aim for ~$18/day in Food this week to coast smoothly."*). If a guard is over the brim, Flow's bubble provides a 1-tap **`Glide & Rebalance`** pill — zero shame, instant action.

#### Why It's Screenshot-Worthy
Translucent aqua and warm amber water-level capsules paired with Flow Coach Blazer clutching the mini wallet make budgets look tranquil and inviting rather than punitive.

---

### Route 8: `/goals` — Savings Pots & Milestones

- **URL Path:** `/goals`
- **Screen Goal:** Turn Personal savings goals (e.g., *Kyoto Trip*, *Rainy Day Fund*) and Business reserves (e.g., *Equipment Fund*, *Tax Reserve*) into tangible, visual pots with crisp black-tie celebrations.

#### Layout Anatomy
- **Mobile (`375px–767px`):**
  1. **Top Bar:** Clean 2-pill switcher **`[ Wallets | Pots ]`** + right `+` button (`Create Pot` sheet).
  2. **Savings Horizon Banner:** Combined saved total in active workspace (`$2,450 saved` in `tabular-nums`), subtle pace caption, and **Flow Mascot** cheering beside the closest milestone (`"Only $150 to hit 75% on Kyoto Trip!"`).
  3. **Active Pots Grid (`2-column` tactile cards on mobile):**
     - Each Pot displays: Custom SVG medallion, Pot Name, smooth aqua/pearl fill gauge, `%` badge + `$1,350 / $2,000` (`tabular-nums`), and a crisp **`+ Top Up`** pill (opens quick preset sheet `+$10 / +$25 / +$50 / Custom` or `/add?type=transfer&goal=:id`).
  4. **Achieved Milestones Shelf (Below Active Pots):**
     - Completed (`100%`) pots graduate into collectible trophy cards with completion date and a **`Share Win`** button -> `/share?template=goal&goal=:id`.
- **Desktop (`>= 1024px`):**
  - `max-w-[1040px]` layout: Top **Horizon Banner** + **3-column Pot Gallery** + **Achieved Milestones Shelf**. Clicking a pot opens a sleek side drawer showing contribution history, target date pace, and `Top Up` / `Withdraw`.

#### Anti-Clutter Guardrails
- **Kept Out:** No APY/investment brokerage calculators, no forced auto-debit setup walls, no cluttered contribution tables inline on cards.
- **Tucked Into Sheets:** Pot creation/editing, target date estimator, full top-up history, and withdrawal confirmation sit inside focused sheets.

#### Interactive Flow Mascot Role
- **Suit:** **Midnight Celebration Tuxedo** (`public/mascots/flow-celebration-tux.jpg` — tuxedo, bow tie, gold lapel pin, cheering fins & coins) activates automatically whenever a pot crosses `25%`, `50%`, `75%`, or `100%` or when viewing Achieved Milestones! Everyday browsing shows **Flow Coach Blazer** (`flow-coach-blazer.jpg`).
- **Trigger:** Topping up a pot across a quarter milestone, hitting `100%`, or opening an Achieved Milestone card.
- **Interaction:** Crossing a milestone triggers a snappy `<450ms` celebratory hop & bubble shimmer (`transform`/`opacity`, disabled under `prefers-reduced-motion`) + 1-tap **`Create Milestone Card`** CTA -> `/share?template=goal&goal=:id`.

#### Why It's Screenshot-Worthy
Rising pastel savings pots paired with Flow popping in wearing a Midnight Tuxedo with raised cheering fins creates an unmistakable pride moment made for Stories and group chats.

---

### Route 9: `/summary` — Custom Selection Summary *(Select-to-Summary Flow)*

- **URL Path:** `/summary` *(driven by selected log IDs via route state or `?ids=f1,f2,f3,f4`, optional `?title=...`)*
- **Screen Goal:** Deliver FLOW's killer **Select-to-Summary** payoff — transforming any hand-picked subset of logs from `/activity` (e.g., *Construction 1,000*, *Food 1,000*, *Transportation 1,000*, *Gas 300*) into a crystal-clear, executive-ready, screenshot-worthy itemized summary showing **Total, Where, What, and When** with 1-tap PNG export.

#### Layout Anatomy
- **Mobile (`375px–767px`):**
  1. **Minimal Top Bar:** `← Back` (returns cleanly to `/activity` keeping selection intact if user wants to tweak picks!) + `Summary` title + compact **`Edit Picks`** link.
  2. **Template C — Live Custom Selection Summary Card (WYSIWYG Center Stage):**
     - **Card Top Header:** `FLOW` wordmark + Workspace Stamp (`BUSINESS LEDGER` in `IBM Plex Mono` if Business Mode, or `PERSONAL FLOW`) + mono serial (`FLW-BIZ-0414`).
     - **Hero Title, Date Span & Total + Flow Medallion:**
       - Left: Editable title (`Selected flows` / `Project site run`), automatic **WHEN** date span (`Apr 12 – Apr 14, 2026`), sculptural `tabular-nums` **TOTAL** (`$ 3,300.00`), and item count (`4 selected logs`).
       - Right: **`96px` Flow Portrait Medallion** — defaulting to **Flow Coach Blazer** (`flow-coach-blazer.jpg`), 1-tap switchable right from the studio dock!
     - **Section 1 — WHERE It Went (Custom Category Breakdown):**
       - Zero-based horizontal stationery bars grouping ONLY the selected logs by their custom categories (e.g., `Construction 1,000.00`, `Food 1,000.00`, `Transportation 1,000.00`, `Gas 300.00`) in crisp `tabular-nums`.
     - **Section 2 — WHAT & WHEN (Clean Itemized Ledger):**
       - Hairline-separated concise rows showing each log's note/merchant (**What**), local date & time (**When**), and amount (e.g., `Hardware supply · Apr 12 10:15 · 1,000.00`).
       - Smart auto-density: Displays all items cleanly up to 6 logs; for 7+ selected logs, shows category subtotals + top items (`+ N more`) with an outside toggle to switch `Compact` ↔ `Full`.
     - **Tailored Flow Readout Well:** Soft `--color-paper-well` box quoting Flow (*"Four logs totaled cleanly — ready to share or archive."*) + crisp stationery footer (`Go with the FLOW · 4 items · 3,300.00`).
  3. **Ultra-Clean Outside Controls Dock (Never Cluttering the Exported Card!):**
     - Inline **Title input** (`Tap to rename summary`, `16px` font)
     - **1-Tap Mascot Suit Strip:** `Coach Blazer` *(Default)* · `Analyst` · `CEO Suit` · `Tuxedo` (+ unlocked suits)
     - **Quick Toggles Row:** `Privacy Blur` (Water-Glass Blur on exact totals/items) | `Density: Auto / Compact / Full` | `Ratio: 4:5 / 9:16 / 1:1`
  4. **Pinned Export Footer:** Full-width Tailored Navy **`Save PNG / Share`** CTA + `Copy Image` icon button + subtle `Customize Theme →` link opening `/share?template=selection&ids=...`.
- **Desktop (`>= 1024px`):**
  - Spacious **2-Column Summary Studio** (`max-w-[1040px]`):
    - **Left (`56%`):** Centered high-craft Custom Selection Summary Card preview on warm studio mat.
    - **Right (`44%`):** Clean 380px control panel (Editable Title, 4-Suit Quick Switcher, Surface Theme `Pearl / Midnight Navy`, Privacy Blur toggle, Item Density `Auto / Compact / Full`, Aspect Ratio, `Download PNG`, `Copy PNG`, and `Export Selected CSV` bonus button for Business expense reports!).

#### Anti-Clutter Guardrails
- **Kept Out:** Never dumps ungrouped raw timestamps/wallet UUIDs into the card, never includes unselected logs, never shows form controls *inside* the exported card image, never mixes Personal and Business entries into one selection.
- **Tucked Into Sheets:** Tweaking which transactions are included returns cleanly to `/activity` Select Mode (preserving checkmarks) or opens a lightweight `Selected Items Checklist` sheet so you can uncheck a stray item in 1 tap.

#### Interactive Flow Mascot Role
- **Suit:** Defaults to **Flow Coach Blazer** (`public/mascots/flow-coach-blazer.jpg`, holding the mini wallet), with instant 1-tap switching to **Charcoal Pinstripe Analyst Suit**, **Classic Slate-Navy CEO Suit**, or **Midnight Celebration Tuxedo** directly in the control bar!
- **Trigger:** Generating a summary from `/activity`, toggling Privacy Blur, or switching Flow's outfit.
- **Interaction:** Tapping Flow directly on the summary card cycles between 3 crisp, context-aware summary quotes (*"Four logs totaled cleanly — ready to share or archive."*, *"Construction & Transit led this run."*, *"Go with the FLOW — every line accounted for."*).

#### Why It's Screenshot-Worthy
This is an instant utility-meets-delight showstopper: whether reconciling a weekend group trip (*Personal*) or sending a client/partner an itemized site-expense rundown (*Construction, Food, Transportation, Gas* in *Business*), it generates a boutique stationery card in 2 seconds that looks 10x better than an Excel screenshot.

---

### Route 10: `/share` — Shareable Flow Card Studio

- **URL Path:** `/share` *(optional query params: `?template=weekly|monthly|selection|goal|streak|receipt`, `?flow=<id>`, `?goal=<id>`, `?ids=...`)*
- **Screen Goal:** Provide a zero-Photoshop studio for crafting gorgeous, **privacy-safe** aesthetic cards (Weekly/Monthly Recaps, Custom Selection Summaries, Savings Milestones, Calm Streaks, Single Receipts) showcasing Flow in suit — ready to post anywhere.

#### Layout Anatomy
- **Mobile (`375px–767px`):**
  1. **Minimal Top Bar:** `← Back` + `Card Studio` + aspect ratio switcher (`9:16 Story` | `4:5 Post` | `1:1 Square`).
  2. **Live Card Preview Stage (Top ~52%):** Crisp WYSIWYG card framed safely inside IG/TikTok UI safe zones (Template A Weekly Flow Card, Template B Receipt, or Template C Selection Summary), displaying active workspace mark (`FLOW` / `BUSINESS LEDGER`), hero takeaway, custom category bars, and **Flow Portrait Medallion**.
  3. **Privacy-First Safety Pill Bar (Unmissable, Right Below Preview):**
     - 3-way segmented control: **`% Only (Safe)`** *(DEFAULT ON for Recaps!)* | **`Water Blur`** | **`Exact Amounts`**.
  4. **3-Row Compact Studio Controls:**
     - **Template:** `Weekly Recap` · `Monthly` · `Selection` · `Goal Win` · `Calm Streak` · `Receipt`
     - **Theme:** `Warm Pearl` · `Midnight Navy` · `Aqua Glass`
     - **Flow Suit:** `Coach Blazer` · `CEO Suit` · `Analyst` · `Tuxedo` (+ habit-unlocked suits)
  5. **Pinned Bottom Export Bar:** Full-width **`Save / Share PNG`** CTA + `Copy Image` icon button.
- **Desktop (`>= 1024px`):**
  - Clean **2-Column Studio** (`max-w-[1040px]`): Left centered WYSIWYG preview stage; Right tidy 380px control card with Privacy Mode, Template, Surface Theme, Suit Picker, Quote Cycler, and `Download PNG` / `Copy Image`.

#### Anti-Clutter Guardrails
- **Kept Out:** No freeform sticker drag-and-drop, no custom font/hex-color pickers, no opacity sliders, no social OAuth logins, no obnoxious oversized promotional banners inside exported images.
- **Tucked Into Sheets:** Picking a specific past week, transaction receipt, goal pot, or set of selected logs opens a focused picker sheet only when tapped.

#### Interactive Flow Mascot Role
- **Suit:** Smart-defaults by template (**Flow Coach Blazer** for everyday & Selection Summaries, **Analyst Suit** for Weekly/Monthly Recaps, **Celebration Tuxedo** for Goal Wins & Streaks, **CEO Suit** for Business Recaps) — freely swappable across all unlocked suits.
- **Trigger:** Changing template, switching Privacy Mode (Flow smiles warmly when `% Only` is on), or tapping Flow on the preview canvas.
- **Interaction:** Tapping Flow directly on the preview cycles 3 curated editorial quotes matched to the card template and active workspace.

#### Why It's Screenshot-Worthy
Purpose-built to look like a Japanese stationery postcard meets modern editorial design, with `% Only` and Water-Glass Privacy Blur making public sharing 100% stress-free.

---

### Route 11: `/mascot` — Flow Companion, Suit Wardrobe & App Icon Picker

- **URL Path:** `/mascot`
- **Screen Goal:** Deepen joy and habit consistency in a calm, tactile companion hub where Flow reflects your live financial rhythm, lets you customize your **App Icon & Everyday Outfit** across all 4 core suits (anchored by **Flow Coach Blazer**), and unlocks 6 bespoke bonus suits through gentle money habits.

#### Layout Anatomy
- **Mobile (`375px–767px`):**
  1. **Clean Top Bar:** `← Back` + live Mood Pill (`Mood: Everyday Wallet Guard ▾` — tapping opens the transparent 3-factor Mood Breakdown sheet).
  2. **Interactive Companion Stage (Top ~42%):**
     - Large high-craft **Flow Enamel Medallion** (`148px`) floating gently (`8s` subtle `3px` drift, pauses under reduced motion) surrounded by tappable translucent SVG aqua bubbles.
     - Crisp live HTML speech bubble overhead delivering a state-aware zero-shame check-in line.
  3. **Wardrobe & App Icon Shelf (Bottom ~58%):**
     - Compact mode toggle row: **`Auto-Tailored Suits`** (ON by default so Flow shifts contextually for Insights, Payday, Business Mode, etc.) vs. **`Pin One Suit Everywhere`**.
     - **Section A — Core 4 Suits & Selectable App Icons:**
       1. **Flow Coach Blazer** (`flow-coach-blazer.jpg`) — *Default App Icon & Primary Mascot* (warm camel blazer & mini navy wallet)
       2. **Classic Slate-Navy CEO Suit** (`flow-ceo-suit.jpg`) — Crisp slate-navy blazer & waving fin
       3. **Midnight Celebration Tuxedo** (`flow-celebration-tux.jpg`) — Tuxedo, bow tie, gold lapel pin & coins
       4. **Charcoal Pinstripe Analyst Suit** (`flow-analyst-suit.jpg`) — Pinstripes, gold-rim glasses & brass loupe
       - Each card offers crisp 1-tap **`Wear`** and subtle **`Use as App Icon`** actions (updates Web PWA `<link rel="icon">` / preview immediately, and hooks into native alternate app icons on Expo!).
     - **Section B — 6 Habit-Unlocked Bonus Suits** *(locked cards show warm silhouettes + calm progress pips — zero paywalls, zero broken-streak punishment!)*:
       - *Linen Resort Shirt* (1 calm weekend inside Flow Guards)
       - *Rainy-Day Trench Coat* (Fund an Emergency Pot to 25%+)
       - *Velvet Midnight Robe* (5 evening check-ins or 7 days in Midnight Navy Dark Mode)
       - *Botanical Sage Vest* (3 net-positive weeks)
       - *Varsity Flow Jacket* (14-day logging streak with 2 free grace days)
       - *Golden Koi Gala Blazer* (Complete your first Savings Pot 100%)
- **Desktop (`>= 1024px`):**
  - Balanced **2-Column Companion Studio** (`max-w-[1040px]`):
    - **Left (`42%`, sticky):** Spacious interactive Flow Stage, transparent 3-factor Mood Card (*Cashflow Calm*, *Guard Headroom*, *Logging Rhythm*), active App Icon preview squircle, and `Share Outfit Card →` (`/share`).
    - **Right (`58%`):** Breathable 2-column Wardrobe Grid with instant live try-on preview on the left stage.

#### Anti-Clutter Guardrails
- **Kept Out:** No coins/gems/storefronts, no paid cosmetics, no stressful streak-loss countdown clocks, no noisy achievement popups spamming other screens.
- **Tucked Into Sheets:** The 3-factor **Mood Transparency Breakdown** and locked-suit progress criteria open cleanly in lightweight sheets on tap.

#### Interactive Flow Mascot Role
- **Suit:** Interactive showcase for **all 4 core artworks + 6 habit-unlocked suits**, crossfading smoothly (`180ms opacity + filter: blur(2px)`) with zero layout jump.
- **Trigger:** Tapping Flow, popping individual floating bubbles, equipping a suit, or switching App Icon.
- **Interaction:**
  - **Tap Flow:** Tactile squish-rebound (`240ms`), spawns 3 rising aqua bubbles, cycles affectionate real-data lines (*"Holding your wallet steady today."* / *"Four calm days straight — nice current."*).
  - **Tap Floating Bubbles:** Each bubble pops crisply (`scale(1.15)` + `opacity: 0`) and regenerates softly.

#### Why It's Screenshot-Worthy
Switching between **Flow Coach Blazer**, **CEO Suit**, **Celebration Tuxedo**, and **Analyst Suit** as both your live companion and app icon — alongside a cozy wardrobe earned purely through calm money habits — turns a utility app into a collectible cult favorite.

---

### Route 12: `/welcome` — Friendly 3-Step Onboarding

- **URL Path:** `/welcome`
- **Screen Goal:** Guide a first-time user from cold start to a live, personalized Home Wallet Pulse in **under 45 seconds** — local-first, zero login wall, zero bank-credential stress.

#### Layout Anatomy
- **Mobile (`375px–767px`):** Full-screen `100svh` serene pearl-cream canvas (no bottom dock!), crisp 3-pill progress indicator at top, subtle `Skip` on optional steps, single thumb-friendly CTA above `safe-area-inset-bottom`.
  - **Step 1 — Meet Flow & Pick Currency:**
    - Hero **Flow Coach Blazer** (`flow-coach-blazer.jpg`, holding the mini navy wallet) inside a warm enamel medallion with live `"Go with the FLOW"` speech bubble.
    - Headline: *"Know where, when, and how your money flows."*
    - Auto-detected Currency chips (`USD $`, `PHP ₱`, `EUR €`, `GBP £`, `JPY ¥`, `SGD S$`, + searchable sheet) + optional first-name input.
    - Primary CTA: **`Set Up Your First Wallet →`**.
  - **Step 2 — Add Your First Wallet (+ Optional Business Mode Toggle):**
    - Live matte Wallet Card preview updating as you pick type (`Cash`, `Bank`, `E-Wallet`, `Card`), wallet name, optional starting balance (`inputmode="decimal"`, `"Adjustable anytime"`), and card finish.
    - Subtle quiet toggle beneath: **`Also enable Business Mode`** (OFF by default for pure simplicity — or 1 tap ON to spin up a clean isolated Business workspace with starter categories like *Construction, Transportation, Gas, Materials*!).
    - Primary CTA: **`Looks Great →`**.
  - **Step 3 — Pick Starter Categories or Dive Right In:**
    - Clean preview of starter categories with a quick **`+ Add your own`** chip (so users immediately feel the custom-category freedom!) + brief visual nod to the center **`+`** 3-second logger.
    - Primary CTA: **`Go with the Flow`** -> enters `/`, plus quiet secondary link **`Explore with sample data`** (pre-populates realistic Personal + Business sample flows for instant MVP exploration!).
- **Desktop (`>= 1024px`):**
  - Centered serene editorial card (`max-w-[520px]`) on warm pearl-cream backdrop with full `Enter` keyboard progression.

#### Anti-Clutter Guardrails
- **Kept Out:** No forced account signup wall, no bank Plaid linking flow, no 10-question financial quiz, no push-notification permission modal on Step 1.
- **Tucked Into Sheets:** Full world-currency search picker sits cleanly in a searchable bottom sheet if not among the 6 quick currency pills.

#### Interactive Flow Mascot Role
- **Suit:** **Flow Coach Blazer** (`public/mascots/flow-coach-blazer.jpg`, default hero).
- **Trigger:** Advancing steps, toggling Business Mode (Flow briefly winks / previews CEO Suit badge!), or tapping Flow directly.
- **Interaction:** Tapping Flow pops 3 aqua bubbles and greets the user warmly (*"Ready when you are — let's keep it calm."*).

#### Why It's Screenshot-Worthy
Clean editorial typography, the iconic wallet-holding Flow Coach Blazer hero, and a live-updating matte wallet card make first launch feel crafted and instantly memorable.

---

### Route 13: `/settings` — Preferences, Custom Categories, Privacy & Data Export

- **URL Path:** `/settings`
- **Screen Goal:** Offer calm, transparent control over appearance, app icon, custom categories per workspace, screenshot privacy defaults, and 100% user-owned local-first export/backup.

#### Layout Anatomy
- **Mobile (`375px–767px`):**
  1. **Clean Top Bar:** `← Back` + `Settings`.
  2. **4 Clean Editorial Sections:**
     - **Section 1 — Look, Icon & Rhythm:**
       - Theme (`Warm Pearl Light` / `Midnight Navy Dark` / `System`)
       - **App Icon & Default Mascot** shortcut (shows active icon thumbnail defaulting to **Flow Coach Blazer**, opens 4-icon quick picker or `/mascot`)
       - Primary Currency & Month Cycle / Payday Date (`1st`, `15th`, custom)
       - Reduced Motion override
     - **Section 2 — Workspaces & Custom Categories:**
       - **Business Mode** toggle (enable/hide the top `Personal | Business` switcher if a user only wants Personal, with zero data loss!)
       - **Manage Categories** (opens clean workspace-tabbed sheet to add, rename, recolor across the 8 stationery swatches, or archive custom categories like *Construction, Food, Transportation, Gas*)
     - **Section 3 — Privacy & Screenshots:**
       - Default Water-Glass Privacy Blur style (`Water Blur` vs `Pearl Dots $••••`)
       - Default Share Card Privacy (`% Only` recommended)
       - Quick Balance Hide gesture (`Double-tap hero balance`)
     - **Section 4 — Your Data (100% Portable & Local-First):**
       - **`Export CSV`** — Choose `Current Workspace (Personal / Business)` or `All Workspaces`; outputs clean human-readable columns (`Workspace, Date, Time, Type, Category (Where), Note (What), Wallet (How), Amount, Currency`).
       - **`Download JSON Backup`** — Complete lossless versioned snapshot (both workspaces, wallets, custom categories, flows, Flow Guards, Savings Pots, unlocked suits & app icon choice).
       - **`Restore Backup`** — File picker opening a safe preview-before-overwrite sheet.
       - **`Demo Data Sandbox`** — 1-tap toggle to load/clear realistic Personal + Business sample flows (complete with custom categories ready to test Select-to-Summary!).
       - Quiet utility footer links: `Replay /welcome Tour` and deliberate two-step `Reset Local Data`.
  3. **Trust Footer:** Compact **Flow Coach Blazer** medallion + *"Local-first. Your ledger stays on your device."*
- **Desktop (`>= 1024px`):**
  - Clean centered editorial column (`max-w-[680px]`) with crisp inline segmented switches and subtle linen hairlines.

#### Anti-Clutter Guardrails
- **Kept Out:** No bloated billing/subscription upsell cards, no 20-toggle notification spam list, no raw JSON dumps inline on the screen.
- **Tucked Into Sheets:** Custom Category Manager, 4-Icon Quick Picker, Backup Restore Preview, Currency Picker, and Reset Confirmation open in clean dedicated sheets.

#### Interactive Flow Mascot Role
- **Suit:** **Flow Coach Blazer** (`flow-coach-blazer.jpg`) in the calm trust footer; briefly pops in **Midnight Celebration Tuxedo** inside the confirmation toast when a lossless JSON backup finishes downloading!
- **Trigger:** Scrolling to the trust footer, exporting a backup, or changing App Icon.
- **Interaction:** Tapping Flow in the footer gently bounces (*"Zero lock-in — your CSV & JSON backups are always yours."*).

#### Why It's Screenshot-Worthy
Clear local-first data dignity, instant Pearl ↔ Midnight Navy theme toggle, 4-icon Flow picker, and one-tap Demo Sandbox make even Settings feel refined and trustworthy.

---

## 4. Architecture Note: React Web MVP → Expo (or Capacitor) Portability

FLOW ships as a **mobile-first React Web MVP** first, architected cleanly so moving to **Expo (React Native)** or wrapping in **Capacitor** requires **zero rewrites** of money math, workspace isolation, custom categories, Select-to-Summary aggregation, or mascot logic.

### 4.1 Strict Layer Separation (`src/core/` vs `src/ui/`)
```text
src/
├── core/                      # 100% PURE TypeScript (Zero React, Zero DOM, Zero Window/Storage)
│   ├── types/                 # WorkspaceScope ('personal' | 'business'), FlowEntry, Wallet,
│   │                          # CustomCategory, FlowGuard, SavingsPot, MascotState, AppIconId
│   ├── ledger/                # Integer minor-unit math (cents), workspace-scoped selectors,
│   │                          # balance, safe-to-spend, transfers, chronological grouping
│   ├── categories/            # Custom category CRUD logic, 8-swatch stationery palette, starter seeds
│   ├── summary/               # summaryBuilder.ts — pure Select-to-Summary aggregator
│   │                          # (computes Total, Where bars, What/When ledger, date span, Flow readout)
│   ├── guards/                # Water-level %, tide states (smooth/cozy/brim), gentle rebalance math
│   ├── goals/                 # Pot progress %, quarter-milestone detector (25/50/75/100)
│   ├── mascot/                # mascotEngine.ts — default flow-coach-blazer, selectable icon/suit resolver,
│   │                          # Personal/Business auto-tailoring, mood engine, unlock rules, copy bank
│   ├── insights/              # Where/When/How aggregations & plain-English Analyst headline generator
│   └── export/                # Workspace-aware CSV formatter & versioned JSON backup validator
│
├── adapters/                  # Thin platform interfaces (swapped cleanly between Web & Expo/Capacitor)
│   ├── storage.ts             # loadSnapshot() / saveSnapshot()
│   ├── haptics.ts             # lightTap() / successPop() / selectionTick()
│   ├── share.ts               # exportPng() / shareFile() / copyImage() / downloadText()
│   ├── appIcon.ts             # setAppIcon(iconId) (Web favicon/manifest -> Expo alternate icon)
│   └── web/                   # MVP implementations (IndexedDB/localStorage, html-to-image, Web Share)
│
├── state/                     # Platform-agnostic store (Zustand calling src/core + injected adapters)
│   └── useFlowStore.ts        # Holds activeWorkspace, privacyMode, selectionIds — reusable verbatim in Expo
│
└── ui/                        # React Web MVP presentation layer ONLY
    ├── shell/                 # BottomDock (4 tabs + '+'), SlimRail (desktop), WorkspaceSwitcher, PrivacyShield
    ├── components/            # EnamelMascotMedallion, WaterCapsule, WalletCard, SummaryCardCanvas, BottomSheet
    └── routes/                # Screen components mapped 1:1 to all routes
```

### 4.2 Portability Guardrails (Enforced from Day 1)
1. **Strict Workspace Isolation in `src/core/`:** Every `Wallet`, `CustomCategory`, `FlowEntry`, `FlowGuard`, and `SavingsPot` carries a required `workspace: 'personal' | 'business'` field. Every selector in `src/core/ledger/`, `insights/`, `guards/`, and `summary/` accepts `workspace` explicitly — making accidental cross-ledger mixing structurally impossible across both Web and Expo.
2. **Integer Minor-Unit Money:** All ledger & summary arithmetic runs in integer minor units (e.g., cents `330000` + currency `'USD'`), eliminating float drift across V8, JavaScriptCore, and Hermes.
3. **UI-Agnostic Mascot & Summary Engines:** `mascotEngine.ts` and `summaryBuilder.ts` output pure serializable view-models (`{ suitId, iconAssetKey, moodId, line, ringTone }` and `{ totalMinor, dateSpan, whereBreakdown, whatWhenItems, scopeTag }`). Web renders CSS/HTML cards; Expo renders native `<View>` + Reanimated with identical output.
4. **Zero Browser Globals in `src/core/` & `src/state/`:** Never touch `window`, `document`, `localStorage`, or DOM APIs inside `src/core/` or `src/state/`. Inject platform adapters at bootstrap only.

### 4.3 1-to-1 Route Parity (`React Web MVP` ↔ `Expo Router`)
| Web URL Path (React Router / TanStack) | Expo Router File Path (`app/`) | Porting Notes |
| --- | --- | --- |
| `/` | `app/(tabs)/index.tsx` | Identical `useFlowStore` selectors & `src/core` |
| `/activity` | `app/(tabs)/activity.tsx` | Swap list to `FlashList` + `expo-haptics` on long-press Select Mode |
| `/wallets` | `app/(tabs)/wallets.tsx` | Same wallet card view-models & matte tokens |
| `/insights` | `app/(tabs)/insights.tsx` | Render horizontal bars via `react-native-svg` |
| `/add` | `app/add.tsx` *(presentation: `modal`)* | Native modal sheet + haptic keypad |
| `/activity/:id` | `app/activity/[id].tsx` | Same receipt view-model + scalloped SVG footer |
| `/budgets` | `app/budgets.tsx` | Reanimated `scaleX` water capsules |
| `/goals` | `app/goals.tsx` | Milestone celebration via Reanimated + `expo-haptics` |
| `/summary` | `app/summary.tsx` | Same `summaryBuilder.ts` + `react-native-view-shot` PNG export |
| `/share` | `app/share.tsx` | `react-native-view-shot` + `expo-sharing` native share sheet |
| `/mascot` | `app/mascot.tsx` | `appIcon` adapter hooks into native alternate app icons |
| `/welcome` | `app/welcome.tsx` | Root `_layout.tsx` guard redirect when `!onboarded` |
| `/settings` | `app/settings.tsx` | `expo-file-system` + `expo-sharing` for CSV/JSON backup |

> **Capacitor Fast-Path:** Because the React Web MVP already ships `100dvh`, `viewport-fit=cover`, `env(safe-area-inset-*)`, capability-gated hovers, and isolated `src/adapters/`, wrapping the web bundle in **Capacitor** for an early iOS/Android build requires only implementing the 4 tiny adapter files (`@capacitor/preferences`, `@capacitor/haptics`, `@capacitor/share`, native status bar).
