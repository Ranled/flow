import { Check, Palette, Shirt } from 'lucide-react';
import { webHaptics } from '../../adapters/web/webHaptics';
import {
  FISH_COLOR_CATALOG,
  FISH_COLOR_LIST,
  SUIT_COLOR_CATALOG,
  SUIT_COLOR_LIST,
} from '../../core/constants';
import type { FishColorId, SuitColorId } from '../../core/types';
import styles from './FlowCustomizerControls.module.css';

export interface FlowCustomizerControlsProps {
  fishColor: FishColorId;
  suitColor: SuitColorId;
  onSelectFishColor: (color: FishColorId) => void;
  onSelectSuitColor: (color: SuitColorId) => void;
  compact?: boolean;
}

export function FlowCustomizerControls({
  fishColor,
  suitColor,
  onSelectFishColor,
  onSelectSuitColor,
  compact = false,
}: FlowCustomizerControlsProps) {
  const activeFish = FISH_COLOR_CATALOG[fishColor] ?? FISH_COLOR_CATALOG.orange;
  const activeSuit = SUIT_COLOR_CATALOG[suitColor] ?? SUIT_COLOR_CATALOG.brown;

  return (
    <div
      className={[styles.root, compact ? styles.compact : ''].filter(Boolean).join(' ')}
    >
      {/* Fish Coat Palette (5 options) */}
      <div className={styles.group}>
        <div className={styles.groupHeader}>
          <span className={styles.groupTitleRow}>
            <Palette size={13} strokeWidth={1.7} className={styles.groupIcon} aria-hidden="true" />
            <span className={styles.groupTitle}>Fish coat</span>
          </span>
          <span className={styles.groupSelectedValue}>
            {activeFish.label}
            {activeFish.isDefault ? ' · Default' : ''}
          </span>
        </div>

        <div
          className={styles.fishGrid}
          role="radiogroup"
          aria-label="Choose your Flow fish color"
        >
          {FISH_COLOR_LIST.map((item) => {
            const active = fishColor === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`${item.label} fish${item.isDefault ? ' (Default)' : ''}`}
                className={[styles.fishPill, active ? styles.fishPillActive : '']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => {
                  webHaptics.light();
                  onSelectFishColor(item.id);
                }}
              >
                <span
                  className={styles.fishOrb}
                  style={{
                    background: `radial-gradient(circle at 32% 28%, ${item.swatchSecondary} 0%, ${item.swatchPrimary} 66%, ${item.swatchPrimary} 100%)`,
                  }}
                  aria-hidden="true"
                >
                  {active ? (
                    <span className={styles.orbCheck}>
                      <Check size={11} strokeWidth={2.5} />
                    </span>
                  ) : null}
                </span>
                <span className={styles.fishLabel}>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tailored Suit Palette (4 options) */}
      <div className={styles.group}>
        <div className={styles.groupHeader}>
          <span className={styles.groupTitleRow}>
            <Shirt size={13} strokeWidth={1.7} className={styles.groupIcon} aria-hidden="true" />
            <span className={styles.groupTitle}>Tailored suit</span>
          </span>
          <span className={styles.groupSelectedValue}>{activeSuit.label}</span>
        </div>

        <div
          className={styles.suitGrid}
          role="radiogroup"
          aria-label="Choose your Flow suit color"
        >
          {SUIT_COLOR_LIST.map((suit) => {
            const active = suitColor === suit.id;
            const shortLabel = suit.label.replace(/\s+Suit$/i, '');
            return (
              <button
                key={suit.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={suit.label}
                className={[styles.suitCard, active ? styles.suitCardActive : '']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => {
                  webHaptics.light();
                  onSelectSuitColor(suit.id);
                }}
              >
                <span
                  className={styles.suitSwatch}
                  style={{
                    background: `linear-gradient(135deg, ${suit.fabricHex} 0%, ${suit.lapelHex} 100%)`,
                  }}
                  aria-hidden="true"
                >
                  <span className={styles.suitCollarV} />
                  <span
                    className={styles.suitTieDot}
                    style={{ backgroundColor: suit.tieHex }}
                  />
                </span>
                <span className={styles.suitText}>
                  <span className={styles.suitLabel}>{shortLabel}</span>
                  {!compact ? <span className={styles.suitTag}>{suit.tagline}</span> : null}
                </span>
                {active ? (
                  <span className={styles.suitCheck} aria-hidden="true">
                    <Check size={12} strokeWidth={2.3} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
