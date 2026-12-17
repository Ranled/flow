import { CURRENCIES, SUIT_CATALOG } from './constants';
import { formatShortDate, formatTimeShort, toLocalDateKey } from './dateUtils';
import { normalizeSnapshot } from './seedData';
import type {
  Category,
  CurrencyCode,
  CustomSummary,
  FlowSnapshot,
  SuitId,
  Transaction,
  Wallet,
} from './types';

function escapeCsvCell(value: string, formulaSafe = true): string {
  let sanitized = value;
  if (formulaSafe && /^[=+\-@\t\r]/.test(sanitized)) {
    sanitized = `'${sanitized}`;
  }
  if (/[",\r\n]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

function formatNumericAmount(amountMinor: number, currency: CurrencyCode, signed = false): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES.PHP;
  const safe = Number.isFinite(amountMinor) ? Math.round(amountMinor) : 0;
  if (cfg.decimals === 0) {
    return String(signed ? safe : Math.abs(safe));
  }
  const value = (signed ? safe : Math.abs(safe)) / 10 ** cfg.decimals;
  return value.toFixed(cfg.decimals);
}

export function exportLedgerCsv(
  transactions: Transaction[],
  categories: Category[],
  wallets: Wallet[],
  currency: CurrencyCode,
): string {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const walletMap = new Map(wallets.map((w) => [w.id, w.name]));

  const header = [
    'Date',
    'Time',
    'Workspace',
    'Serial',
    'Type',
    'Category',
    'Merchant',
    'Note',
    'Wallet',
    'To Wallet',
    'Amount',
    'Currency',
  ];

  const rows = [header.join(',')];

  for (const tx of transactions) {
    const signedMinor = tx.type === 'expense' ? -tx.amountMinor : tx.amountMinor;
    const cols = [
      escapeCsvCell(toLocalDateKey(tx.timestamp), false),
      escapeCsvCell(formatTimeShort(tx.timestamp), false),
      escapeCsvCell(tx.workspace),
      escapeCsvCell(tx.serialCode),
      escapeCsvCell(tx.type),
      escapeCsvCell(categoryMap.get(tx.categoryId) ?? 'Uncategorized'),
      escapeCsvCell(tx.merchant),
      escapeCsvCell(tx.note),
      escapeCsvCell(walletMap.get(tx.walletId) ?? 'Wallet'),
      escapeCsvCell(tx.toWalletId ? (walletMap.get(tx.toWalletId) ?? 'Wallet') : ''),
      escapeCsvCell(formatNumericAmount(signedMinor, currency, true), false),
      escapeCsvCell(currency, false),
    ];
    rows.push(cols.join(','));
  }

  return rows.join('\n');
}

export function exportSummaryCsv(
  summary: CustomSummary,
  categories: Category[],
  wallets: Wallet[],
  currency: CurrencyCode,
): string {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const walletMap = new Map(wallets.map((w) => [w.id, w.name]));

  const lines: string[] = [
    ['Summary Title', escapeCsvCell(summary.title)].join(','),
    ['Workspace', escapeCsvCell(summary.workspace)].join(','),
    ['Date Span', escapeCsvCell(summary.dateSpanLabel)].join(','),
    ['Entries', String(summary.count)].join(','),
    ['Total Expense', formatNumericAmount(summary.totalExpenseMinor, currency)].join(','),
    ['Total Income', formatNumericAmount(summary.totalIncomeMinor, currency)].join(','),
    ['Total Transfer', formatNumericAmount(summary.totalTransferMinor, currency)].join(','),
    ['Net', formatNumericAmount(summary.netMinor, currency, true)].join(','),
    ['Currency', currency].join(','),
    '',
    ['Category', 'Entries', 'Share %', 'Total'].join(','),
  ];

  for (const row of summary.byCategory) {
    lines.push(
      [
        escapeCsvCell(row.name),
        String(row.count),
        String(row.percentage),
        formatNumericAmount(row.totalMinor, currency),
      ].join(','),
    );
  }

  lines.push('');
  lines.push(['Date', 'Time', 'Category', 'Merchant', 'Note', 'Wallet', 'Type', 'Amount'].join(','));

  for (const tx of summary.items) {
    const signedMinor = tx.type === 'expense' ? -tx.amountMinor : tx.amountMinor;
    lines.push(
      [
        escapeCsvCell(formatShortDate(tx.timestamp), false),
        escapeCsvCell(formatTimeShort(tx.timestamp), false),
        escapeCsvCell(categoryMap.get(tx.categoryId) ?? 'Uncategorized'),
        escapeCsvCell(tx.merchant),
        escapeCsvCell(tx.note),
        escapeCsvCell(walletMap.get(tx.walletId) ?? 'Wallet'),
        escapeCsvCell(tx.type),
        escapeCsvCell(formatNumericAmount(signedMinor, currency, true), false),
      ].join(','),
    );
  }

  return lines.join('\n');
}

export function serializeBackupJson(snapshot: FlowSnapshot): string {
  return JSON.stringify(snapshot, null, 2);
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWorkspace(value: unknown): value is FlowSnapshot['activeWorkspace'] {
  return value === 'personal' || value === 'business';
}

function isSuitId(value: unknown): value is SuitId {
  return typeof value === 'string' && value in SUIT_CATALOG;
}

function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && value in CURRENCIES;
}

function hasScopedEntityShape(item: unknown): boolean {
  return (
    isObjectRecord(item) &&
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    isWorkspace(item.workspace)
  );
}

export function parseBackupJson(raw: string): FlowSnapshot | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isObjectRecord(parsed)) return null;
    if (parsed.version !== 1) return null;
    if (!isWorkspace(parsed.activeWorkspace)) return null;

    const prefs = parsed.preferences;
    if (!isObjectRecord(prefs)) return null;
    if (!isCurrencyCode(prefs.currency)) return null;
    if (
      prefs.theme !== 'default' &&
      prefs.theme !== 'monochrome' &&
      prefs.theme !== 'light' &&
      prefs.theme !== 'dark'
    ) {
      return null;
    }
    if (typeof prefs.privacyEnabled !== 'boolean') return null;
    if (prefs.privacyStyle !== 'blur' && prefs.privacyStyle !== 'dots') return null;
    if (typeof prefs.onboarded !== 'boolean') return null;
    if (typeof prefs.demoMode !== 'boolean') return null;

    const mascot = parsed.mascotPrefs;
    if (!isObjectRecord(mascot)) return null;
    if (!isSuitId(mascot.defaultSuitId)) return null;
    if (!isSuitId(mascot.appIconId)) return null;
    if (typeof mascot.autoTailor !== 'boolean') return null;
    if (typeof mascot.boopCount !== 'number' || !Number.isFinite(mascot.boopCount)) return null;

    if (
      !Array.isArray(parsed.wallets) ||
      !Array.isArray(parsed.categories) ||
      !Array.isArray(parsed.transactions) ||
      !Array.isArray(parsed.guards) ||
      !Array.isArray(parsed.goals)
    ) {
      return null;
    }

    if (
      !parsed.wallets.every(hasScopedEntityShape) ||
      !parsed.categories.every(hasScopedEntityShape) ||
      !parsed.transactions.every(hasScopedEntityShape) ||
      !parsed.guards.every(hasScopedEntityShape) ||
      !parsed.goals.every(hasScopedEntityShape)
    ) {
      return null;
    }

    return normalizeSnapshot(parsed as unknown as FlowSnapshot);
  } catch {
    return null;
  }
}
