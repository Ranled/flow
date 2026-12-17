import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useFlowStore } from '../../state/useFlowStore';
import styles from './ToastHost.module.css';

export interface ToastHostProps {
  inPhoneMockup?: boolean;
}

export function ToastHost({ inPhoneMockup = false }: ToastHostProps) {
  const toast = useFlowStore((s) => s.toast);
  const dismissToast = useFlowStore((s) => s.dismissToast);
  const undoLastDelete = useFlowStore((s) => s.undoLastDelete);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      dismissToast();
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [toast, dismissToast]);

  if (!toast) return null;

  return (
    <div
      className={[styles.host, inPhoneMockup ? styles.hostInPhone : '']
        .filter(Boolean)
        .join(' ')}
      role="status"
      aria-live="polite"
    >
      <div className={styles.toast}>
        <span className={styles.message}>{toast.message}</span>
        <div className={styles.actions}>
          {toast.undoAvailable ? (
            <button
              type="button"
              className={styles.undoBtn}
              onClick={() => {
                undoLastDelete();
                dismissToast();
              }}
            >
              Undo
            </button>
          ) : null}
          <button
            type="button"
            className={styles.closeBtn}
            onClick={dismissToast}
            aria-label="Dismiss notification"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
