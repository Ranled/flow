import type { SuitId, TideStatus, TransactionType, WorkspaceScope } from './types';
import type { GoalMilestone } from './goals';

export const BOOP_LINES = {
  personal: [
    'Wallet checked and currents look steady today.',
    'Blazer pressed, balances tidy, pace staying calm.',
    'Every logged flow buys a little quiet clarity.',
    'Three seconds to log, zero guesswork later.',
    'Small daily habits keep the whole month smooth.',
    'Pocket check complete. Everything is accounted for.',
  ],
  business: [
    'Business ledger stays isolated and clean for the next run.',
    'Operating accounts synced while personal funds stay untouched.',
    'Clean paper trails make month-end reviews effortless.',
    'Select any project logs anytime for a shareable summary.',
    'Steady operating current with every receipt in place.',
    'Books look sharp and ready for the next billing cycle.',
  ],
  privacy: [
    'Amounts stay frosted behind glass for quiet viewing.',
    'Totals are tucked away while your layout stays sharp.',
    'Private view is active. Your numbers stay between us.',
  ],
  bySuit: {
    '3d-coach': [
      'Balanced currents and tidy ledgers from edge to edge.',
      'Checking your daily tide with zero noise and clear totals.',
    ],
    '3d-peeking': [
      'Just peeking over the ledger rim to keep your pace steady.',
      'Quiet lookout on duty while your wallets stay neatly sorted.',
    ],
    '3d-happy': [
      'Smooth high tide today. Ready for the next milestone.',
      'Fresh inflows and funded pots always brighten the ledger.',
    ],
    '3d-focused': [
      'Tracing category shares and daily flow patterns cleanly.',
      'Curious about trends, never judgmental about the numbers.',
    ],
    'coach-blazer': [
      'Holding the pocket wallet steady for a calm week.',
      'Camel blazer on duty. Easy pace wins the month.',
    ],
    'ceo-suit': [
      'Slate-navy tailored and steady across every wallet.',
      'Clean books, clear balances, executive calm.',
    ],
    'celebration-tux': [
      'Bow tie straight and ready for the next milestone.',
      'Gold lapel pin polished for funded goals and paydays.',
    ],
    'analyst-suit': [
      'Gold spectacles on, tracing where your money moved.',
      'Curious about patterns, never judgmental about numbers.',
    ],
  } satisfies Record<SuitId, readonly string[]>,
} as const;

export function getBoopLine(
  workspace: WorkspaceScope,
  suitId: SuitId,
  boopCount: number,
  privacyActive = false,
): string {
  const index = Math.abs(boopCount);
  if (privacyActive) {
    return BOOP_LINES.privacy[index % BOOP_LINES.privacy.length];
  }
  if (index > 0 && index % 3 === 0) {
    const suitPool = BOOP_LINES.bySuit[suitId] ?? BOOP_LINES.bySuit['3d-coach'];
    return suitPool[Math.floor(index / 3) % suitPool.length];
  }
  const pool = BOOP_LINES[workspace];
  return pool[index % pool.length];
}

type CategoryVoice =
  | 'construction'
  | 'food'
  | 'transportation'
  | 'gas'
  | 'materials'
  | 'logistics'
  | 'coffee'
  | 'bills'
  | 'savings'
  | 'default';

const CATEGORY_KEYWORDS: Record<Exclude<CategoryVoice, 'default'>, readonly string[]> = {
  construction: ['construction', 'build', 'hardware', 'cement', 'contractor', 'site', 'repair'],
  coffee: ['coffee', 'cafe', 'matcha', 'latte', 'tea'],
  food: ['food', 'dining', 'lunch', 'dinner', 'breakfast', 'grocer', 'meal', 'catering'],
  transportation: ['transport', 'transit', 'grab', 'commute', 'van', 'fare', 'toll', 'parking'],
  gas: ['gas', 'fuel', 'petrol', 'diesel', 'shell', 'petron'],
  materials: ['material', 'supplies', 'timber', 'inventory', 'equipment', 'tools'],
  logistics: ['logistics', 'freight', 'delivery', 'courier', 'shipping'],
  bills: ['bill', 'utility', 'electric', 'water', 'internet', 'rent', 'fiber'],
  savings: ['saving', 'reserve', 'vault', 'pot', 'fund'],
};

function matchCategoryVoice(categoryName: string): CategoryVoice {
  const normalized = categoryName.trim().toLowerCase();
  const entries = Object.entries(CATEGORY_KEYWORDS) as Array<
    [Exclude<CategoryVoice, 'default'>, readonly string[]]
  >;
  for (const [voice, keywords] of entries) {
    if (keywords.some((keyword) => normalized.includes(keyword))) {
      return voice;
    }
  }
  return 'default';
}

const QUICK_LOG_EXPENSE: Record<CategoryVoice, Record<WorkspaceScope, string>> = {
  construction: {
    personal: 'Home build entry noted so project totals stay clear.',
    business: 'Construction cost tagged cleanly for project recaps.',
  },
  food: {
    personal: 'Good meal, clean record. No guilt at this table.',
    business: 'Crew or client meal recorded cleanly in business ledger.',
  },
  coffee: {
    personal: 'Coffee break logged cleanly. Enjoy the quiet pause.',
    business: 'Coffee meeting noted cleanly under operating expenses.',
  },
  transportation: {
    personal: 'Ride recorded so your weekly movement stays visible.',
    business: 'Fleet and transport cost captured for job summaries.',
  },
  gas: {
    personal: 'Fuel stop sealed in three seconds. Back on the road.',
    business: 'Fleet fuel outlay recorded to the business ledger.',
  },
  materials: {
    personal: 'Supplies noted so nothing gets lost between errands.',
    business: 'Materials logged cleanly and ready for project costing.',
  },
  logistics: {
    personal: 'Delivery entry recorded cleanly in your timeline.',
    business: 'Logistics run captured cleanly for operating totals.',
  },
  bills: {
    personal: 'Essentials handled and logged neatly for the month.',
    business: 'Recurring operating overhead recorded on schedule.',
  },
  savings: {
    personal: 'Setting money aside builds quiet breathing room.',
    business: 'Reserve allocation recorded cleanly on the books.',
  },
  default: {
    personal: 'Logged under {category} with balances updated cleanly.',
    business: '{category} outlay queued cleanly on the business ledger.',
  },
};

export function resolveQuickLogReaction(
  type: TransactionType,
  categoryName: string,
  workspace: WorkspaceScope,
): string {
  const cleanCategory = categoryName.trim() || 'this category';

  if (type === 'income') {
    return workspace === 'business'
      ? 'Client inflow ready for the business ledger. Tuxedo weather.'
      : 'Fresh inflow ready to log. Smooth high tide today.';
  }

  if (type === 'transfer') {
    return workspace === 'business'
      ? 'Internal business transfer keeps operating net unchanged.'
      : 'Moving between pockets keeps your total balance steady.';
  }

  const voice = matchCategoryVoice(cleanCategory);
  return QUICK_LOG_EXPENSE[voice][workspace].replace('{category}', cleanCategory);
}

export function getGuardNote(
  status: TideStatus,
  categoryName: string,
  workspace: WorkspaceScope = 'personal',
): string {
  const name = categoryName.trim() || 'This category';

  if (workspace === 'business') {
    switch (status) {
      case 'calm':
        return `${name} allocation is steady with comfortable operating headroom.`;
      case 'cozy':
        return `${name} allocation is warming up. Keep upcoming costs in view.`;
      case 'near-brim':
        return `${name} cap is nearly full. Review pending costs before closing.`;
      case 'over-brim':
        return `${name} sits above its target cap. Rebalance or adjust anytime.`;
    }
  }

  switch (status) {
    case 'calm':
      return `${name} is cruising smoothly with plenty of breathing room.`;
    case 'cozy':
      return `${name} is getting cozy. A steady pace keeps the month calm.`;
    case 'near-brim':
      return `${name} is near the brim. Coast gently through the rest of the cycle.`;
    case 'over-brim':
      return `${name} tipped past its mark. No stress, adjust whenever you like.`;
  }
}

export function getGoalNote(milestone: GoalMilestone, goalName: string): string {
  const name = goalName.trim() || 'This pot';

  switch (milestone) {
    case 0:
      return `${name} is open and ready for your first calm top-up.`;
    case 25:
      return `Quarter of the way to ${name}. Quiet momentum started.`;
    case 50:
      return `Halfway to ${name}. The second half usually moves smoothly.`;
    case 75:
      return `Three-quarters funded on ${name}. The finish line is in sight.`;
    case 100:
      return `${name} reached 100%. Gold lapel pin earned.`;
  }
}
