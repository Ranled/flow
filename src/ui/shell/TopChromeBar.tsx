import { Link, useLocation } from 'react-router-dom';
import { Settings, Smartphone } from 'lucide-react';
import { useFlowStore } from '../../state/useFlowStore';
import { BusinessSelector } from '../components/BusinessSelector';
import { PrivacyToggle } from '../components/PrivacyToggle';
import { WorkspaceSwitcher } from '../components/WorkspaceSwitcher';
import styles from './TopChromeBar.module.css';

export interface TopChromeBarProps {
  inPhoneMockup?: boolean;
  onSwitchToPhone?: () => void;
}

export function TopChromeBar({
  inPhoneMockup = false,
  onSwitchToPhone,
}: TopChromeBarProps) {
  const { pathname } = useLocation();
  const activeWorkspace = useFlowStore((s) => s.snapshot.activeWorkspace);
  const isSettings = pathname.startsWith('/settings');

  return (
    <header
      className={[
        styles.headerWrap,
        inPhoneMockup ? styles.inPhoneMockup : '',
        activeWorkspace === 'business' ? styles.hasBusiness : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {activeWorkspace === 'business' ? (
        <div className={styles.businessRail} aria-hidden="true" />
      ) : null}

      <div className={styles.primaryRow}>
        <div className={styles.tourAnchor} data-tour="workspace-switcher">
          <WorkspaceSwitcher compact />
        </div>

        <div className={styles.rightGroup}>
          {!inPhoneMockup && onSwitchToPhone ? (
            <button
              type="button"
              className={styles.iconLink}
              onClick={onSwitchToPhone}
              aria-label="Open phone mockup view"
              title="Phone mockup view"
            >
              <Smartphone size={16} strokeWidth={1.6} aria-hidden="true" />
            </button>
          ) : null}

          <div className={styles.tourAnchor} data-tour="privacy-toggle">
            <PrivacyToggle />
          </div>

          <Link
            to="/settings"
            className={[styles.iconLink, isSettings ? styles.iconLinkActive : '']
              .filter(Boolean)
              .join(' ')}
            aria-label="Settings"
            aria-current={isSettings ? 'page' : undefined}
            title="Settings"
          >
            <Settings size={16} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {activeWorkspace === 'business' ? (
        <div className={styles.businessRow}>
          <BusinessSelector compact />
          <span className={styles.businessTag}>Separate ledger</span>
        </div>
      ) : null}
    </header>
  );
}
