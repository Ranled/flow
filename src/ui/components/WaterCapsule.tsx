import type { TideStatus } from '../../core/types';
import styles from './WaterCapsule.module.css';

export interface WaterCapsuleProps {
  percentage: number;
  status?: TideStatus;
  accentColor?: string;
  height?: 6 | 8 | 10;
  label?: string;
  className?: string;
}

export function WaterCapsule({
  percentage,
  status = 'calm',
  accentColor,
  height = 8,
  label,
  className,
}: WaterCapsuleProps) {
  const safePercent = Number.isFinite(percentage) ? Math.max(0, percentage) : 0;
  const ratio = Math.min(1, safePercent / 100);

  const statusClass =
    status === 'over-brim'
      ? styles.overBrim
      : status === 'near-brim'
        ? styles.nearBrim
        : status === 'cozy'
          ? styles.cozy
          : styles.calm;

  const heightClass =
    height === 6 ? styles.h6 : height === 10 ? styles.h10 : styles.h8;

  return (
    <div
      className={[styles.track, heightClass, className].filter(Boolean).join(' ')}
      role="progressbar"
      aria-valuenow={Math.round(safePercent)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? 'Progress'}
    >
      <div
        className={[styles.fill, accentColor ? '' : statusClass]
          .filter(Boolean)
          .join(' ')}
        style={{
          transform: `scaleX(${ratio})`,
          ...(accentColor ? { backgroundColor: accentColor } : undefined),
        }}
      />
    </div>
  );
}
