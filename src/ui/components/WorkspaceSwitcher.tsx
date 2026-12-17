import type { WorkspaceScope } from '../../core/types';
import { useFlowStore } from '../../state/useFlowStore';
import styles from './WorkspaceSwitcher.module.css';

export interface WorkspaceSwitcherProps {
  value?: WorkspaceScope;
  onChange?: (workspace: WorkspaceScope) => void;
  compact?: boolean;
  fullWidth?: boolean;
  className?: string;
}

export function WorkspaceSwitcher({
  value,
  onChange,
  compact = false,
  fullWidth = false,
  className,
}: WorkspaceSwitcherProps) {
  const storeWorkspace = useFlowStore((s) => s.snapshot.activeWorkspace);
  const storeSetWorkspace = useFlowStore((s) => s.setWorkspace);

  const active = value ?? storeWorkspace;
  const handleSelect = onChange ?? storeSetWorkspace;

  return (
    <div
      className={[
        styles.track,
        compact ? styles.compact : '',
        fullWidth ? styles.fullWidth : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      role="tablist"
      aria-label="Workspace scope"
    >
      <button
        type="button"
        role="tab"
        aria-selected={active === 'personal'}
        className={[styles.segment, active === 'personal' ? styles.active : '']
          .filter(Boolean)
          .join(' ')}
        onClick={() => handleSelect('personal')}
      >
        Personal
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={active === 'business'}
        className={[styles.segment, active === 'business' ? styles.active : '']
          .filter(Boolean)
          .join(' ')}
        onClick={() => handleSelect('business')}
      >
        {active === 'business' ? (
          <span className={styles.businessDot} aria-hidden="true" />
        ) : null}
        Business
      </button>
    </div>
  );
}
