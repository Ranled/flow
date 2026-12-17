import type { CategorySwatch, CurrencyCode, SuitId } from './types';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  decimals: number;
  locale: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  PHP: { code: 'PHP', symbol: '₱', name: 'Philippine Peso', decimals: 2, locale: 'en-PH' },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2, locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2, locale: 'de-DE' },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimals: 0, locale: 'ja-JP' },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', decimals: 2, locale: 'en-SG' },
};

export const DEFAULT_CURRENCY: CurrencyCode = 'PHP';

export const DEFAULT_SUIT_ID: SuitId = '3d-coach';

export interface SuitMeta {
  id: SuitId;
  name: string;
  shortName: string;
  role: string;
  bio: string;
  imageUrl: string;
}

export const SUIT_CATALOG: Record<SuitId, SuitMeta> = {
  '3d-coach': {
    id: '3d-coach',
    name: '3D Flow Coach',
    shortName: '3D Coach',
    role: '3D plush default companion',
    bio: 'Soft translucent 3D Flow drop in calm studio light. Everyday companion and default app icon across personal and business ledgers.',
    imageUrl: '/mascots/flow-3d-coach.png',
  },
  '3d-peeking': {
    id: '3d-peeking',
    name: '3D Peeking Flow',
    shortName: 'Peeking Flow',
    role: 'Alive card-rim companion',
    bio: 'Curious 3D plush Flow resting on the top rim of your ledger card, watching daily balances stay steady.',
    imageUrl: '/mascots/flow-3d-peeking.png',
  },
  '3d-happy': {
    id: '3d-happy',
    name: '3D Happy Flow',
    shortName: '3D Happy',
    role: 'Payday and milestone celebration',
    bio: 'Bright joyful 3D Flow celebrating client payments, paydays, and completed savings pots.',
    imageUrl: '/mascots/flow-3d-happy.png',
  },
  '3d-focused': {
    id: '3d-focused',
    name: '3D Focused Flow',
    shortName: '3D Focused',
    role: 'Statistics and summary analyst',
    bio: 'Attentive 3D Flow mapping category shares, spending patterns, and shareable summaries.',
    imageUrl: '/mascots/flow-3d-focused.png',
  },
  'coach-blazer': {
    id: 'coach-blazer',
    name: 'Flow Coach Blazer',
    shortName: 'Coach Blazer',
    role: 'Default companion and app icon',
    bio: 'Warm camel blazer with a pocket navy wallet. Calm everyday partner for daily ledgers and gentle budget checks.',
    imageUrl: '/mascots/flow-coach-blazer.jpg',
  },
  'ceo-suit': {
    id: 'ceo-suit',
    name: 'Classic CEO Suit',
    shortName: 'CEO Suit',
    role: 'Business mode and wallet desk',
    bio: 'Tailored slate-navy jacket and deep silk tie. Composed companion for business ledgers, accounts, and transfers.',
    imageUrl: '/mascots/flow-ceo-suit.jpg',
  },
  'celebration-tux': {
    id: 'celebration-tux',
    name: 'Celebration Tuxedo',
    shortName: 'Celebration Tux',
    role: 'Payday inflows and goal milestones',
    bio: 'Midnight tuxedo with satin lapels and gold pin. Marks client payments, paydays, and completed savings pots.',
    imageUrl: '/mascots/flow-celebration-tux.jpg',
  },
  'analyst-suit': {
    id: 'analyst-suit',
    name: 'Pinstripe Analyst Suit',
    shortName: 'Analyst Suit',
    role: 'Spending insights and summaries',
    bio: 'Charcoal pinstripe suit, gold-rimmed glasses, and brass lens. Maps where, when, and how your money moved.',
    imageUrl: '/mascots/flow-analyst-suit.jpg',
  },
};

export const SUIT_LIST: SuitMeta[] = [
  SUIT_CATALOG['3d-coach'],
  SUIT_CATALOG['3d-peeking'],
  SUIT_CATALOG['3d-happy'],
  SUIT_CATALOG['3d-focused'],
  SUIT_CATALOG['coach-blazer'],
  SUIT_CATALOG['ceo-suit'],
  SUIT_CATALOG['celebration-tux'],
  SUIT_CATALOG['analyst-suit'],
];

export const SWATCH_VARS: Record<CategorySwatch, string> = {
  terracotta: 'var(--swatch-terracotta)',
  ochre: 'var(--swatch-ochre)',
  sage: 'var(--swatch-sage)',
  aqua: 'var(--swatch-aqua)',
  slate: 'var(--swatch-slate)',
  brick: 'var(--swatch-brick)',
  stone: 'var(--swatch-stone)',
  indigo: 'var(--swatch-indigo)',
};

export const SWATCH_LIST: CategorySwatch[] = [
  'terracotta',
  'ochre',
  'sage',
  'aqua',
  'slate',
  'brick',
  'stone',
  'indigo',
];
