import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { DEFAULT_SUIT_ID, SUIT_CATALOG } from '../../core/constants';
import type { SuitId } from '../../core/types';
import { FlowPortrait } from './FlowPortrait';
import styles from './FlowCompanion.module.css';

export interface FlowCompanionProps {
  suitId?: SuitId;
  line: string;
  label?: string;
  onBoop?: () => void;
  onOpenWardrobe?: () => void;
  compact?: boolean;
  className?: string;
}

export function FlowCompanion({
  suitId = DEFAULT_SUIT_ID,
  line,
  label,
  onBoop,
  onOpenWardrobe,
  compact = false,
  className,
}: FlowCompanionProps) {
  const [booping, setBooping] = useState(false);
  const timerRef = useRef<number | null>(null);
  const suit = SUIT_CATALOG[suitId] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleBoop = () => {
    setBooping(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setBooping(false);
    }, 150);
    onBoop?.();
  };

  return (
    <div
      className={[styles.root, compact ? styles.compact : '', className]
        .filter(Boolean)
        .join(' ')}
    >
      <button
        type="button"
        className={styles.portraitBtn}
        data-booping={booping ? 'true' : undefined}
        onClick={handleBoop}
        aria-label={`Tap Flow in ${suit.shortName}`}
        title="Tap Flow"
      >
        <FlowPortrait
          suitId={suitId}
          size={compact ? 'sm' : 'md'}
          shape="circle"
        />
      </button>

      <div className={styles.copy}>
        <div className={styles.metaRow}>
          <span className={styles.label}>{label ?? suit.shortName}</span>
          {onOpenWardrobe ? (
            <button
              type="button"
              className={styles.wardrobeBtn}
              onClick={onOpenWardrobe}
            >
              <span>Wardrobe</span>
              <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <p className={styles.line}>{line}</p>
      </div>
    </div>
  );
}
