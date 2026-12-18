import { SWATCH_VARS } from '../../core/constants';
import type { BusinessProfile } from '../../core/types';
import styles from './BusinessAvatar.module.css';

export interface BusinessAvatarProps {
  business: Pick<BusinessProfile, 'name' | 'swatch' | 'logoDataUrl'>;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export function BusinessAvatar({
  business,
  size = 'sm',
  className,
}: BusinessAvatarProps) {
  const accentColor = SWATCH_VARS[business.swatch] ?? 'var(--business-rail)';

  if (business.logoDataUrl) {
    return (
      <span
        className={[styles.avatar, styles[size], styles.hasLogo, className]
          .filter(Boolean)
          .join(' ')}
        style={{ borderColor: accentColor }}
        aria-hidden="true"
      >
        <img
          src={business.logoDataUrl}
          alt=""
          className={styles.logoImg}
          draggable={false}
        />
      </span>
    );
  }

  return (
    <span
      className={[styles.avatar, styles[size], className].filter(Boolean).join(' ')}
      aria-hidden="true"
    >
      <span className={styles.dot} style={{ backgroundColor: accentColor }} />
    </span>
  );
}
