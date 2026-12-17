import { useEffect, useState } from 'react';
import { DEFAULT_SUIT_ID, SUIT_CATALOG } from '../../core/constants';
import type { SuitId } from '../../core/types';
import styles from './FlowPortrait.module.css';

const FALLBACK_MASCOT_URL = '/mascots/flow-coach-blazer.jpg';

export interface FlowPortraitProps {
  suitId?: SuitId;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'circle' | 'rounded';
  bordered?: boolean;
  alt?: string;
  className?: string;
}

export function FlowPortrait({
  suitId = DEFAULT_SUIT_ID,
  size = 'md',
  shape = 'circle',
  bordered = true,
  alt,
  className,
}: FlowPortraitProps) {
  const suit = SUIT_CATALOG[suitId] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];
  const primarySrc = suit?.imageUrl ?? FALLBACK_MASCOT_URL;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    if (failedSrc && failedSrc !== primarySrc) {
      setFailedSrc(null);
    }
  }, [primarySrc, failedSrc]);

  const activeSrc = failedSrc === primarySrc ? FALLBACK_MASCOT_URL : primarySrc;
  const isTransparentPng = activeSrc.toLowerCase().endsWith('.png');

  return (
    <span
      className={[
        styles.frame,
        styles[size],
        shape === 'rounded' ? styles.rounded : styles.circle,
        bordered ? styles.bordered : '',
        isTransparentPng ? styles.frame3d : styles.frameLegacy,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <img
        src={activeSrc}
        alt={alt ?? `Flow in ${suit?.name ?? 'Coach Blazer'}`}
        className={[
          styles.image,
          isTransparentPng ? styles.image3d : styles.imageLegacy,
        ].join(' ')}
        loading="eager"
        decoding="async"
        onError={() => {
          if (activeSrc !== FALLBACK_MASCOT_URL) {
            setFailedSrc(primarySrc);
          }
        }}
      />
    </span>
  );
}
