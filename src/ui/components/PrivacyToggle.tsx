import { Eye, EyeOff } from 'lucide-react';
import { useFlowStore } from '../../state/useFlowStore';
import styles from './PrivacyToggle.module.css';

export interface PrivacyToggleProps {
  showLabel?: boolean;
  className?: string;
}

export function PrivacyToggle({ showLabel = false, className }: PrivacyToggleProps) {
  const privacyEnabled = useFlowStore((s) => s.snapshot.preferences.privacyEnabled);
  const togglePrivacy = useFlowStore((s) => s.togglePrivacy);

  const label = privacyEnabled ? 'Show amounts' : 'Hide amounts';

  return (
    <button
      type="button"
      className={[
        styles.button,
        showLabel ? styles.withLabel : '',
        privacyEnabled ? styles.active : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={togglePrivacy}
      aria-pressed={privacyEnabled}
      aria-label={label}
      title={`${label} (P)`}
    >
      {privacyEnabled ? (
        <EyeOff size={16} strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Eye size={16} strokeWidth={1.5} aria-hidden="true" />
      )}
      {showLabel ? <span>{privacyEnabled ? 'Hidden' : 'Privacy'}</span> : null}
    </button>
  );
}
