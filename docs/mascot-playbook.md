# FLOW — Interactive Mascot Playbook & Dialogue Bank

> **Target Module:** `src/core/mascotCopy.ts` (100% pure TypeScript — zero React/DOM dependencies, identical across Web MVP and Expo).
> **Visual Anchor:** `docs/design-system.md` §4 & the 4 shipped artworks in `public/mascots/`.
> **Default Mascot & App Icon:** **Flow Coach Blazer** (`public/mascots/flow-coach-blazer.jpg`, warm camel blazer holding the stitched mini navy wallet). Sibling suits (`flow-ceo-suit.jpg`, `flow-celebration-tux.jpg`, `flow-analyst-suit.jpg`) ship built-in as selectable app icons, everyday outfits, and Auto-Tailored contextual swaps.

---

## 1. Voice Contract & Interaction Rules

### Voice Guardrails
- **Persona:** A calm, sharp, well-dressed koi friend across a café table — warm, observant, lightly witty, never preachy.
- **Length:** **6–14 words** per speech bubble (one clean breath; max 2 short lines on mobile).
- **Zero Shame, Zero Fluff:** Never scold (*"Oops! Over budget!"*, *"Warning!"*), never gush (*"You're crushing it!!"*), and **never use OS emojis** in copy (per `docs/design-system.md` §3).
- **Workspace Tone Isolation (`workspace: 'personal' | 'business'`):**
  - **Personal Mode:** Cozy, human, everyday companion (*"Lunch logged — smooth current today."*).
  - **Business Mode:** Composed, executive right-hand (*"Site supplies logged cleanly to Business Ledger."*). Never drops casual personal banter onto client-shareable summaries.

### Deterministic Interaction & Motion Contract
| Trigger | Motion Hook (`transform`/`opacity` only) | Bubble Burst | Ring Token | Copy Selection Rule |
| --- | --- | --- | --- | --- |
| **Boop Flow (Tap)** | `squish` (`scale(0.95) → 1.03 → 1`, `240ms`) | `3` aqua bubbles | Current mood ring | Cycles: Tap 1 live context → Tap 2 workspace wit → Tap 3 suit/habit note; **5 taps in 3s** fires `rapidBoop` easter egg |
| **Quick-Log Digit Entry** | `perk` (`scale(1.02)`, `140ms`) | `1` bubble | `--color-rule` | Fires once when amount moves from `0` to `> 0` |
| **Quick-Log Mode / Category Swap** | `fin-flick` (`180ms` suit crossfade) | `2` bubbles | Type semantic (`caution` / `income` / `aqua`) | Matches custom category keyword first, falls back to workspace default |
| **Guard Threshold Live Preview** | `tilt` (`rotate(-2deg)`, `180ms`) | `2` amber bubbles | `--color-caution` | Triggered only if typed expense pushes a guard `>= 80%` |
| **Milestone / Payday Hit** | `hop` (`translateY(-6px)`, `260ms`) | `4` shimmer bubbles | `--color-income` | Swaps to `celebration-tux` (in Auto-Tailored Mode) |

- **Anti-Repeat Rule:** Keep an in-memory LRU queue of the last `3` emitted line IDs per bucket; pick deterministically by `(seed + tapIndex) % pool.length` while skipping recent IDs.
- **Reduced Motion (`prefers-reduced-motion: reduce`):** Skip `squish`/`hop`/`tilt` translations and bubble rise; keep instant `150ms` speech bubble opacity crossfade.

---

## 2. Core Types & Asset Map (`src/core/mascotCopy.ts`)

```ts
export type WorkspaceScope = 'personal' | 'business';
export type FlowType = 'expense' | 'income' | 'transfer';

export type SuitId =
  | 'coach-blazer'     // DEFAULT primary mascot & app icon (design-system alias: coach-camel)
  | 'ceo-suit'         // Selectable icon/outfit (design-system alias: ceo-navy)
  | 'celebration-tux'  // Selectable icon/outfit (design-system alias: tuxedo-midnight)
  | 'analyst-suit';    // Selectable icon/outfit (design-system alias: analyst-pinstripe)

export type MascotMotion = 'squish' | 'perk' | 'hop' | 'tilt' | 'fin-flick';
export type RingTone = 'rule' | 'aqua' | 'income' | 'caution' | 'accent';

export interface MascotReaction {
  line: string;
  suggestedSuit: SuitId;
  motion: MascotMotion;
  bubbles: number;
  ringTone: RingTone;
}

export const DEFAULT_SUIT_ID: SuitId = 'coach-blazer';

export const SUIT_ASSETS: Record<SuitId, string> = {
  'coach-blazer': '/mascots/flow-coach-blazer.jpg',
  'ceo-suit': '/mascots/flow-ceo-suit.jpg',
  'celebration-tux': '/mascots/flow-celebration-tux.jpg',
  'analyst-suit': '/mascots/flow-analyst-suit.jpg',
};
```

---

## 3. Bank 1 — Tap-to-Interact ("Boop Flow") Reactions

Short, crisp one-liners triggered when tapping Flow anywhere in the app (`/` Home, `/wallets`, `/mascot`, `/settings`).

```ts
export const BOOP_LINES = {
  personal: {
    steady: [
      'Wallet checked — smooth currents today.',
      'No surprises in the ledger. Carry on.',
      'Blazer pressed, numbers tidy, pace looking calm.',
      'Every logged flow buys a little peace of mind.',
      'Quiet check-in: your safe-to-spend still has room.',
      'Small flows add up, and you actually see them.',
      'Tucked safely in your pocket whenever you need a check.',
      'Three seconds to log, zero guesswork later.',
    ],
    privacyActive: [
      'Amounts frosted behind water glass — screenshot away.',
      'Numbers tucked under cover. Looking sharp for sharing.',
      'Private mode on. Your totals stay between us.',
      'Blur looks good on you — clean frame, zero leaks.',
    ],
    afterHours: [
      'Quiet waters tonight. Everything is tucked away.',
      'Ledger closed for the evening — rest easy.',
      'Late check-in? Numbers are steady until morning.',
      'Night mode suits us. See you tomorrow.',
    ],
    rapidBoop: [
      'Easy on the lapel — this camel blazer is dry-clean only.',
      'Five boops already. Checking my pocket for spare change?',
      'Okay, okay — extra bubbles just for you.',
      'Boop streak unlocked. Still not charging a fee.',
    ],
  },
  business: {
    steady: [
      'Business ledger isolated and clean — ready for the next run.',
      'Operating wallets synced. Personal finances stay untouched.',
      'Books look sharp. Every receipt has a home.',
      'Clean paper trail makes month-end effortless.',
      'Steady operating current — nothing slips past this ledger.',
      'Ready to log project costs or settle an invoice.',
      'Zero personal clutter here. Pure business clarity.',
      'Select any project logs anytime for a shareable summary.',
    ],
    privacyActive: [
      'Business totals masked — safe to share the workspace view.',
      'Amounts blurred cleanly for screen shares and demos.',
      'Client-safe view active. Figures stay frosted.',
    ],
    afterHours: [
      'Closing out the business ledger for tonight — tidy work.',
      'After-hours check complete. Operating books are squared away.',
      'Save the spreadsheets for morning. Everything is logged.',
    ],
    rapidBoop: [
      'Careful — you will wrinkle the executive tie.',
      'High-frequency audit detected. All fins accounted for.',
      'Five taps and counting — shall I call a board meeting?',
    ],
  },
  bySuit: {
    'coach-blazer': [
      'Holding the mini wallet tight — every balance accounted for.',
      'Camel blazer on duty. Calm pace wins the week.',
      'One pocket, zero guilt. Let us check your headroom.',
    ],
    'ceo-suit': [
      'Slate-navy tailored and waving — smooth sailing ahead.',
      'Steady hand on the currents today.',
      'Clean wallets, clear week. Executive calm.',
    ],
    'celebration-tux': [
      'Bow tie straight and coins airborne — still smiling about that win.',
      'Tuxedo weather feels earned, does it not?',
      'Gold lapel pin polished for your next milestone.',
    ],
    'analyst-suit': [
      'Gold spectacles on — spotting where the current actually flows.',
      'Magnifying glass ready. Curious, never judgmental.',
      'Pinstripes mean patterns. Want a look at Insights?',
    ],
  },
} as const;
```

---

## 4. Bank 2 — Live Quick-Log (`/add`) Reactions

Live reactions as the user switches `Expense` / `Income` / `Transfer`, picks a built-in or custom category (`Construction`, `Food`, `Transportation`, `Gas`, etc.), enters an amount, or hits `Save Flow`.

### Category Keyword Normalization
Because FLOW lets users create unlimited custom categories, normalize `categoryName.toLowerCase()` against lightweight keyword groups before selecting copy:

```ts
export type CategoryVoiceKey =
  | 'construction'
  | 'food'
  | 'transportation'
  | 'gas'
  | 'materials'
  | 'utilities'
  | 'shopping'
  | 'health'
  | 'default';

export const CATEGORY_KEYWORDS: Record<Exclude<CategoryVoiceKey, 'default'>, string[]> = {
  construction: ['construction', 'build', 'hardware', 'cement', 'lumber', 'contractor', 'site', 'renovation', 'repair'],
  food: ['food', 'dining', 'coffee', 'cafe', 'lunch', 'dinner', 'breakfast', 'grocer', 'meal', 'snack', 'drink'],
  transportation: ['transport', 'transit', 'commute', 'grab', 'uber', 'taxi', 'van', 'delivery', 'logistics', 'fare', 'toll', 'parking'],
  gas: ['gas', 'fuel', 'petrol', 'diesel', 'shell', 'gasoline', 'ev charge'],
  materials: ['material', 'supplies', 'inventory', 'equipment', 'tools', 'stock'],
  utilities: ['utility', 'utilities', 'electric', 'water', 'internet', 'rent', 'bill', 'phone'],
  shopping: ['shop', 'clothing', 'gear', 'home', 'tech'],
  health: ['health', 'pharmacy', 'gym', 'clinic', 'wellness'],
};
```

### Quick-Log Dialogue Bank

```ts
export const QUICK_LOG_COPY = {
  idlePrompt: {
    personal: 'Tap an amount — where did this flow go?',
    business: 'Enter the figure — logged strictly to Business Ledger.',
  },
  amountEntered: {
    personal: 'Got the figure. Pick a category and wallet to lock it in.',
    business: 'Amount set. Tag the category and operating wallet.',
  },

  expenseByCategory: {
    construction: {
      personal: [
        'Home build log — tracking every brick saves headaches later.',
        'Construction entry noted. Big projects love clear paper trails.',
        'Logged under Construction — easy to bundle into a project summary.',
      ],
      business: [
        'Construction cost tagged cleanly for project totals.',
        'Site expense captured — select these later for a client summary.',
        'Build outlay recorded cleanly on the Business Ledger.',
      ],
    },
    food: {
      personal: [
        'Good meal, clean record. No guilt at this table.',
        'Food logged — easy to spot your weekly rhythm later.',
        'Fueling up. Wallet tucked and noted.',
      ],
      business: [
        'Team or client meal noted cleanly in Business Ledger.',
        'Business dining logged — ready for expense recaps.',
      ],
    },
    transportation: {
      personal: [
        'Getting around cleanly — transit flow recorded.',
        'Ride logged. Smooth commute, tidy timeline.',
        'Transport noted so the weekly pace stays honest.',
      ],
      business: [
        'Logistics and transport cost captured cleanly.',
        'Transit run logged — easy to group with project expenses.',
      ],
    },
    gas: {
      personal: [
        'Tank topped up — fuel log sealed in three seconds.',
        'Gas logged. Always handy when checking monthly driving costs.',
        'Fuel stop noted — back on the road.',
      ],
      business: [
        'Fleet and fuel outlay recorded to Business Ledger.',
        'Gas receipt logged cleanly for operating run totals.',
      ],
    },
    materials: {
      personal: [
        'Supplies noted — tidy record for your project.',
        'Materials logged so nothing goes missing.',
      ],
      business: [
        'Materials logged cleanly — ready for job costing.',
        'Inventory and supply outlay tracked on the Business Ledger.',
      ],
    },
    utilities: {
      personal: [
        'Essentials handled — always feels good getting bills logged.',
        'Steady baseline covered and recorded.',
      ],
      business: [
        'Operating overhead recorded cleanly.',
        'Recurring business utility captured on schedule.',
      ],
    },
    shopping: {
      personal: [
        'Pick logged cleanly — enjoy it.',
        'Purchase noted. Everything visible, zero clutter.',
      ],
      business: [
        'Business purchase tagged and separated from personal wallets.',
      ],
    },
    health: {
      personal: [
        'Taking care of yourself always belongs in the ledger.',
        'Health flow noted — smart priority.',
      ],
      business: [
        'Wellness and safety outlay recorded cleanly.',
      ],
    },
    default: {
      personal: [
        'Logged under {category} — clean and accounted for.',
        'Mini wallet checked. Ready to save {category}.',
        '{category} flow lined up — one tap to seal it.',
      ],
      business: [
        '{category} outlay lined up on Business Ledger.',
        'Clean business entry under {category} — ready to save.',
      ],
    },
  },

  income: {
    personal: [
      'Payday landed — let me grab the tuxedo.',
      'Fresh inflow! Want to tuck a slice into a Savings Pot?',
      'Calm sea-mint inflow. Looking sharp today.',
      'Income logged — high tide across your wallets.',
    ],
    business: [
      'Revenue logged to Business Ledger — tuxedo weather.',
      'Client payment landed cleanly. Strong operating current.',
      'Business inflow recorded — books are looking buoyant.',
      'Invoice settled. Operating balance lifted cleanly.',
    ],
  },

  transfer: {
    personal: [
      'Moving between pockets — your net balance stays steady.',
      'Clean wallet-to-wallet glide. Zero spending counted.',
      'Shifting currents from {fromWallet} to {toWallet}.',
    ],
    business: [
      'Internal business transfer — operating net stays unchanged.',
      'Moving funds cleanly from {fromWallet} to {toWallet}.',
      'Rebalancing business accounts with a clear trail.',
    ],
  },

  // Calm live preview inside /add when typed Expense pushes a Flow Guard >= 80%
  liveGuardPreview: {
    approaching: {
      personal: 'Takes {category} to {pct}% of its pool — still room to coast.',
      business: 'Moves {category} cap to {pct}% — pacing stays visible.',
    },
    crossing: {
      personal: 'Puts {category} over its pool by {overAmount}. You can rebalance anytime.',
      business: 'Exceeds {category} allocation by {overAmount} — logged cleanly for review.',
    },
  },

  // Snappy toast line after tapping Save Flow (paired with instant Undo button)
  saveToast: {
    expense: 'Logged {signedAmount} — {label}',
    income: 'Inflow saved {signedAmount} — {label}',
    transfer: 'Moved {amount} ({fromWallet} to {toWallet})',
  },
} as const;
```

### Auto-Tailored Suit Rule Inside `/add`
- **Expense (normal):** `coach-blazer` (or user's pinned outfit), ring `--color-rule`.
- **Expense crossing `>= 80%` Flow Guard:** `coach-blazer`, ring `--color-caution`.
- **Income / Payday:** `celebration-tux`, ring `--color-income`, `hop` motion.
- **Transfer:** `ceo-suit`, ring `--color-aqua`, `fin-flick` motion.

---

## 5. Bank 3 — Select-to-Summary Narrative Templates (`/summary` & `/share`)

Dynamic plain-English summary captions for Flow's signature **Select-to-Summary** card (`docs/design-system.md` Template C), explicitly answering **where** (categories/merchants), **what** (items/notes), and **when** (date span) in one crisp, human sentence.

### Template Tokens
| Token | Example Value | Source |
| --- | --- | --- |
| `{count}` | `4` | Selected transaction count |
| `{total}` | `$3,300.00` or `₱3,300.00` | Sum of selected amounts (`moneyFormat.ts`) |
| `{dateSpan}` | `Apr 12–14` or `Apr 14` | Formatted min–max date span (**When**) |
| `{categoryCount}` | `4` | Unique categories across selection |
| `{topCategory}` | `Construction` | Highest-total category (**Where**) |
| `{topCategories}` | `Construction, Food, and Transportation` | Natural-language top 2–3 categories (**Where**) |
| `{topSharePct}` | `30%` | Top category % of selection |
| `{topItem}` | `Hardware supply` | Largest item note/merchant (**What**) |
| `{primaryWallet}` | `Business Checking` | Dominant wallet used (**How**) |

### Narrative Template Bank

```ts
export type SummaryShape =
  | 'singleItem'
  | 'singleCategory'
  | 'multiCategoryBalanced'
  | 'multiCategoryLed'
  | 'mixedInflowOutflow'
  | 'privacyRatioOnly';

export const SUMMARY_TEMPLATES: Record<
  WorkspaceScope,
  Record<SummaryShape, readonly string[]>
> = {
  personal: {
    singleItem: [
      '{total} went to {topItem} ({topCategory}) on {dateSpan}.',
      'One clean receipt: {topItem} under {topCategory} for {total} on {dateSpan}.',
    ],
    singleCategory: [
      '{count} {topCategory} flows totaled {total} across {dateSpan}, led by {topItem}.',
      'All {count} selected logs went to {topCategory} ({total}) between {dateSpan}.',
    ],
    multiCategoryBalanced: [
      '{total} across {count} logs ({dateSpan}), spread evenly over {topCategories}.',
      'From {dateSpan}, {count} flows totaled {total} across {topCategories} and more.',
    ],
    multiCategoryLed: [
      '{total} across {count} logs ({dateSpan}) — {topCategory} led at {topSharePct}, anchored by {topItem}.',
      'Between {dateSpan}, {count} flows hit {total}, with {topCategory} carrying {topSharePct} of the total.',
    ],
    mixedInflowOutflow: [
      '{count} selected flows from {dateSpan} netted {total} across {categoryCount} categories.',
      'Inflows and spend across {dateSpan} settled to {total} over {count} logs.',
    ],
    privacyRatioOnly: [
      '{count} flows logged across {dateSpan} — {topCategory} led at {topSharePct} of this set.',
      'Clean snapshot for {dateSpan}: {count} entries led by {topCategory} ({topSharePct}).',
    ],
  },
  business: {
    singleItem: [
      'Business Ledger entry: {total} for {topItem} ({topCategory}) on {dateSpan}.',
      '{topItem} ({topCategory}) recorded at {total} on {dateSpan} via {primaryWallet}.',
    ],
    singleCategory: [
      '{count} {topCategory} outlays totaled {total} ({dateSpan}), largest item {topItem}.',
      'Business {topCategory} summary: {total} across {count} items from {dateSpan}.',
    ],
    multiCategoryBalanced: [
      '{count} operating logs totaled {total} ({dateSpan}) across {topCategories}.',
      'Project run ({dateSpan}): {total} across {count} items covering {topCategories}.',
    ],
    multiCategoryLed: [
      '{count} business logs totaled {total} ({dateSpan}); {topCategory} accounted for {topSharePct}, led by {topItem}.',
      'Operating summary ({dateSpan}): {total} over {count} entries, led by {topCategory} ({topSharePct}).',
    ],
    mixedInflowOutflow: [
      '{count} business entries ({dateSpan}) netted {total} across {categoryCount} categories.',
      'Business activity from {dateSpan} closed at {total} net across {count} records.',
    ],
    privacyRatioOnly: [
      '{count} business logs ({dateSpan}) summarized cleanly — {topCategory} at {topSharePct} share.',
      'Operating mix for {dateSpan}: {count} records led by {topCategory} ({topSharePct}).',
    ],
  },
};

export const SUMMARY_FOOTER_QUOTES: Record<WorkspaceScope, readonly string[]> = {
  personal: [
    'Selected, totaled, and ready to keep or share.',
    'Where, what, and when — all on one calm card.',
    'Tidy snapshot. Zero spreadsheet wrestling required.',
  ],
  business: [
    'Clean business breakdown — ready for clients, partners, or archives.',
    'Itemized and totaled cleanly from the Business Ledger.',
    'Four seconds to bundle, crystal-clear to share.',
  ],
};
```

### Rendered Example (User's Real Scenario)
Input selection: **Construction `1,000`** (*Hardware supply*, Apr 12) + **Food `1,000`** (*Team lunch*, Apr 13) + **Transportation `1,000`** (*Site van rental*, Apr 13) + **Gas `300`** (*Fuel refill*, Apr 14) → Total `3,300.00`, `multiCategoryBalanced`:
- **Personal Mode output:** *"3,300.00 across 4 logs (Apr 12–14), spread evenly over Construction, Food, and Transportation."*
- **Business Mode output:** *"Project run (Apr 12–14): 3,300.00 across 4 items covering Construction, Food, and Transportation."*
- **Privacy `% Only` output:** *"4 business logs (Apr 12–14) summarized cleanly — Construction at 30% share."*

---

## 6. Bank 4 — Budget Guard (`coach-blazer`) & Milestone (`celebration-tux`) Micro-Copy

### Budget Guards — Flow Coach Blazer (Zero-Guilt Water Levels)
Always lead with **remaining headroom or calm next pacing**, never shame.

```ts
export type GuardBand = 'calm' | 'cozy' | 'nearBrim' | 'overBrim';
// calm: 0–69% | cozy: 70–89% | nearBrim: 90–99% | overBrim: >= 100%

export const BUDGET_GUARD_COPY = {
  personal: {
    calm: [
      '{category} is cruising at {pct}% — {remaining} still open.',
      'Plenty of breathing room in {category}: {remaining} left for {daysLeft} days.',
      'Smooth tide on {category}. Right on pace.',
    ],
    cozy: [
      '{category} is getting cozy at {pct}% — about {dailyPace}/day keeps it smooth.',
      '{remaining} left in {category} with {daysLeft} days to go. Steady glide.',
      'Warm water in {category} ({pct}%). Small swaps go a long way this week.',
    ],
    nearBrim: [
      '{category} is right near the brim ({remaining} left). Coast gently from here.',
      'Almost full on {category} at {pct}% — want to borrow a slice from another guard?',
      '{remaining} left in {category}. One quiet stretch finishes the period smooth.',
    ],
    overBrim: [
      '{category} tipped {overAmount} over its pool. Want to rebalance from a roomy guard?',
      'Over the brim in {category} by {overAmount} — zero stress, easy to adjust next week.',
      '{category} ran {overAmount} past its mark. Slide a little headroom over if you like.',
    ],
    rebalanceOffer: 'Glide {amount} from {sourceCategory} to keep {category} calm?',
    rebalanceDone: 'Rebalanced smoothly. Both pools are back on an even keel.',
  },
  business: {
    calm: [
      '{category} budget steady at {pct}% — {remaining} remaining this cycle.',
      'Operating headroom intact on {category}: {remaining} open.',
    ],
    cozy: [
      '{category} allocation reached {pct}% with {daysLeft} days left ({dailyPace}/day pace).',
      '{remaining} remaining in {category} — worth keeping an eye on upcoming runs.',
    ],
    nearBrim: [
      '{category} cap is at {pct}% ({remaining} open). Review pending costs before closing.',
      'Nearing the {category} limit — {remaining} left before reallocation.',
    ],
    overBrim: [
      '{category} is {overAmount} above target cap. Reallocate headroom or update the limit.',
      'Variance noted: {category} sits {overAmount} over cap for this period.',
    ],
    rebalanceOffer: 'Reallocate {amount} from {sourceCategory} to cover {category}?',
    rebalanceDone: 'Allocation updated cleanly across Business Guards.',
  },
} as const;
```

### Milestones & Shareable Wins — Celebration Tuxedo
Joyful, composed, and proud — built to look iconic inside `/goals` toasts and `/share` cards.

```ts
export const MILESTONE_COPY = {
  potQuarter: {
    25: [
      'Quarter of the way to {potName} — momentum started.',
      '25% in {potName}. First milestone on the board.',
    ],
    50: [
      'Halfway to {potName}! Tuxedo weather already.',
      '50% funded on {potName} — the second half flies faster.',
    ],
    75: [
      '75% to {potName}. Only {remaining} left to the finish.',
      'Three-quarters full on {potName} — looking unmistakably sharp.',
    ],
    100: [
      '{potName} hit 100%! Gold lapel pin earned.',
      'Goal pot topped off — {potName} is officially funded.',
    ],
  },
  streak: {
    3: 'Three calm days in a row. Steady rhythm feels good.',
    7: 'Full week logged without stress. Tailored discipline.',
    14: '14 days in sync — your ledger practically runs itself.',
    30: '30-day calm flow. That is quiet mastery.',
    graceDayUsed: 'Calm Current Freeze held your streak — everyone takes a breather.',
  },
  shareCardCaptions: {
    weeklyPersonal: [
      'Smooth currents all week. Every flow accounted for.',
      'Calm pace, clear wallets, zero spreadsheet stress.',
      'Saved {savedPct}% this week — tailored fit.',
      'Go with the FLOW.',
    ],
    weeklyBusiness: [
      'Clean books, clear margins, zero personal overlap.',
      'Operating ledger squared away for the week.',
      'Every project cost tracked to the penny.',
    ],
    goalWin: [
      'Funded {potName} one calm flow at a time.',
      'Tuxedo weather: {potName} reached 100%.',
      'Quiet consistency beats frantic sprints.',
    ],
    streakCard: [
      '{streakDays} calm days logged — zero guilt, full clarity.',
      'Steady daily check-ins, calm weekly balance.',
    ],
  },
} as const;
```

---

## 7. Bank 5 — Suit Switcher & App Icon Picker Bios

Used on `/mascot` (Suit Wardrobe & Outfit Mode), `/settings` (App Icon Picker), and `/summary` / `/share` (1-tap card outfit switcher). Grounded directly in the exact visual details of the 4 artworks in `public/mascots/`.

```ts
export interface SuitProfile {
  id: SuitId;
  designSystemAlias: string;
  name: string;
  shortLabel: string;
  assetPath: string;
  isDefault: boolean;
  badge: string;
  tagline: string;
  bio: string;
  equipLine: string;
  iconSetLine: string;
  autoTailorRole: string;
}

export const SUIT_CATALOG: readonly SuitProfile[] = [
  {
    id: 'coach-blazer',
    designSystemAlias: 'coach-camel',
    name: 'Flow Coach Blazer',
    shortLabel: 'Coach Blazer',
    assetPath: '/mascots/flow-coach-blazer.jpg',
    isDefault: true,
    badge: 'Default icon',
    tagline: 'Warm camel blazer & mini wallet',
    bio: 'Tailored in cozy camel wool with a crisp slate-navy tie and a stitched mini bifold wallet tucked safely in both fins. Your everyday wallet guardian for calm pacing and zero-guilt nudges.',
    equipLine: 'Mini wallet gripped and ready — let us keep your pace calm.',
    iconSetLine: 'Coach Blazer set as your app icon. Classic wallet-companion energy.',
    autoTailorRole: 'Default on Home, Quick-Log expenses, Wallets, and Flow Guards.',
  },
  {
    id: 'ceo-suit',
    designSystemAlias: 'ceo-navy',
    name: 'Classic Slate-Navy CEO Suit',
    shortLabel: 'CEO Suit',
    assetPath: '/mascots/flow-ceo-suit.jpg',
    isDefault: false,
    badge: 'Executive calm',
    tagline: 'Crisp navy lapels & waving fin',
    bio: 'Notched slate-navy blazer, deep silk tie, one relaxed waving fin, and five buoyant aqua bubbles. Effortlessly composed for steady streaks, smooth transfers, and Business Mode.',
    equipLine: 'Lapels pressed and fins steady — smooth currents ahead.',
    iconSetLine: 'CEO Suit set as your app icon. Tailored and unbothered.',
    autoTailorRole: 'Business Mode Home, wallet transfers, and calm multi-day streaks.',
  },
  {
    id: 'celebration-tux',
    designSystemAlias: 'tuxedo-midnight',
    name: 'Midnight Celebration Tuxedo',
    shortLabel: 'Celebration Tux',
    assetPath: '/mascots/flow-celebration-tux.jpg',
    isDefault: false,
    badge: 'Milestone ready',
    tagline: 'Midnight bow tie & floating gold coins',
    bio: 'Deep midnight-navy tuxedo, crisp bow tie, gleaming gold lapel pin, and both fins raised high amid floating gold coins. Dressed strictly for paydays, funded pots, and quiet wins worth framing.',
    equipLine: 'Bow tie centered — every day deserves a little black-tie optimism.',
    iconSetLine: 'Celebration Tuxedo set as your app icon. Payday energy on your home screen.',
    autoTailorRole: 'Income & payday logs, Savings Pot milestones, and celebration share cards.',
  },
  {
    id: 'analyst-suit',
    designSystemAlias: 'analyst-pinstripe',
    name: 'Charcoal Pinstripe Analyst Suit',
    shortLabel: 'Analyst Suit',
    assetPath: '/mascots/flow-analyst-suit.jpg',
    isDefault: false,
    badge: 'Insights sharp',
    tagline: 'Gold spectacles & brass loupe',
    bio: 'Sharp charcoal pinstripes, deep teal tie, oversized brushed-gold spectacles, and a matching brass magnifying glass. Turns spending patterns and selected logs into plain-English clarity.',
    equipLine: 'Spectacles polished — let us see where the current actually flows.',
    iconSetLine: 'Analyst Suit set as your app icon. Sharp eyes on every ledger.',
    autoTailorRole: 'Spending Insights, receipt pattern notes, and Business summaries.',
  },
];
```

---

## 8. Drop-In Pure Selector Helpers (`src/core/mascotCopy.ts`)

Pure functions requiring zero React or DOM imports — ready to wire straight into `useFlowStore` and UI components:

```ts
export function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`
  );
}

export function pickFromPool(pool: readonly string[], seed: number, recent: string[] = []): string {
  if (pool.length === 0) return 'Go with the FLOW.';
  const start = Math.abs(seed) % pool.length;
  for (let offset = 0; offset < pool.length; offset++) {
    const candidate = pool[(start + offset) % pool.length];
    if (!recent.includes(candidate)) return candidate;
  }
  return pool[start];
}

export function matchCategoryVoice(categoryName: string): CategoryVoiceKey {
  const normalized = categoryName.trim().toLowerCase();
  for (const [key, keywords] of Object.entries(CATEGORY_KEYWORDS) as [
    Exclude<CategoryVoiceKey, 'default'>,
    string[],
  ][]) {
    if (keywords.some((kw) => normalized.includes(kw))) return key;
  }
  return 'default';
}

export function resolveQuickLogReaction(params: {
  workspace: WorkspaceScope;
  flowType: FlowType;
  amountEntered: boolean;
  categoryName?: string;
  fromWallet?: string;
  toWallet?: string;
  projectedGuardPct?: number;
  overAmountFormatted?: string;
  seed?: number;
}): MascotReaction {
  const seed = params.seed ?? 0;

  if (!params.amountEntered) {
    return {
      line: QUICK_LOG_COPY.idlePrompt[params.workspace],
      suggestedSuit: params.workspace === 'business' ? 'ceo-suit' : 'coach-blazer',
      motion: 'perk',
      bubbles: 2,
      ringTone: 'rule',
    };
  }

  if (params.flowType === 'income') {
    return {
      line: pickFromPool(QUICK_LOG_COPY.income[params.workspace], seed),
      suggestedSuit: 'celebration-tux',
      motion: 'hop',
      bubbles: 4,
      ringTone: 'income',
    };
  }

  if (params.flowType === 'transfer') {
    const raw = pickFromPool(QUICK_LOG_COPY.transfer[params.workspace], seed);
    return {
      line: interpolate(raw, {
        fromWallet: params.fromWallet ?? 'source wallet',
        toWallet: params.toWallet ?? 'destination wallet',
      }),
      suggestedSuit: 'ceo-suit',
      motion: 'fin-flick',
      bubbles: 3,
      ringTone: 'aqua',
    };
  }

  // Expense: check live Flow Guard threshold preview first
  if (params.projectedGuardPct !== undefined && params.projectedGuardPct >= 100) {
    return {
      line: interpolate(QUICK_LOG_COPY.liveGuardPreview.crossing[params.workspace], {
        category: params.categoryName ?? 'this category',
        overAmount: params.overAmountFormatted ?? 'a little',
      }),
      suggestedSuit: 'coach-blazer',
      motion: 'tilt',
      bubbles: 2,
      ringTone: 'caution',
    };
  }
  if (params.projectedGuardPct !== undefined && params.projectedGuardPct >= 80) {
    return {
      line: interpolate(QUICK_LOG_COPY.liveGuardPreview.approaching[params.workspace], {
        category: params.categoryName ?? 'this category',
        pct: Math.round(params.projectedGuardPct),
      }),
      suggestedSuit: 'coach-blazer',
      motion: 'tilt',
      bubbles: 2,
      ringTone: 'caution',
    };
  }

  // Expense: match custom category keyword
  const voiceKey = params.categoryName ? matchCategoryVoice(params.categoryName) : 'default';
  const pool = QUICK_LOG_COPY.expenseByCategory[voiceKey][params.workspace];
  return {
    line: interpolate(pickFromPool(pool, seed), {
      category: params.categoryName ?? 'Expense',
    }),
    suggestedSuit: 'coach-blazer',
    motion: 'perk',
    bubbles: 2,
    ringTone: 'rule',
  };
}

export function formatSelectionSummaryNarrative(params: {
  workspace: WorkspaceScope;
  count: number;
  categoryCount: number;
  totalFormatted: string;
  dateSpan: string;
  topCategory: string;
  topCategories: string;
  topSharePct: number;
  topItem: string;
  primaryWallet: string;
  hasMixedTypes: boolean;
  privacyMode: boolean;
  seed?: number;
}): string {
  const shape: SummaryShape = params.privacyMode
    ? 'privacyRatioOnly'
    : params.count === 1
      ? 'singleItem'
      : params.hasMixedTypes
        ? 'mixedInflowOutflow'
        : params.categoryCount === 1
          ? 'singleCategory'
          : params.topSharePct >= 45
            ? 'multiCategoryLed'
            : 'multiCategoryBalanced';

  const template = pickFromPool(SUMMARY_TEMPLATES[params.workspace][shape], params.seed ?? 0);
  return interpolate(template, {
    count: params.count,
    categoryCount: params.categoryCount,
    total: params.totalFormatted,
    dateSpan: params.dateSpan,
    topCategory: params.topCategory,
    topCategories: params.topCategories,
    topSharePct: `${Math.round(params.topSharePct)}%`,
    topItem: params.topItem,
    primaryWallet: params.primaryWallet,
  });
}
```
