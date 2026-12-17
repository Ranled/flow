import { CURRENCIES, DEFAULT_CURRENCY } from './constants';
import type { CurrencyCode, TransactionType } from './types';

export interface MoneyParts {
  sign: string;
  symbol: string;
  integer: string;
  fraction: string;
}

export interface FormatMoneyOptions {
  signed?: TransactionType;
  compact?: boolean;
  showPlus?: boolean;
}

function groupDigits(raw: string): string {
  return raw.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function resolveSign(
  safeMinor: number,
  opts?: { signed?: TransactionType; showPlus?: boolean },
): string {
  if (safeMinor === 0) {
    return '';
  }
  if (opts?.signed === 'income') {
    return '+';
  }
  if (opts?.signed === 'expense') {
    return '-';
  }
  if (opts?.signed === 'transfer') {
    return '⇄ ';
  }
  if (safeMinor < 0) {
    return '-';
  }
  if (opts?.showPlus && safeMinor > 0) {
    return '+';
  }
  return '';
}

function trimTrailingDotZero(value: string): string {
  return value.endsWith('.0') ? value.slice(0, -2) : value;
}

export function getCurrencySymbol(currency: CurrencyCode = DEFAULT_CURRENCY): string {
  return (CURRENCIES[currency] ?? CURRENCIES[DEFAULT_CURRENCY]).symbol;
}

export function formatMoneyParts(
  amountMinor: number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  opts?: { signed?: TransactionType; showPlus?: boolean },
): MoneyParts {
  const cfg = CURRENCIES[currency] ?? CURRENCIES[DEFAULT_CURRENCY];
  const safeMinor = Number.isFinite(amountMinor) ? Math.round(amountMinor) : 0;
  const sign = resolveSign(safeMinor, opts);
  const absMinor = Math.abs(safeMinor);

  if (cfg.decimals === 0) {
    return {
      sign,
      symbol: cfg.symbol,
      integer: groupDigits(String(absMinor)),
      fraction: '',
    };
  }

  const divisor = 10 ** cfg.decimals;
  const intPart = Math.floor(absMinor / divisor);
  const fracPart = absMinor % divisor;

  return {
    sign,
    symbol: cfg.symbol,
    integer: groupDigits(String(intPart)),
    fraction: `.${String(fracPart).padStart(cfg.decimals, '0')}`,
  };
}

export function formatMoney(
  amountMinor: number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  opts?: FormatMoneyOptions,
): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES[DEFAULT_CURRENCY];
  const safeMinor = Number.isFinite(amountMinor) ? Math.round(amountMinor) : 0;

  if (opts?.compact) {
    const sign = resolveSign(safeMinor, opts);
    const divisor = cfg.decimals === 0 ? 1 : 10 ** cfg.decimals;
    const major = Math.abs(safeMinor) / divisor;

    if (major >= 1_000_000_000) {
      return `${sign}${cfg.symbol}${trimTrailingDotZero((major / 1_000_000_000).toFixed(1))}B`;
    }
    if (major >= 1_000_000) {
      return `${sign}${cfg.symbol}${trimTrailingDotZero((major / 1_000_000).toFixed(1))}M`;
    }
    if (major >= 1_000) {
      return `${sign}${cfg.symbol}${trimTrailingDotZero((major / 1_000).toFixed(1))}K`;
    }
    const parts = formatMoneyParts(safeMinor, currency, opts);
    const compactFraction = parts.fraction === '.00' ? '' : parts.fraction;
    return `${parts.sign}${parts.symbol}${parts.integer}${compactFraction}`;
  }

  const parts = formatMoneyParts(safeMinor, currency, opts);
  return `${parts.sign}${parts.symbol}${parts.integer}${parts.fraction}`;
}

export function parseMajorToMinor(
  input: string | number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
): number {
  const cfg = CURRENCIES[currency] ?? CURRENCIES[DEFAULT_CURRENCY];
  const multiplier = cfg.decimals === 0 ? 1 : 10 ** cfg.decimals;

  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return 0;
    return Math.round(input * multiplier);
  }

  const trimmed = input.trim();
  if (!trimmed) return 0;

  const isNegative = trimmed.startsWith('-') || trimmed.startsWith('−');
  const cleaned = trimmed.replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;

  const firstDot = cleaned.indexOf('.');
  const intRaw = firstDot === -1 ? cleaned : cleaned.slice(0, firstDot);
  const fracRaw = firstDot === -1 ? '' : cleaned.slice(firstDot + 1).replace(/\./g, '');

  const intVal = intRaw ? Number.parseInt(intRaw, 10) : 0;
  if (!Number.isFinite(intVal)) return 0;

  if (cfg.decimals === 0) {
    return isNegative ? -intVal : intVal;
  }

  const paddedFrac = fracRaw.slice(0, cfg.decimals).padEnd(cfg.decimals, '0');
  const fracVal = Number.parseInt(paddedFrac || '0', 10) || 0;
  const minor = intVal * multiplier + fracVal;
  return isNegative ? -minor : minor;
}
