import { useEffect, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import styles from './BottomSheet.module.css';

export const PHONE_PORTAL_ID = 'flow-phone-portal';

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: number;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth,
}: BottomSheetProps) {
  const titleId = useId();
  const phonePortal =
    typeof document !== 'undefined'
      ? document.getElementById(PHONE_PORTAL_ID)
      : null;
  const inPhoneMockup = Boolean(phonePortal);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    if (!inPhoneMockup) {
      document.body.style.overflow = 'hidden';
    }
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      if (!inPhoneMockup) {
        document.body.style.overflow = previousOverflow;
      }
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onClose, inPhoneMockup]);

  if (!open) return null;

  const portalTarget = phonePortal ?? document.body;

  return createPortal(
    <div
      className={[styles.backdrop, inPhoneMockup ? styles.backdropInPhone : '']
        .filter(Boolean)
        .join(' ')}
      data-in-phone={inPhoneMockup ? 'true' : undefined}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={[styles.panel, inPhoneMockup ? styles.panelInPhone : '']
          .filter(Boolean)
          .join(' ')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        style={!inPhoneMockup && maxWidth ? { maxWidth: `${maxWidth}px` } : undefined}
      >
        <div className={styles.grabRow} aria-hidden="true">
          <span className={styles.grabHandle} />
        </div>

        <div className={styles.header}>
          <div className={styles.titleGroup}>
            {title ? (
              <h2 id={titleId} className={styles.title}>
                {title}
              </h2>
            ) : null}
            {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
          </div>

          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.body}>{children}</div>

        {footer ? <div className={styles.footer}>{footer}</div> : null}
      </div>
    </div>,
    portalTarget,
  );
}
