import { SWATCH_VARS } from '../../core/constants';
import type { CategorySwatch } from '../../core/types';
import { CategoryIcon } from './iconRegistry';
import styles from './CategoryBadge.module.css';

export interface CategoryBadgeProps {
  icon: string;
  swatch: CategorySwatch;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function CategoryBadge({
  icon,
  swatch,
  size = 'md',
  className,
}: CategoryBadgeProps) {
  const iconSize = size === 'sm' ? 14 : size === 'lg' ? 18 : 16;

  return (
    <span
      className={[styles.badge, styles[size], className].filter(Boolean).join(' ')}
      aria-hidden="true"
    >
      <CategoryIcon name={icon} size={iconSize} />
      <span
        className={styles.dot}
        style={{ backgroundColor: SWATCH_VARS[swatch] ?? SWATCH_VARS.stone }}
      />
    </span>
  );
}
