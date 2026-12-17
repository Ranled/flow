# FLOW — Visual Design System, Aesthetic Direction & Interactive Mascot Spec

> **Brand Essence:** *"Go with the FLOW"* — a calm, tailored, warm-stationery personal money & digital-wallet companion anchored by **Flow**, a smiling koi goldfish in crisp menswear (led by **Flow Coach Blazer** holding the mini navy wallet as our default mascot & app icon).
> **Aesthetic Direction:** **Tailored Stationery & Calm Water** — warm pearl-cream paper, tailored slate-navy ink, warm camel-leather & koi apricot accents, translucent aqua-bubble highlights, razor-sharp tabular money figures, and generous breathing room.
> **Anti-Slop Guarantee:** No purple-to-blue gradients, no neon crypto greens or panic reds, no sterile `#FFFFFF`/`#000000` voids, no cramped cards-inside-cards, no tracked ALL-CAPS eyebrow labels, no emoji as UI icons, no KPI donut walls.

---

## 1. Color & Surface System (Rooted in `FLOW MASCOT.png` & `public/mascots/`)

Every palette role is extracted directly from `FLOW MASCOT.png` (1500×1500 origin art) and harmonized with the four shipped mascot artworks in `public/mascots/` (led by `flow-coach-blazer.jpg`):

| Visual Source in FLOW Mascot Art | Raw Sampled Tone | Role in FLOW UI |
| --- | --- | --- |
| Warm buttercream-pearl koi belly & face | `#FFF0C0` / `#FFE0B0` | Warm Pearl-Cream canvas (`--color-paper`) & tinted wells |
| Tailored slate-navy tie, mini leather wallet & espresso eyes | `#304060` / `#405070` / `#302010` | Primary & secondary slate-navy ink, primary trust CTAs, Dark Mode midnight canvas |
| Warm camel-brown Coach Blazer & linen stitching | `#B9946E` / `#C8A882` | Warm linen hairlines (`--color-rule`), cozy stationery depth, Cash wallet warmth |
| Koi apricot dorsal fin, fanned tail & peach cheek blush | `#FFA050` / `#FFB060` / `#F6B29E` | Warm Koi Apricot primary accent signal & blush highlight washes |
| Translucent floating water bubbles & droplet sheen | `#F0FFFF` / `#B0C0C0` / `#C6E2E4` | Translucent aqua-bubble highlights, water-level budget gauges, transfers |

### Color Posture & Footprint Rules
- **Posture:** **Restrained Editorial + Calm Semantic Signals.**
- **Accent discipline:** Warm Koi Apricot (`--color-accent`) stays under **5% of any viewport** — reserved for active focus, mascot aura rings, featured chart series, and celebratory cues. Primary financial actions (`Save Flow`, `Confirm Transfer`) wear **Tailored Navy** (`--color-action-primary`) so the app reads as calm, trustworthy, and tailored rather than promotional.
- **No pure absolutes:** Never use `#FFFFFF` or `#000000` for surfaces or inks. Every neutral is gently tinted toward warm cream (`H ~82°`) in light mode or tailored slate-navy (`H ~261°`) in dark mode.
- **Never color alone:** Every semantic financial color is paired with an explicit typographic sign (`+`, `−`, `⇄`), directional icon, and label so color-blind users and grayscale screenshots never lose meaning.
- **No gradients past subtle optical sheen:** Forbidden: purple-blue, purple-pink, cyan-on-dark, multi-stop hero washes, or neon drop-shadow glows. Permitted: one subtle aqua water-sheen inside Flow Guard capsules and sparkline fade-fills.

### Complete Light & Dark Mode Token Reference (`tokens.css`)

Dark mode is **Tailored Midnight Navy** — re-derived by luminance & chroma recipe (not inverted). Hues stay locked across modes; surface elevation steps **lighter** (`+3.5%–4.5% L`) in dark mode; drop shadows turn **off** in dark mode and become crisp `1px` inset hairline rings; body font weight nudges down optically (`400 → 350`) because light-on-dark type reads heavier.

```css
/* ==========================================================================
   FLOW Design System — Semantic Color, Type, Space & Motion Tokens
   Modes: light (default) + dark (Tailored Midnight Navy)
   ========================================================================== */

:root {
  color-scheme: light dark;

  /* --- Surfaces (Warm Pearl-Cream Ladder) --- */
  --color-paper: oklch(97.4% 0.011 84.6);          /* #FAF6EE — Primary app canvas */
  --color-paper-elevated: oklch(99.4% 0.007 88.6); /* #FFFDF8 — Tactile cards, sheets, receipt paper */
  --color-paper-well: oklch(94.3% 0.017 79.4);     /* #F2EBE0 — Tinted recessed wells, pills, track fills */
  --color-paper-deep: oklch(90.1% 0.020 77.3);     /* #E6DDD0 — Pressed well / active filter chip */

  /* --- Ink (Tailored Slate-Navy Hierarchy) --- */
  --color-ink: oklch(24.7% 0.038 260.0);           /* #162133 — Primary headings, hero balances, body */
  --color-ink-2: oklch(40.6% 0.045 259.7);         /* #3B4A62 — Secondary copy, supporting descriptions */
  --color-ink-muted: oklch(50.7% 0.041 260.3);     /* #58667D — Timestamps, cents, currency symbols, captions */

  /* --- Hairlines & Borders --- */
  --color-rule: oklch(87.3% 0.023 80.7);           /* #DDD4C5 — 1px linen dividers & quiet card edges */
  --color-rule-strong: oklch(80.6% 0.022 76.5);    /* #C8BEB0 — Form input borders & active dividers */

  /* --- Primary Tailored Action (Trustworthy CTA) --- */
  --color-action-primary: oklch(28.4% 0.049 259.5);       /* #1B2A42 — Primary buttons, central Quick-Log */
  --color-action-primary-hover: oklch(34.3% 0.058 259.2); /* #263957 */
  --color-action-primary-ink: oklch(97.4% 0.011 84.6);    /* #FAF6EE */

  /* --- Brand Accent (Warm Koi Apricot / Coral) --- */
  --color-accent: oklch(54.6% 0.156 40.7);         /* #B84817 — AA-verified interactive accent & focus */
  --color-accent-hover: oklch(50.3% 0.145 40.5);   /* #A53F13 */
  --color-accent-bright: oklch(69.4% 0.155 47.0);  /* #E87A3E — Koi fin graphic highlight (large fills/icons only) */
  --color-accent-soft: oklch(96.3% 0.019 57.2);    /* #FDF0E7 — Soft cheek-blush badge / highlight wash */
  --color-accent-ink: oklch(99.4% 0.007 88.6);     /* #FFFDF8 — Ink on --color-accent */
  --color-focus: oklch(54.6% 0.156 40.7);          /* #B84817 — Instant :focus-visible ring */

  /* --- Translucent Aqua-Bubble Highlights (Water & Transfers) --- */
  --color-aqua: oklch(48.8% 0.077 213.3);          /* #1B6B7A — Transfers, water-level text, calm links */
  --color-aqua-soft: oklch(94.9% 0.018 205.3);     /* #E1F2F4 — Aqua-bubble pill & gauge wash */
  --color-aqua-bubble: oklch(89.5% 0.035 210.2);   /* #C3E3E9 — Water-level fill & bubble rim */
  --color-aqua-glass: oklch(96.5% 0.022 205.3 / 0.72); /* Translucent bubble sheen overlay */

  /* --- Financial Semantics (Zero-Shame Palette) --- */
  --color-income: oklch(46.8% 0.092 163.9);        /* #156A4C — Calm Sea-Mint income */
  --color-income-soft: oklch(94.9% 0.022 167.5);   /* #E1F3EB — Soft Sea-Mint wash */
  --color-spend: oklch(52.9% 0.159 32.3);          /* #B53D28 — Soft Terracotta-Coral spend */
  --color-spend-soft: oklch(94.9% 0.019 33.4);     /* #FBEAE6 — Soft Coral wash */
  --color-caution: oklch(50.1% 0.110 62.4);        /* #8F530C — Warm Koi Amber nudge (75–95% budget) */
  --color-caution-soft: oklch(95.8% 0.029 82.6);   /* #FBF0DC — Soft Amber wash */

  /* --- Elevation & Chrome Glass --- */
  --shadow-card: 0 1px 2px oklch(24.7% 0.038 260 / 0.04),
                 0 6px 20px oklch(24.7% 0.038 260 / 0.05);
  --shadow-sheet: 0 -4px 28px oklch(24.7% 0.038 260 / 0.10);
  --shadow-nav: 0 4px 24px oklch(24.7% 0.038 260 / 0.08);
  --surface-chrome-glass: oklch(99.4% 0.007 88.6 / 0.84);

  /* --- Typography --- */
  --font-display: "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif;
  --font-body: "Hanken Grotesk", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, monospace; /* Single-role outlier: receipt stamps & last-4 only */
  --weight-body: 400;
  --weight-medium: 500;
  --weight-bold: 700;

  /* --- Spacing Scale (Strict — never invent raw values off scale) --- */
  --space-3xs: 2px;
  --space-2xs: 4px;
  --space-xs: 8px;
  --space-sm: 12px;
  --space-md: 16px;
  --space-lg: 24px;
  --space-xl: 40px;
  --space-2xl: 64px;
  --space-3xl: 96px;

  /* --- Concentric Radii (inner = outer - padding) --- */
  --radius-card: 24px;
  --radius-sheet: 28px;
  --radius-well: 14px;   /* Inside 24px card with 12–16px padding */
  --radius-control: 12px;
  --radius-pill: 9999px;

  /* --- Z-Index Scale --- */
  --z-base: 1;
  --z-raised: 10;
  --z-dropdown: 100;
  --z-sticky: 200;
  --z-nav: 300;
  --z-sheet: 400;
  --z-toast: 500;
  --z-tooltip: 600;

  /* --- Tactile Motion Tokens --- */
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --dur-press: 120ms;
  --dur-micro: 160ms;
  --dur-short: 220ms;
  --dur-sheet: 280ms;
}

/* --- Dark Mode: Tailored Midnight Navy (Explicit Toggle) --- */
[data-mode="dark"] {
  --color-paper: oklch(19.1% 0.029 262.3);          /* #0D1421 — Midnight Navy canvas */
  --color-paper-elevated: oklch(23.5% 0.038 261.7); /* #141E30 — +4.4% L card surface */
  --color-paper-well: oklch(27.6% 0.045 260.5);     /* #1B283E — +4.1% L well / pill */
  --color-paper-deep: oklch(32.4% 0.051 259.8);     /* #24344E — Pressed / active surface */

  --color-ink: oklch(95.5% 0.014 88.7);             /* #F4F0E6 — Warm Pearl Ivory ink */
  --color-ink-2: oklch(82.4% 0.028 262.3);          /* #BCC6D8 — Chambray Slate secondary */
  --color-ink-muted: oklch(68.4% 0.040 262.1);      /* #8C9AB3 — Muted Slate captions */

  --color-rule: oklch(34.0% 0.050 261.0);           /* #293852 — Crisp dark navy hairline */
  --color-rule-strong: oklch(41.9% 0.060 261.1);    /* #3A4D6E — Input borders */

  --color-action-primary: oklch(92.6% 0.023 87.2);       /* #EDE6D6 — Warm Pearl CTA */
  --color-action-primary-hover: oklch(96.5% 0.013 86.8); /* #F7F3EA */
  --color-action-primary-ink: oklch(19.1% 0.029 262.3);  /* #0D1421 */

  --color-accent: oklch(72.1% 0.144 44.2);          /* #EE8454 — Lifted Koi Apricot (lower chroma) */
  --color-accent-hover: oklch(76.7% 0.123 45.2);    /* #F4996F */
  --color-accent-bright: oklch(75.4% 0.131 47.6);   /* #F29463 */
  --color-accent-soft: oklch(26.3% 0.024 44.3);     /* #2F211B — Deep Apricot wash */
  --color-accent-ink: oklch(20.9% 0.030 263.6);     /* #111826 */
  --color-focus: oklch(72.1% 0.144 44.2);           /* #EE8454 */

  --color-aqua: oklch(74.5% 0.094 213.3);           /* #5DBCD0 — Luminous Bubble Aqua */
  --color-aqua-soft: oklch(27.4% 0.034 224.7);      /* #132B34 */
  --color-aqua-bubble: oklch(35.2% 0.046 227.2);    /* #1E404E */
  --color-aqua-glass: oklch(35.2% 0.046 227.2 / 0.55);

  --color-income: oklch(74.1% 0.125 166.1);         /* #4CC499 — Lifted Sea-Mint */
  --color-income-soft: oklch(27.0% 0.035 173.9);    /* #122C25 */
  --color-spend: oklch(71.1% 0.145 32.2);           /* #EE7C66 — Lifted Terracotta-Coral */
  --color-spend-soft: oklch(25.6% 0.032 25.8);      /* #311D1B */
  --color-caution: oklch(77.3% 0.130 74.3);         /* #E6A84C — Lifted Koi Amber */
  --color-caution-soft: oklch(27.2% 0.030 77.1);    /* #2F2516 */

  /* Dark discipline: shadows off — use lightness steps + 1px hairline rings */
  --shadow-card: inset 0 0 0 1px var(--color-rule);
  --shadow-sheet: inset 0 1px 0 0 var(--color-rule-strong);
  --shadow-nav: inset 0 0 0 1px var(--color-rule);
  --surface-chrome-glass: oklch(23.5% 0.038 261.7 / 0.86);
  --weight-body: 350; /* Optical lightening on dark ground */
}

/* Auto-OS preference when user has not explicitly picked a mode */
@media (prefers-color-scheme: dark) {
  :root:not([data-mode]) {
    --color-paper: oklch(19.1% 0.029 262.3);
    --color-paper-elevated: oklch(23.5% 0.038 261.7);
    --color-paper-well: oklch(27.6% 0.045 260.5);
    --color-paper-deep: oklch(32.4% 0.051 259.8);
    --color-ink: oklch(95.5% 0.014 88.7);
    --color-ink-2: oklch(82.4% 0.028 262.3);
    --color-ink-muted: oklch(68.4% 0.040 262.1);
    --color-rule: oklch(34.0% 0.050 261.0);
    --color-rule-strong: oklch(41.9% 0.060 261.1);
    --color-action-primary: oklch(92.6% 0.023 87.2);
    --color-action-primary-hover: oklch(96.5% 0.013 86.8);
    --color-action-primary-ink: oklch(19.1% 0.029 262.3);
    --color-accent: oklch(72.1% 0.144 44.2);
    --color-accent-hover: oklch(76.7% 0.123 45.2);
    --color-accent-bright: oklch(75.4% 0.131 47.6);
    --color-accent-soft: oklch(26.3% 0.024 44.3);
    --color-accent-ink: oklch(20.9% 0.030 263.6);
    --color-focus: oklch(72.1% 0.144 44.2);
    --color-aqua: oklch(74.5% 0.094 213.3);
    --color-aqua-soft: oklch(27.4% 0.034 224.7);
    --color-aqua-bubble: oklch(35.2% 0.046 227.2);
    --color-aqua-glass: oklch(35.2% 0.046 227.2 / 0.55);
    --color-income: oklch(74.1% 0.125 166.1);
    --color-income-soft: oklch(27.0% 0.035 173.9);
    --color-spend: oklch(71.1% 0.145 32.2);
    --color-spend-soft: oklch(25.6% 0.032 25.8);
    --color-caution: oklch(77.3% 0.130 74.3);
    --color-caution-soft: oklch(27.2% 0.030 77.1);
    --shadow-card: inset 0 0 0 1px var(--color-rule);
    --shadow-sheet: inset 0 1px 0 0 var(--color-rule-strong);
    --shadow-nav: inset 0 0 0 1px var(--color-rule);
    --surface-chrome-glass: oklch(23.5% 0.038 261.7 / 0.86);
    --weight-body: 350;
  }
}
```

### Verified WCAG 2.1 Contrast Matrix (100% AA+ / AAA Body)

| Foreground / Background Pairing | Light Mode Ratio | Dark Mode Ratio | Target & Status |
| --- | --- | --- | --- |
| `--color-ink` on `--color-paper` | **14.99:1** | **16.20:1** | AAA (7:1+) — Pass |
| `--color-ink` on `--color-paper-elevated` | **15.90:1** | **14.67:1** | AAA (7:1+) — Pass |
| `--color-ink-2` on `--color-paper` | **8.32:1** | **10.72:1** | AAA (7:1+) — Pass |
| `--color-ink-muted` on `--color-paper` | **5.39:1** | **6.49:1** | AA (4.5:1+) — Pass |
| `--color-ink-muted` on `--color-paper-well` | **4.91:1** | **5.20:1** | AA (4.5:1+) — Pass |
| `--color-action-primary-ink` on `--color-action-primary` | **13.38:1** | **14.83:1** | AAA (7:1+) — Pass |
| `--color-accent` on `--color-paper` | **4.90:1** | **7.08:1** | AA / AAA — Pass |
| `--color-accent-ink` on `--color-accent` | **5.19:1** | **6.82:1** | AA — Pass |
| `--color-accent` on `--color-accent-soft` | **4.73:1** | **5.95:1** | AA — Pass |
| `--color-aqua` on `--color-aqua-soft` | **5.31:1** | **6.73:1** | AA — Pass |
| `--color-income` on `--color-income-soft` | **5.70:1** | **6.84:1** | AA — Pass |
| `--color-spend` on `--color-spend-soft` | **4.92:1** | **5.83:1** | AA — Pass |
| `--color-caution` on `--color-caution-soft` | **5.45:1** | **7.21:1** | AA — Pass |

---

## 2. Typography & Money Hierarchy

### Font Family Architecture (Free, Variable, Web + Expo Identical)

We avoid generic AI defaults (`Inter`, `DM Sans`, `Plus Jakarta Sans`, `Poppins`, `Roboto`) in favor of a warm, high-craft pairing available identically via Google Fonts (`font-display: swap`) and `@expo-google-fonts`:

1. **Display & Brand Voice (`--font-display`) — `Bricolage Grotesque` (Variable `opsz 12..96`, `wght 500, 700`)**
   - **Why:** Its gentle humanist curves and optical-size contrast echo the warm hand-inked charm of `FLOW MASCOT.png` while feeling unmistakably editorial and contemporary.
   - **Used for:** The `FLOW` wordmark, route titles (`h1`), section titles (`h2`), onboarding headlines, mascot milestone cards, and Shareable Flow Card titles.
2. **Body, UI & Money Engine (`--font-body`) — `Hanken Grotesk` (Variable `wght 350..700`, using `400`, `500`, `700` in light; `350`, `500`, `700` in dark)**
   - **Why:** Razor-legible humanist grotesk with rock-solid OpenType `tnum` (tabular numerals) and `lnum` (lining numerals). Numbers like `0`, `1`, `4`, `7`, `8` stay crystal-clear at `14px` in transaction rows and look sculptural at `48px` on the Home balance hero without width jitter during live keypad typing.
   - **Used for:** All money balances, transaction amounts, keypad digits, form inputs, navigation labels, body copy, and data-viz labels.
3. **Strict Single-Role Outlier (`--font-mono`) — `IBM Plex Mono` (`400, 500`)**
   - **Used strictly for:** Authentic receipt metadata — Flow Receipt serial stamps (`FLW-2026-0412`), masked wallet identifiers (`•••• 4821`), and CSV/JSON export timestamps. **Never** used for UI labels, buttons, tags, or category headers.

### Type Scale & Rules

| Role | Family | Size | Weight | Line-Height | Tracking | Usage & Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **Hero Balance** | `--font-body` | `clamp(2.5rem, 8vw, 3.375rem)` (`40–54px`) | `700` | `1.04` | `-0.03em` | `tabular-nums lining-nums`, `min-width: 0` |
| **Quick-Add Keypad Figure** | `--font-body` | `clamp(2.75rem, 10vw, 3.75rem)` (`44–60px`) | `700` | `1.0` | `-0.03em` | Scales down cleanly for 8+ digits |
| **Screen Title (`h1`)** | `--font-display` | `clamp(1.625rem, 3.5vw, 2rem)` (`26–32px`) | `700` | `1.12` | `-0.025em` | `text-wrap: balance`, single color & weight |
| **Section Head (`h2`)** | `--font-display` | `1.25rem` (`20px`) | `700` | `1.2` | `-0.02em` | Sentence case, never paired with an eyebrow |
| **Card / Wallet Title (`h3`)** | `--font-body` | `1.0625rem` (`17px`) | `500` | `1.3` | `-0.01em` | Wallet names, goal pot names, receipt merchant |
| **Body & Ledger Row** | `--font-body` | `1rem` (`16px` floor) | `400` (`350` dark) | `1.5` | `0` | `text-wrap: pretty`, inputs always `>= 16px` (prevents iOS zoom) |
| **Row Money Figure** | `--font-body` | `1rem` (`16px`) | `500` | `1.25` | `-0.01em` | `tabular-nums`, right-aligned |
| **Label / Nav / Chip** | `--font-body` | `0.875rem` (`14px`) | `500` | `1.3` | `0` | **Sentence case, untracked** — never ALL-CAPS |
| **Caption / Timestamp** | `--font-body` | `0.8125rem` (`13px`) | `400` | `1.35` | `0` | `--color-ink-muted` |
| **Receipt Serial Stamp** | `--font-mono` | `0.75rem` (`12px`) | `500` | `1.2` | `0.02em` | Receipt serials & masked last-4 digits only |

**Hard Typographic Guardrails:**
- `font-synthesis: none;` globally — never browser-faked bold or italic.
- Never place a single italic or differently colored word inside a heading.
- Never put tracked ALL-CAPS eyebrow labels above headings (`RECENT TRANSACTIONS`, `MONTHLY OVERVIEW` are banned — write clean sentence-case `Recent flows` or `This week`).
- Never join metadata with middle-dot chains (`Food · GrabPay · Today · 2:14 PM` is banned — separate wallet chip and time cleanly across columns or clean `12px` gaps).

### Iconic Screenshot-Ready Money Formatting Rules

Balances are FLOW's visual centerpiece. Every monetary component uses `<MoneyAmount />` enforcing these exact rules:

1. **Tabular + Lining Everywhere:**
   ```css
   .money {
     font-family: var(--font-body);
     font-variant-numeric: tabular-nums lining-nums;
     font-feature-settings: "tnum" 1, "lnum" 1;
     white-space: nowrap;
   }
   ```
2. **Hero Sculptural Split (Symbol · Integer · Cents):**
   On hero cards (`/`, `/wallets`, `/goals`, `/share`), de-emphasize the currency symbol and fractional cents so the whole figure anchors the eye immediately:
   - **Currency symbol (`$`, `₱`, `€`, `£`, `¥`):** `0.56em`, weight `500`, `--color-ink-muted`, optically lifted `vertical-align: 0.28em`, `margin-right: 0.08em`.
   - **Integer part (`12,480`):** `1em`, weight `700`, `--color-ink`, tracking `-0.03em`.
   - **Decimal + cents (`.40`):** `0.56em`, weight `500`, `--color-ink-muted` (omitted completely for zero-decimal currencies like `JPY ¥`, `KRW ₩`, `IDR Rp`).
   - *Result (sample format):* `$`^`0.56em` **`4,820`**`.`40^`0.56em` — calm, architectural, magazine-clean in screenshots.
3. **Calm Signed Flow Semantics (in `/activity` & `/activity/:id`):**
   - **Income:** `+` + non-breaking space (`\u00A0`) + amount in `--color-income` (`+ $2,400.00`).
   - **Expense:** True typographic minus (`−`, `U+2212`, never hyphen `-`) + amount in `--color-ink` on calm list rows (reserving `--color-spend` for spend totals, badges, and Flow Guard overages so everyday coffee purchases don't turn the feed into a wall of angry red!).
   - **Transfer (Wallet → Wallet):** `⇄` + amount in `--color-aqua` (`⇄ $300.00`) — visually distinct so moving money between Cash and Bank never masquerades as spending.
4. **Long-Denomination Protection (`PHP`, `IDR`, `VND`, `JPY`):**
   - Hero containers apply `container-type: inline-size` and auto-step down font size at `>= 10` characters (`font-size: clamp(1.75rem, 6.5cqi, 2.5rem)`), guaranteeing `Rp 14.850.000` or `₱128,450.00` never wraps mid-number or collides with Flow.
5. **Width-Locked Privacy State:**
   - When Privacy Mode is toggled, amounts keep their exact bounding box (`min-width` preserved) so switching between visible and blurred causes **zero layout jump**.

---

## 3. Anti-Clutter Layout & Component Philosophy

### Breathing Room & Container Architecture
- **Global overflow discipline:** `html, body { overflow-x: clip; }` (never `hidden`, never `100vw`, preserving `position: sticky` headers and scroll containers).
- **Mobile-first single column (`< 960px`):** Centered canvas with generous horizontal screen gutter (`20px` / `--space-md` + `4px` optical air), `24px` (`--space-lg`) vertical rhythm between primary bands, and `96px` bottom clearance above the floating navigation bar.
- **Desktop responsive layout (`>= 960px`, capped at `1080px` max container):**
  - Left slim navigation rail (`220px` fixed on `--color-paper`, subtle `1px` right hairline `--color-rule`, `FLOW` wordmark + Flow companion status badge at top, 4 primary destinations + prominent `Log flow` button + bottom `Mascot`, `Share`, `Settings` links).
  - Main content column (`minmax(0, 1fr)`, max `780px` measure) so on 1440px–1920px screens, warm pearl-cream margins grow while cards never stretch into awkward widescreen strips.
- **One focal idea per viewport:** Every screen opens with **one primary hero figure or task** and **one Flow mascot presence** — never 6 equal-weight KPI widgets competing for attention.

### The Surface Ladder (Zero Cards-Inside-Cards)

Climb only one rung per visual seam; **never** nest a bordered card inside another card, and **never** combine a heavy border and a drop shadow on the same element:

| Rung | Surface Token | Edge / Shadow | When to Use |
| --- | --- | --- | --- |
| **1. Whitespace** | `--color-paper` | None | Default page breathing room, hero greeting + balance |
| **2. Hairline** | `--color-paper` | `1px solid var(--color-rule)` | Separating chronological activity rows, receipt line items, settings rows |
| **3. Tinted Well** | `--color-paper-well` | **Zero border, zero shadow** | Filter strips, mascot speech strip, safe-to-spend pill, category breakdown tracks |
| **4. Tactile Card** | `--color-paper-elevated` | Light: `var(--shadow-card)` (no heavy border) · Dark: `inset 0 0 0 1px var(--color-rule)` | Independently interactive or collectible objects: Wallet Cards (`/wallets`), Flow Guard capsules (`/budgets`), Goal Pots (`/goals`), Flow Receipt (`/activity/:id`), Shareable Flow Card (`/share`) |

- **Concentric Radii Rule:** Every nested element calculates `inner-radius = outer-radius - padding` (minimum `6px`). Example: a `24px` tactile card with `12px` inner padding wraps a `12px` tinted well or button.
- **Iconography Rule:** Use **one** clean rounded-stroke SVG icon set (`Lucide` or `Phosphor Regular`, `1.75px` stroke, `20px` default, `flex-shrink: 0`) for categories, wallets, and navigation. **Never** use OS emojis as UI icons (emojis render inconsistently across iOS/Android/Windows and ruin screenshot polish).

### Bottom Navigation & Sheet Ergonomics

Aligned directly with FLOW's 4-tab + central Quick-Log navigation model (`Home`, `Activity`, `[+]`, `Wallets`, `Insights`):

- **Floating Pill Dock (Mobile `< 960px`):**
  - Fixed at bottom with `bottom: calc(12px + env(safe-area-inset-bottom))`, `16px` horizontal inset, `64px` height, `--radius-pill`, `background: var(--surface-chrome-glass)`, `backdrop-filter: blur(14px)`, `box-shadow: var(--shadow-nav)`.
  - **4 primary tabs** (`Home`, `Activity`, `Wallets`, `Insights`): `48px × 48px` minimum tap targets, icon + short sentence-case label (`11px`, weight `500`), active tab shifts to `--color-ink` with a subtle tinted pill (`--color-paper-well`), never neon glow.
  - **Central Quick-Log Action (`+` → `/add`):** Elevated `52px × 52px` tactile circle in `--color-action-primary` (`#1B2A42` light / `#EDE6D6` dark) with crisp `+` icon (`--color-action-primary-ink`), subtle Koi Apricot focus ring, `scale(0.94)` on `:active`. Tapping launches the **Quick 3-Second Flow Sheet** from bottom.
- **Tactile Bottom Sheets (`/add`, Filters, Receipt Edit, Mascot Quick Peek):**
  - Uses `--radius-sheet` (`28px` top corners), `36px × 4px` centered drag handle in `--color-rule-strong`, dark translucent scrim (`oklch(15% 0.02 260 / 0.36)`).
  - Enters via `transform: translateY(100%) → translateY(0)` over `280ms var(--ease-drawer)`; exits faster (`200ms var(--ease-out)`).
  - **Momentum-based swipe-to-dismiss:** Dismiss if dragged past `35%` height **OR** downward swipe velocity `> 0.11 px/ms`. Upward over-drag applies rubber-band friction (`distance ^ 0.72`) rather than a hard wall; captures pointer events (`setPointerCapture`) and ignores multi-touch mid-drag.
  - **Thumb-zone ergonomics on `/add`:** Amount display + compact Flow reaction sit in the upper visual zone; the custom numeric keypad, Expense/Income/Transfer segmented pill, Wallet chip, Category chip, and `Save Flow` CTA all sit comfortably inside the lower 55% thumb arc.

### Crisp Tactile Motion Rules (`transform` & `opacity` Only)

Grounded in `emil-design-eng` and Hallmark craft standards:

| Interaction | Frequency | Motion Spec | Rules |
| --- | --- | --- | --- |
| **Keyboard shortcuts** (`N` log, `/` search, `P` privacy, `Esc` close) | 100+/day | **0ms — instant** | Never animate keyboard-initiated state toggles |
| **Buttons, Wallet Cards, Nav Tabs (`:active`)** | High | `transform: scale(0.97)` · `120ms var(--ease-out)` | Tactile press feedback; hover effects gated by `@media (hover: hover) and (pointer: fine)` |
| **Segmented Tabs** (Expense / Income / Transfer) | High | Sliding indicator pill (`transform: translateX(...)`) · `200ms var(--ease-in-out)` | Interruptible CSS transition, never keyframes |
| **Popovers, Speech Bubbles, Context Menus** | Occasional | `opacity: 0; transform: scale(0.95)` → `1 / scale(1)` · `160ms var(--ease-out)` | **Never `scale(0)`**. Origin-aware `transform-origin` anchored to trigger / Flow |
| **Bottom Sheets & Modals** | Occasional | `translateY(100%) → 0` · `280ms var(--ease-drawer)` (exit `200ms`) | Modals stay `transform-origin: center` |
| **Privacy Blur Crossfade** | Occasional | `filter: blur(10px)` + `opacity: 0.78` · `180ms var(--ease-out)` | Keeps blur `<= 12px` for Safari 60fps smoothness |
| **List Stagger (Initial Screen Load Only)** | Occasional | `translateY(8px) + opacity` · `35ms` stagger, max `240ms` total | Never blocks pointer interaction; never replays on filter ticks |
| **Mascot Tap Squish & Bubble Rise** | Delight | `scale(0.95) → scale(1.03) → 1` (`240ms`) + SVG bubble `translateY(-28px)` | Strictly GPU `transform` + `opacity`; interruptible on rapid taps |
| **Focus Rings (`:focus-visible`)** | Accessibility | **0ms — instant** | `outline: 2px solid var(--color-focus); outline-offset: 2px;` |

**Mandatory Accessibility & Hardware Rules:**
- **Never** `transition: all`, and **never** animate `width`, `height`, `top`, `left`, `margin`, or `padding`.
- When using Motion / Framer Motion under load, animate explicit `transform: "translateY(...)"` strings or CSS transitions (off main thread). Never mutate inherited CSS variables on a parent container during a drag frame — mutate `element.style.transform` directly.
- **`@media (prefers-reduced-motion: reduce)`:** Disable Flow's idle bobbing, rising bubbles, stagger translations, and sheet slide distance; retain gentle `150ms` opacity fades and color state feedback so comprehension stays intact without motion sickness.

### Privacy Blur Toggle (Built for Public Screenshots)

Users love showing off their clean tracker UI, savings streaks, and mascot outfits — without leaking their real bank balances.

- **Global Trigger:** A dedicated quiet pill button in the top bar (Eye / Wave icon, label `Hide amounts` on desktop / icon-only with `aria-pressed` on mobile, keyboard shortcut `P` at `0ms`).
- **Visual Style — "Frosted Water Glass":**
  - Default mode (**Water Blur**): Applies `filter: blur(9px); user-select: none;` over numeric amounts inside a crisp width-locked span, leaving wallet names, Flow mascot, water-level percentage bars, and category icons razor-sharp! Looks genuinely tasteful in Instagram Stories & X screenshots rather than ugly black censorship bars.
  - Optional mode (**Pearl Dots**, toggleable in `/settings` & `/share`): Replaces digits with clean tabular dots (`$ ••••`) while preserving currency symbol and alignment.
- **Screen-Reader Safety:** Blurred spans apply `aria-label="Amount hidden"` when active so VoiceOver/TalkBack never reads private figures aloud while presenting.
- **Zero-Shame Safe-Share Default:** On `/share`, Privacy Mode defaults to **Ratio-First** (shows `% saved`, `streak days`, `category share %`, and Flow's outfit) with an explicit opt-in toggle to reveal exact currency totals.

### Calm Data Visualization Rules (`/insights`, `/budgets`, `/goals`)

- **Water-Level Flow Guards (`/budgets`):** Replace stressful red progress bars and radial speedometers with tactile **Water-Level Capsules** — a `14px`-tall rounded well (`--color-paper-well`) filled horizontally via `transform: scaleX(ratio)` (`transform-origin: left`) with calm translucent aqua (`--color-aqua-bubble` + crisp `--color-aqua` leading meniscus line) from `0–74%`, transitioning smoothly to warm Koi Amber (`--color-caution`) at `75–94%`, and soft Terracotta-Coral (`--color-spend`) at `95%+`.
- **Category Breakdown (`/insights`):** Clean horizontal bars (`12px`–`18px` thick, `2px` end radius, zero-based axis, 1px `--color-rule` baselines). Top highlighted category takes `--color-accent` (or `--color-aqua`); supporting categories step calmly in tinted slate neutrals — **text labels stay `--color-ink`** with a `10px` color swatch beside them. **No pie charts, no donut walls, no 3D gradients.**
- **Collectible Wallet Cards (`/wallets`):** Physical card ratio (`1.586:1` on horizontal carousel or compact tactile stack on desktop) in 4 muted stationery finishes mapped to wallet type:
  - *Cash:* Warm Linen Pearl (`--color-paper-elevated` with subtle linen border)
  - *Bank:* Tailored Slate-Navy (`#1E2E47` with ivory ink)
  - *E-Wallet:* Calm Bubble Aqua (`#1D5C6B` with ivory ink)
  - *Credit:* Brushed Warm Charcoal (`#2B323D` with warm sand ink)

### Personal Mode vs. Business Mode Visual Distinction (Zero-Clutter Isolation)

FLOW isolates `personal` and `business` ledgers completely (`workspace: 'personal' | 'business'` on every wallet, category, transaction, budget, and goal). Visually, switching workspaces **never** jarring-flips the entire palette — it stays warm, calm, and legible while delivering **four unmistakable, zero-clutter scope cues** so users never mix personal and business entries by mistake:

1. **Top-Chrome Sliding Workspace Switcher (`Personal` | `Business`):**
   - A compact `32px`-tall segmented pill (`--radius-pill`, `--color-paper-well` track, `200ms var(--ease-in-out)` sliding thumb) seated cleanly in the top header beside the Privacy Blur toggle (and at the top of the desktop left rail).
   - **Personal Mode (Default):** Sliding thumb renders in `--color-paper-elevated` with `--color-ink` text; warm pearl-cream chrome stays open and relaxed.
   - **Business Mode:** Sliding thumb shifts to **Tailored Slate-Navy** (`--color-action-primary` `#1B2A42` light / `#24344E` dark) with crisp warm-ivory ink (`#FAF6EE`) and a subtle **`2px` tailored slate-navy top header hairline** (`--color-business-rail: oklch(28.4% 0.049 259.5)` light / `oklch(72.1% 0.144 44.2)` warm brass-apricot hairline in dark mode) framing the top edge of the viewport.
2. **Quick-Log (`/add`) Scope Lock Badge:**
   - The `/add` sheet header always shows a quiet one-tap scope pill (`Personal` in pearl well vs. `Business` in tailored slate-navy with a crisp 14px briefcase line icon) right next to the sheet title so users immediately confirm which ledger receives the entry before tapping `Save Flow`.
3. **Contextual Mascot Cue (Auto-Tailored Mode):**
   - **Personal Mode** defaults to **Flow Coach Blazer** (`public/mascots/flow-coach-blazer.jpg`, warm camel blazer holding the mini navy wallet).
   - **Business Mode** preserves any user-pinned outfit, or in Auto-Tailored Mode shifts Flow smoothly into the **Classic Slate-Navy CEO Suit** (`flow-ceo-suit.jpg`) on Home/Wallets and **Charcoal Pinstripe Analyst Suit** (`flow-analyst-suit.jpg`) on Business Insights & Summaries — giving an instant, charming visual signal without loud warning banners.
4. **Ledger & Export Stamp:**
   - Business receipts and Custom Summary Cards carry a crisp `BUSINESS LEDGER` mono tag (`IBM Plex Mono 500`, `11px`) beside the serial code (`FLW-BIZ-2026-0414`) so screenshots shared with clients, partners, or accountants look executive-ready immediately.

### Custom Categories & Activity Select Mode Ergonomics (`/activity`)

- **Custom User-Defined Categories (Restrained 8-Swatch Stationery Palette):**
  - Users can create unlimited custom categories per workspace (e.g., *Construction*, *Food*, *Transportation*, *Gas*, *Client Meals*, *Materials*). To ensure user-created categories never degenerate into a clashing neon rainbow, the category picker offers **8 calm, editorial swatches** paired with clean rounded-stroke SVG icons (never OS emojis):
    - *Koi Terracotta* (`#C25326` / `#EC8A60` dark) · *Bubble Aqua* (`#1F7080` / `#5EBCD0`) · *Tailored Slate* (`#3E5375` / `#8DA5CA`) · *Camel Ochre* (`#9E7038` / `#D7A96D`) · *Botanical Sage* (`#2A7258` / `#5EC29D`) · *Warm Brick* (`#A64642` / `#DF837E`) · *Indigo Ink* (`#47507A` / `#97A0CE`) · *Warm Stone* (`#6E665C` / `#AEA599`).
- **Clean Multi-Select Mode on `/activity`:**
  - **Zero checkboxes in default view** — rows stay serene and single-tap opens `/activity/:id`.
  - Tapping the quiet `Select` button in the `/activity` header (or long-pressing any log row) enters **Select Mode**: crisp `20px` circular check medallions glide into the leading column (`transform: translateX(-8px) → 0; opacity: 0 → 1`, `160ms var(--ease-out)`, zero row-height jump); selected rows pick up a gentle `--color-paper-well` tint.
  - **Floating Selection Action Pill:** Slides smoothly into view above the bottom dock (`translateY(16px) → 0`, `220ms var(--ease-drawer)`) in `--color-action-primary` (`#1B2A42` light / `#EDE6D6` dark), displaying:
    - Count & live running `tabular-nums` subtotal (e.g., `4 selected` · `3,300.00` separated by clean `12px` spacing)
    - Quiet `Cancel` / `Recategorize` secondary icon controls
    - Primary **`Create summary`** CTA pill (`--color-accent` or crisp ivory button with `:active { transform: scale(0.97); }`) launching the **Custom Selection Summary Card** below.

---

## 4. Interactive Mascot Identity & Suit Matrix ("Flow")

### Character Canon (Anchored to `FLOW MASCOT.png` & Shipped `public/mascots/`)

**Flow** is not a decorative sticker glued into empty states — Flow is the living emotional barometer of the user's money. **Flow Coach Blazer** (`public/mascots/flow-coach-blazer.jpg`, wearing the warm camel-brown tailored blazer & holding the stitched mini navy leather wallet) is FLOW's **default primary mascot and official app icon**, immediately communicating *"your friendly wallet companion"* at a glance. All three sibling suits (`flow-ceo-suit.jpg`, `flow-celebration-tux.jpg`, `flow-analyst-suit.jpg`) ship built-in as **user-selectable app icons, everyday outfit choices, and contextual mood swaps**.

- **Visual DNA (Consistent Across All 4 Shipped Artworks):**
  - **Silhouette:** Round, chubby koi goldfish body; large expressive dark espresso-brown eyes (`#2B1E14`) with pale-aqua sclera sheen (`#EBF9FA`) and twin catchlights; gentle `w`-shaped upturned smile; soft peach cheek blush (`#F6B29E`); warm buttercream-pearl face grading softly into tangerine-apricot scales, spiked dorsal fin, and fanned koi tail (`#FFA050` → `#FFE0B0`).
  - **Linework:** Expressive hand-inked warm-charcoal outlines matching `FLOW MASCOT.png` — never flat corporate vector art, never glossy 3D plastic render.
  - **Signature Storytelling Props:** The mini stitched navy leather wallet (`flow-coach-blazer.jpg`), friendly waving fin & aqua bubbles (`flow-ceo-suit.jpg`), raised cheering fins, gold lapel pin & floating gold coins (`flow-celebration-tux.jpg`), and round gold-rim spectacles + brass magnifying glass (`flow-analyst-suit.jpg`).
- **Asset Framing & Light/Dark Integration Rules (Solving `.jpg` White Backgrounds Cleanly):**
  - The 4 master artworks in `public/mascots/*.jpg` are high-resolution square JPEGs on a pure white (`#FFFFFF`) background. **Never** place raw unframed `.jpg` rectangles directly on Warm Pearl-Cream (`#FAF6EE`) or Midnight Navy (`#0D1421`), which creates a harsh white box!
  - **Immediate Zero-Box Pattern — The "Enamel Medallion Frame" (Light & Dark Safe):** Display Flow inside a circular (`border-radius: 50%`) or app-icon squircle (`border-radius: 26%`) **Portrait Medallion** with a crisp white inner mat (`#FFFFFF` matching the JPG edge seamlessly), `6%–8%` internal padding, a `1.5px` ring (`--color-rule` default, `--color-aqua-bubble` for buoyant/transfers, `--color-caution` for gentle nudge, `--color-income` for payday), and subtle tactile lift. On both Warm Pearl and Dark Midnight Navy, this reads as a crafted Japanese enamel pin or stationery stamp while keeping Flow's crisp white collar and bright sclera 100% pure!
  - **Optional Transparent Cutout Pipeline (WebP/PNG):** When rendering Flow free-floating (e.g., `/welcome` hero or full-bleed `/share` cards), generate matching alpha-transparent `.webp` / `.png` cutouts (`public/mascots/cutouts/*.webp`) preserving anti-aliased outlines and translucent aqua bubbles, with Flow's eye-line locked at `Y = 44%` and torso centered at `X = 50%` so suit swaps crossfade (`180ms opacity + filter: blur(2px)`) with zero layout jump.
  - **Live HTML Speech Bubbles:** Speech bubbles are always rendered in crisp live HTML/CSS (never baked into images) so Flow delivers dynamic, personalized, localized copy in both Light and Dark Mode.

### Default App Icon & Selectable Icon System

- **Default App Icon (`flow-coach-blazer.jpg`):**
  - Master `1024×1024` squircle-safe icon featuring **Flow Coach Blazer holding the mini navy wallet**, centered at `~78%` scale over a soft warm-ivory mat (`#FFFDF8` fading gently to `#FAF6EE` at the outer rim) so Flow's dorsal fin, fanned tail, and mini navy wallet clear iOS squircle masks and Android Adaptive Icon safe zones (`66%` inner circle) with zero clipping.
- **Selectable App Icon & Outfit Picker (`/mascot` & `/settings`):**
  - Users can tap any of the **4 core artworks** to set it as their **App Icon** (Web PWA dynamic `<link rel="icon">` / manifest icon preview + native iOS `UIApplication.setAlternateIconName` / Android activity-alias via Expo plugin later) AND/OR pin it as their **Primary Everyday Mascot**:
    1. **Coach Blazer** (`flow-coach-blazer.jpg`) — *Default* · Warm camel blazer & mini navy wallet
    2. **CEO Suit** (`flow-ceo-suit.jpg`) — Crisp slate-navy blazer, waving fin & aqua bubbles
    3. **Celebration Tux** (`flow-celebration-tux.jpg`) — Midnight tuxedo, bow tie, gold lapel pin & floating coins
    4. **Analyst Suit** (`flow-analyst-suit.jpg`) — Charcoal pinstripe, round gold-rim glasses & magnifying glass
  - **Two Outfit Modes on `/mascot`:**
    - **Auto-Tailored Mode (Default ON):** Flow wears your chosen Everyday Default (`Coach Blazer` out of the box, or whichever core/unlocked suit you prefer) on Home & Wallets, and automatically swaps contextually when you enter `/insights` (`Analyst Suit`), celebrate payday/goals (`Celebration Tux`), or cruise cleanly (`CEO Suit` / `Coach Blazer`).
    - **Pinned Outfit Mode:** Locks Flow across every screen to whichever single suit the user pins (great for screenshots and personal favorites!).

### Voice & Zero-Shame Coaching Philosophy

Money apps fail when they feel like a judgmental spreadsheet or a nagging parent. Flow talks like a calm, sharp, well-dressed friend across a café table:

- **Length:** 6 to 14 words max per speech bubble. Always scannable in one breath.
- **Zero Shame, Ever:**
  - *Never say:* `"Oops! You overspent your Dining budget by $42!"` or `"Warning: Danger Zone!"`
  - *Flow says:* `"Dining's over its pool by $42. Want to trim tomorrow's pace?"`
- **Specific Over Cheerleader Fluff:**
  - *Never say:* `"You're crushing your financial journey! Keep it up!!"`
  - *Flow says:* `"Three calm days in a row. Safe-to-spend looks roomy today."`
- **Dry Charm Without Cringe:** Subtle water/tailoring wit sparingly (once per session at most): `"Smooth currents today."`, `"Tailored fit on groceries this week."`, `"Payday landed — let me grab the tux."`

### Live Financial Mood Engine (Pure State Machine)

Designed to live in pure TypeScript (`src/core/mascotEngine.ts`) so Web MVP and future Expo/Capacitor render identical moods, suits, and lines from the user's real ledger state:

| Mood ID | Visual Name | Trigger Condition (Deterministic Priority) | Contextual Suit (Auto-Tailored Mode) | Idle Animation & Bubble Behavior | Example One-Liners |
| --- | --- | --- | --- | --- | --- |
| `celebrating` | **High Tide** | Income/payday logged in last 24h, Savings Pot reached milestone (`25/50/75/100%`), or 7/14/30-day streak hit | **Midnight Celebration Tuxedo** (`flow-celebration-tux.jpg`) | Crisp `1` celebratory hop on entry (`translateY(-6px)`), 4 rising shimmer-aqua bubbles, then calm buoyant drift | *"Payday landed. Want to tuck 15% into a pot?"* / *"Goal pot topped off. Tuxedo weather."* |
| `curious` | **Reading Currents** | Active on `/insights` or `/activity/:id`, OR user is inspecting weekly spending breakdowns | **Charcoal Pinstripe Analyst Suit** (`flow-analyst-suit.jpg`) | Gentle `2.5deg` thoughtful head tilt on focus, 2 small staggered bubbles | *"Coffee and transit made 38% of this week."* / *"Quiet Tuesday — zero impulse logs."* |
| `gentle_nudge` | **Shallow Pool** | Any active Flow Guard is `>= 80%` used with `>= 4` days left in period, OR safe-to-spend `< 20%` of weekly average | **Flow Coach Blazer** (`flow-coach-blazer.jpg`) | Calm attentive lean (never angry, never sad/crying), warm amber-tinted medallion ring & bubble accent | *"Dining's at 84% of its pool. Still plenty of room to coast."* / *"Tighter current this week — small swaps go far."* |
| `steady_pro` | **Tailored Cruise** | Active multi-day streak (`>= 3 days`) with all Flow Guards `< 70%` and net-positive week (or selectable everyday look) | **Classic Slate-Navy CEO Suit** (`flow-ceo-suit.jpg`) | Crisp welcoming wave feel, `8s` gentle float (`3px` amplitude), 3 soft aqua bubbles | *"Four calm days straight. Every wallet is in sync."* / *"Smooth currents — right on pace."* |
| `resting` | **Quiet Waters** | Local time `22:00–05:00` in Dark Mode, OR Privacy Mode active, OR zero transactions logged today after 20:00 | User's Default Outfit (`flow-coach-blazer.jpg` or unlocked Nightcap) | Ultra-slow `10s` calm float (`2px` amplitude), muted translucent bubbles | *"Quiet waters tonight. Everything's tucked away."* / *"Amounts blurred and ready to share."* |
| `buoyant` | **Everyday Wallet Guard** *(Default)* | Everyday browsing (`/`, `/add`, `/wallets`, `/activity`, `/welcome`) | **Flow Coach Blazer** (`flow-coach-blazer.jpg` — Default Primary, or user's chosen icon/outfit) | Gentle `8s` vertical float (`3px` amplitude, pauses off-screen & under reduced motion), 2 soft aqua bubbles | *"Smooth currents today. $64 safe to spend."* / *"Wallet checked — ready when you are."* |

### Tap-to-Interact Choreography & Live Reaction Hooks

1. **Tap / Click Flow (Anywhere in App):**
   - **Frame 0–100ms:** Tactile squish `transform: scale(0.95) rotate(-1.5deg)`.
   - **Frame 100–240ms:** Buoyant rebound `transform: scale(1.03) rotate(1.5deg)` → settles to `scale(1) rotate(0)` (`--ease-out`).
   - **Parallel SVG Bubbles:** Spawns 3 translucent aqua bubbles (diameters `6px`, `10px`, `14px`) floating `translateY(-28px)` with slight sine drift over `650ms`, capped at 6 simultaneous DOM nodes so rapid spam-tapping feels playful and stays locked at 60fps.
   - **Speech Bubble Pop:** Origin-aware popover (`scale(0.95) → 1`, `160ms --ease-out`) cycling deterministically through: (1) live contextual cashflow insight → (2) habit/streak encouragement → (3) playful Flow note.
2. **Live `/add` (Quick 3-Second Flow Log) Companion Reactions:**
   - **Entering digits:** Subtle eye/posture perk (`scale(1.02)`) when amount moves from `$0` to a real value.
   - **Switching Flow Type:**
     - `Expense` → **Flow Coach Blazer** holding the mini navy wallet (medallion ring gently warms to Koi Amber if the amount crosses an 80% Flow Guard threshold — calm live preview without nagging!).
     - `Income` → Instant smooth crossfade into **Midnight Celebration Tuxedo** (`flow-celebration-tux.jpg`) with calm sea-mint medallion ring!
     - `Transfer` → **Classic Slate-Navy CEO Suit** (`flow-ceo-suit.jpg`) with aqua-bubble medallion ring ("Moving between pockets — net balance stays steady.").
   - **On `Save Flow`:** Single snappy fin-flick animation + lightweight Sonner-style confirmation toast (`Logged − $6.50 — Coffee`) with instant `Undo` button.

---

### The 4 Shipped Core Mascot Suits (`public/mascots/`)

All 4 core artworks are generated, saved, and anchored cleanly to `FLOW MASCOT.png`'s proportions and warm hand-inked linework:

| Suit ID, File & Role | Exact Shipped Visual Details | Palette Anchors | Primary Routes & Icon Role | Mood & Vibe |
| --- | --- | --- | --- | --- |
| **1. `coach-camel`** *(Default)*<br>**Flow Coach Blazer**<br>`public/mascots/flow-coach-blazer.jpg` | Warm camel-brown tailored blazer over crisp white collared dress shirt & slate-navy necktie, holding a **stitched mini slate-navy bifold wallet** with both fins, gentle attentive eyebrow & tiny water-droplet charm | Blazer `#B9946E` / `#9A744E`, Mini wallet `#374966`, Tie `#2E4161`, Shirt `#F7F8FA` | **Default App Icon & Primary Everyday Mascot** (`/`, `/add`, `/budgets`, `/wallets`, `/welcome`) + gentle budget nudges | Warm, trustworthy wallet guardian — approachable, cozy, instantly recognizable as a personal finance companion |
| **2. `ceo-navy`**<br>**Classic Slate-Navy CEO Suit**<br>`public/mascots/flow-ceo-suit.jpg` | Crisp tailored slate-navy blazer with notched lapels & double pocket trim, white collared shirt, deep navy silk tie, **friendly waving left fin**, surrounded by **5 translucent aqua bubbles** | Jacket `#4A5B73` / `#38485F`, Tie `#263B5E`, Bubbles `#CBE9EE` | **Selectable App Icon & Everyday Outfit** + steady streak wins (`steady_pro`), transfers, `/activity`, `/settings` | Polished & unbothered — the direct tailored evolution of `FLOW MASCOT.png` |
| **3. `tuxedo-midnight`**<br>**Midnight Celebration Tuxedo**<br>`public/mascots/flow-celebration-tux.jpg` | Deep midnight-navy tuxedo jacket with crisp white dress shirt, tailored midnight-navy bow tie, **gold circular lapel pin**, joyful open-mouth smile, both fins raised high, surrounded by **4 floating gold coins & 5 aqua bubbles** | Tuxedo `#1C293E`, Lapel pin & coins `#E5B33B`, Bubbles `#CBE9EE` | **Selectable App Icon & Outfit** + Payday logged on `/add`, `/goals` milestones, streak unlocks, `/share` Celebration preset | Classy black-tie delight — joyful reward without noisy party clutter |
| **4. `analyst-pinstripe`**<br>**Charcoal Pinstripe Analyst Suit**<br>`public/mascots/flow-analyst-suit.jpg` | Tailored dark charcoal-slate blazer with crisp vertical pinstripes, white collared shirt, deep teal-slate necktie, **round brushed-gold-rim spectacles** framing both big eyes, holding a **mini brass magnifying glass** in right fin, 3 small aqua bubbles | Suit `#38414F`, Pinstripe `#D2D7DF`, Glasses & loupe `#9E7C44`, Tie `#255E6F` | **Selectable App Icon & Outfit** + `/insights` Spending Breakdown, `/activity/:id` Receipt Analysis, Weekly Recap | Sharp, friendly clarity — "let's read the currents together, zero stress" |

### Unlockable Suit Wardrobe (Earned via Healthy Money Habits on `/mascot`)

Suits are unlocked **purely through positive financial habits** — never paywalled loot boxes, and streak unlocks include a **Grace Day ("Calm Current Freeze")** so missing one day never punishes users or induces anxiety. Users can toggle **Auto-Tailored Mode** (Flow switches suits automatically per route & mood) or **Pin Favorite Suit** from their Wardrobe.

| Unlockable Suit | Visual Concept | Healthy Habit Unlock Trigger |
| --- | --- | --- |
| **Linen Resort Shirt** (`resort-linen`) | Breathable cream-and-aqua striped camp-collar linen shirt, tiny sunglasses perched near dorsal fin | Complete **1 full weekend** staying inside all Flow Guards |
| **Rainy-Day Trench Coat** (`trench-rainy`) | Tailored sand-beige double-breasted trench coat with upturned collar & tiny folded aqua umbrella charm | Create and fund an **Emergency / Rainy-Day Goal Pot** to 25%+ |
| **Velvet Midnight Robe** (`robe-midnight`) | Plush deep-navy shawl-collar smoking jacket / lounge robe with warm ivory piping | Log **5 evening check-ins** (after 20:00) or use Dark Mode for 7 days |
| **Botanical Sage Vest** (`vest-sage`) | Crisp sea-mint / sage knit sweater vest over white oxford shirt | Achieve **3 net-positive weeks** (income > spend) |
| **Varsity Flow Jacket** (`jacket-varsity`) | Tailored slate-navy wool body with warm pearl-cream sleeves and stitched `F` koi-apricot chenille patch | Reach a **14-day logging streak** (with 2 free grace days included) |
| **Golden Koi Gala Blazer** (`gala-gold`) | Tailored warm champagne-gold jacquard dinner jacket with midnight silk shawl lapel | Complete your **first Savings Goal Pot** (`100%`) |

---

## 5. Signature "Shareable Screenshot Card" Templates (`/share` & `/activity/:id`)

FLOW is engineered so users feel proud to capture and share screenshots on Instagram Stories (`9:16`), X/Threads/LinkedIn (`4:5`), or group chats (`1:1`). Two signature editorial templates define FLOW's viral visual footprint:

### Template A — The Weekly Flow Card (`/share`)

Designed like a collectible Japanese stationery print meets a tailored financial postcard.

- **Export Aspect Ratios:**
  - `Story` (`1080 × 1920`, `9:16`) — padded safely inside IG/TikTok UI safe zones (`top >= 220px`, `bottom >= 300px`).
  - `Portrait Post` (`1080 × 1350`, `4:5`) — optimal for X, LinkedIn, Instagram feed.
  - `Square Card` (`1080 × 1080`, `1:1`) — crisp for group chats & Discord.
- **Theme Choices:** `Warm Pearl Stationery` (light `#FAF6EE` card on `#F2EBE0` studio mat) · `Midnight Tailored Navy` (dark `#0D1421` card on `#141E30` mat) · `Aqua Glass` (soft `#E1F2F4` tinted stationery variant).
- **Privacy-First Default:** Defaults to **Share-Safe Ratios** (e.g., `Saved 28% of income`, `12-day calm streak`, category breakdown by `%`), with an explicit toggle to **Show Exact Amounts** or **Blur Figures**.

```text
┌──────────────────────────────────────────────┐  ← 24px radius, 1px hairline (--color-rule)
│  FLOW                         WK 15 APR 2026 │  ← Bricolage wordmark + IBM Plex Mono stamp
│                                              │
│   Saved 28% this week        ┌────────────┐  │  ← Display 700 headline (one crisp highlight)
│   4 calm days under budget   │  ( Flow )  │  │  ← Flow Portrait Medallion (112px) in chosen
│                              │  Coach /   │  │     or contextual Suit (default Coach Blazer)
│                              │  Tux / CEO │  │
│                              └────────────┘  │
│  ──────────────────────────────────────────  │  ← 1px warm linen hairline
│  Where it flowed (sample layout)             │  ← Sentence case label (never tracked caps)
│                                              │
│  ■ Dining & coffee   ██████████░░░░    34%   │  ← Koi Apricot bar + tabular-nums %
│  ■ Groceries         ████████░░░░░░    26%   │  ← Deep Aqua bar
│  ■ Transit           █████░░░░░░░░░    16%   │  ← Slate neutral bar
│                                              │
│  ┌────────────────────────────────────────┐  │  ← Tinted well (--color-paper-well), no border
│  │ “Smooth currents all week.             │  │  ← Flow's tailored one-liner quote
│  │  Your coffee pool still has room.”     │  │
│  └────────────────────────────────────────┘  │
│                                              │
│  Go with the FLOW              FLW-2026-W15  │  ← Subtle footer signature + mono serial
└──────────────────────────────────────────────┘
```

### Template B — The Aesthetic Flow Receipt (`/activity/:id`)

Transforms a boring single transaction row into a crisp, tactile stationery receipt that answers **"Where, When, and How"** in one effortless glance.

- **Anatomy (Top to Bottom, centered `max-width: 420px`):**
  1. **Receipt Header:** Subtle category icon medallion (`40px` in tinted soft well) + Merchant / Title (`h1` in `Bricolage Grotesque 700`) + subtle receipt serial (`FLW-0412-09A` in `IBM Plex Mono`).
  2. **Sculptural Hero Amount:** `<MoneyAmount />` centered with sign & currency treatment (e.g., `− $14.50` in crisp `44px` `Hanken Grotesk 700 tabular-nums`) + instant one-tap Privacy Blur icon beside it.
  3. **Hairline Divider** (`1px dashed var(--color-rule-strong)` — the one restrained stationery-receipt cue).
  4. **The "Where, When, How" 3-Row Ledger (`<dl>`):**
     - **Where:** Merchant / Place + optional location or note
     - **When:** Date & exact local time (`Tue, 14 Apr 2026` / `08:42 AM`, right-aligned `tabular-nums`)
     - **How:** Wallet source badge (e.g., *GrabPay* or *Cash* mini-card swatch) + Category + Payment type (`Expense` / `Income` / `Transfer`)
  5. **Flow Cameo Strip (Tinted Well):** Compact `48px` Flow Portrait Medallion (`flow-analyst-suit.jpg` or default `flow-coach-blazer.jpg`) beside a one-line contextual note (*"4th coffee log this week — still 32% left in your pool."*).
  6. **Tasteful Scalloped Paper Footer:** Clean vector tear-edge silhouette at the base of the `--color-paper-elevated` card (light mode soft shadow; dark mode crisp `1px` edge), followed outside the receipt by quiet `Edit`, `Share Receipt Card`, and secondary `Delete` actions.

### Template C — The Custom Selection Summary Card ("Select-to-Summary Flow" on `/summary` & `/share`)

Built specifically for FLOW's signature **Select-to-Summary** workflow: a user selects any subset of logs on `/activity` (e.g., *Construction 1,000*, *Food 1,000*, *Transportation 1,000*, *Gas 300*) and taps **`Create summary`** to generate an ultra-clean, screenshot-worthy itemized card covering **only** those selected transactions.

- **Key Controls Outside the Card Canvas (Never Cluttering the Exported Image):**
  - Editable optional summary title (defaults cleanly to `Selected flows` or `Business expense summary`).
  - **1-tap Flow Outfit Switcher:** Defaults to **Flow Coach Blazer** (`flow-coach-blazer.jpg`), switchable right in the preview bar to `Analyst Suit`, `CEO Suit`, or `Celebration Tux`.
  - **Item Density Toggle (`Auto` / `Compact` / `Full`):** Shows all selected rows cleanly up to 6 logs; for 7+ selected logs, defaults to category subtotals + top items (`+ N more`) with a toggle to expand full receipt height.
  - **Privacy Blur Toggle** (Water-Glass Blur on exact totals/items if sharing structure only) + **Format Picker** (`4:5` Portrait, `9:16` Story, `1:1` Square) + **`Save PNG` / `Copy Image`** button.

```text
┌──────────────────────────────────────────────┐  ← 24px radius, 1px hairline (--color-rule)
│  FLOW   BUSINESS LEDGER       FLW-BIZ-0414   │  ← Wordmark + Scope Tag + IBM Plex Mono serial
│                                              │
│  Project site run            ┌────────────┐  │  ← Editable Display 700 summary title
│  Apr 12 – Apr 14, 2026       │  ( Flow )  │  │  ← WHEN date span + Flow Portrait Medallion
│                              │   Coach    │  │     (Default: flow-coach-blazer.jpg,
│  $ 3,300.00                  │   Blazer   │  │      switchable to Analyst / CEO / Tux)
│  4 selected logs             └────────────┘  │  ← Sculptural tabular-nums TOTAL
│  ──────────────────────────────────────────  │  ← 1px warm linen hairline
│  Where it went                               │  ← WHERE: Custom category breakdown
│                                              │
│  ■ Construction     ███████████     1,000.00 │  ← Stationery swatch + zero-based bar + tnum
│  ■ Food             ███████████     1,000.00 │
│  ■ Transportation   ███████████     1,000.00 │
│  ■ Gas              ███▌              300.00 │
│  ──────────────────────────────────────────  │  ← 1px hairline separating summary & items
│  What & when                                 │  ← WHAT + WHEN: Clean itemized ledger
│                                              │
│  Hardware supply     Apr 12  10:15  1,000.00 │  ← Concise note/merchant + date/time + amount
│  Team lunch          Apr 13  12:40  1,000.00 │
│  Site van rental     Apr 13  16:20  1,000.00 │
│  Fuel refill         Apr 14  08:05    300.00 │
│                                              │
│  ┌────────────────────────────────────────┐  │  ← Tinted well (--color-paper-well), no border
│  │ “Four logs totaled cleanly — ready to  │  │  ← Tailored Flow summary readout
│  │  share or archive.”                    │  │
│  └────────────────────────────────────────┘  │
│  Go with the FLOW          4 items  3,300.00 │  ← Crisp stationery footer
└──────────────────────────────────────────────┘
```

---

## 6. Implementation Checklist for Engineering & Mascot Art

- [ ] **Tokens first:** Ship `src/styles/tokens.css` with exact OKLCH tokens from §1 (including the 8 custom-category swatches and `--color-business-rail`) and a 4-line pre-paint script in `index.html` reading `localStorage.getItem('flow-mode')` so Dark Mode never flashes light on load.
- [ ] **Font loading:** Preconnect to Google Fonts and load only `Bricolage Grotesque` (`500, 700`), `Hanken Grotesk` (`350..700` variable), and `IBM Plex Mono` (`400, 500`) with `&display=swap`.
- [ ] **Portable core:** Keep `mascotEngine.ts` (mood selection, suit resolution, selectable icon/outfit preference, workspace cue, one-liner selection), `summaryBuilder.ts` (pure Select-to-Summary aggregation for Total / Where / What / When), and `moneyFormat.ts` (currency parts, zero-decimal rules, privacy masking) strictly inside `src/core/` with zero DOM dependencies so React web and future Expo/Capacitor share 100% identical behavior.
- [ ] **Workspace isolation & Select-to-Summary UI:** Enforce `workspace: 'personal' | 'business'` scoping across every store selector, render the sleek top-chrome Workspace Switcher + `/add` Scope Lock Pill, keep `/activity` checkbox-free until Select Mode activates, and ship Template C (`Custom Selection Summary Card`) with 1-tap PNG export and Privacy Blur.
- [ ] **Mascot & App Icon integration:** Set `public/mascots/flow-coach-blazer.jpg` as default primary mascot & app icon (`favicon.png`, `apple-touch-icon.png`, PWA manifest icons), wire all 4 core files (`flow-coach-blazer.jpg`, `flow-ceo-suit.jpg`, `flow-celebration-tux.jpg`, `flow-analyst-suit.jpg`) into the selectable icon/outfit picker on `/mascot`, `/settings`, and `/summary`, and render `.jpg` mascots inside the **Enamel Portrait Medallion** frame (or optional alpha-transparent WebP cutouts) so Light & Dark Mode never show a white box.
- [ ] **Design-engineering sweep:** Verify `:active { transform: scale(0.97) }`, origin-aware `scale(0.95)` popovers, `0ms` keyboard shortcuts, `@media (hover: hover)` hover guards, `prefers-reduced-motion` fallbacks, and zero `transition: all` declarations before shipping any route.
