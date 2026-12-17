import { formatMoneyParts } from '../../core/moneyFormat';
import type { CurrencyCode, PrivacyStyle, TransactionType } from '../../core/types';
import { useFlowStore } from '../../state/useFlowStore';
import styles from './MoneyAmount.module.css';

export interface MoneyAmountProps {
  amountMinor: number;
  currency?: CurrencyCode;
  privacyEnabled?: boolean;
  privacyStyle?: PrivacyStyle;
  size?: 'sm' | 'md' | 'lg' | 'hero';
  signed?: TransactionType;
  mutedCents?: boolean;
  tone?: 'default' | 'positive' | 'negative' | 'muted';
  className?: string;
}

export function MoneyAmount({
  amountMinor,
  currency: currencyProp,
  privacyEnabled: privacyProp,
  privacyStyle: styleProp,
  size = 'md',
  signed,
  mutedCents,
  tone,
  className,
}: MoneyAmountProps) {
  const storeCurrency = useFlowStore((s) => s.snapshot.preferences.currency);
  const storePrivacy = useFlowStore((s) => s.snapshot.preferences.privacyEnabled);
  const storeStyle = useFlowStore((s) => s.snapshot.preferences.privacyStyle);

  const currency = currencyProp ?? storeCurrency;
  const privacyEnabled = privacyProp ?? storePrivacy;
  const privacyStyle = styleProp ?? storeStyle;

  const parts = formatMoneyParts(amountMinor, currency, { signed });
  const displaySign = parts.sign === '-' ? '\u2212' : parts.sign;
  const shouldMuteCents = mutedCents ?? (size === 'lg' || size === 'hero');

  let resolvedTone: 'default' | 'positive' | 'negative' | 'muted' = tone ?? 'default';
  if (!tone) {
    if (signed === 'income') {
      resolvedTone = 'positive';
    } else if (signed === 'transfer') {
      resolvedTone = 'muted';
    } else if (!signed && amountMinor < 0) {
      resolvedTone = 'negative';
    }
  }

  const toneClass =
    resolvedTone === 'positive'
      ? styles.tonePositive
      : resolvedTone === 'negative'
        ? styles.toneNegative
        : resolvedTone === 'muted'
          ? styles.toneMuted
          : '';

  const rootClasses = [styles.root, styles[size], toneClass, className]
    .filter(Boolean)
    .join(' ');

  if (privacyEnabled && privacyStyle === 'dots') {
    return (
      <span className={rootClasses} aria-label="Amount hidden">
        <span className={styles.symbol}>{parts.symbol}</span>
        <span className={styles.dots} aria-hidden="true">
          {' \u2022\u2022\u2022\u2022'}
        </span>
      </span>
    );
  }

  const isBlurred = privacyEnabled && privacyStyle === 'blur';

  return (
    <span
      className={[rootClasses, isBlurred ? styles.blurred : ''].filter(Boolean).join(' ')}
      aria-label={isBlurred ? 'Amount hidden' : undefined}
    >
      {displaySign ? <span className={styles.sign}>{displaySign}</span> : null}
      <span className={styles.symbol}>{parts.symbol}</span>
      <span>{parts.integer}</span>
      {parts.fraction ? (
        <span className={shouldMuteCents ? styles.fractionMuted : undefined}>
          {parts.fraction}
        </span>
      ) : null}
    </span>
  );
}
