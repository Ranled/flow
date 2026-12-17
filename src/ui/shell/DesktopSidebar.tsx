import type { ComponentType } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  FileText,
  Fish,
  Home,
  List,
  MessageCircle,
  PiggyBank,
  Plus,
  Settings,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  type LucideProps,
} from 'lucide-react';
import { getAppHomePath } from '../../core/appEnv';
import { useFlowStore } from '../../state/useFlowStore';
import { BusinessSelector } from '../components/BusinessSelector';
import { PrivacyToggle } from '../components/PrivacyToggle';
import { WorkspaceSwitcher } from '../components/WorkspaceSwitcher';
import styles from './DesktopSidebar.module.css';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<LucideProps>;
  match: (pathname: string) => boolean;
}

const PRIMARY_ITEMS: NavItem[] = [
  {
    to: getAppHomePath(),
    label: 'Home',
    icon: Home,
    match: (p) => p === '/' || p === '/home',
  },
  {
    to: '/activity',
    label: 'Activity',
    icon: List,
    match: (p) => p.startsWith('/activity'),
  },
  {
    to: '/wallets',
    label: 'Wallets',
    icon: Wallet,
    match: (p) => p.startsWith('/wallets'),
  },
  {
    to: '/insights',
    label: 'Statistics',
    icon: BarChart3,
    match: (p) => p.startsWith('/insights'),
  },
];

const SECONDARY_ITEMS: NavItem[] = [
  {
    to: '/chat',
    label: 'Ask Flow',
    icon: MessageCircle,
    match: (p) => p.startsWith('/chat'),
  },
  {
    to: '/budgets',
    label: 'Flow guards',
    icon: ShieldCheck,
    match: (p) => p.startsWith('/budgets'),
  },
  {
    to: '/goals',
    label: 'Savings pots',
    icon: PiggyBank,
    match: (p) => p.startsWith('/goals'),
  },
  {
    to: '/summary',
    label: 'Custom summary',
    icon: FileText,
    match: (p) => p.startsWith('/summary'),
  },
  {
    to: '/share',
    label: 'Share studio',
    icon: Share2,
    match: (p) => p.startsWith('/share'),
  },
  {
    to: '/mascot',
    label: '3D Mascot',
    icon: Sparkles,
    match: (p) => p.startsWith('/mascot'),
  },
  {
    to: '/aquarium',
    label: 'Aquarium',
    icon: Fish,
    match: (p) => p.startsWith('/aquarium'),
  },
  {
    to: '/settings',
    label: 'Settings',
    icon: Settings,
    match: (p) => p.startsWith('/settings'),
  },
];

export interface DesktopSidebarProps {
  onSwitchToPhone?: () => void;
}

export function DesktopSidebar({ onSwitchToPhone }: DesktopSidebarProps) {
  const { pathname } = useLocation();
  const homePath = getAppHomePath();
  const activeWorkspace = useFlowStore((s) => s.snapshot.activeWorkspace);
  const theme = useFlowStore((s) => s.snapshot.preferences.theme);
  const setTheme = useFlowStore((s) => s.setTheme);

  const isMonochrome = theme === 'monochrome';

  return (
    <aside className={styles.sidebar} aria-label="Sidebar navigation">
      <div className={styles.brandRow}>
        <Link to={homePath} className={styles.brandLink} aria-label="FLOW Home">
          <img
            src="/logo.png"
            alt=""
            width={28}
            height={28}
            style={{ borderRadius: '8px', objectFit: 'contain', filter: 'var(--mascot-filter)' }}
          />
          <span className={styles.wordmark}>FLOW</span>
        </Link>
        <div className={styles.desktopOnly}>
          <PrivacyToggle />
        </div>
      </div>

      <div className={styles.desktopOnly}>
        <div className={styles.scopeStack}>
          <WorkspaceSwitcher fullWidth />
          {activeWorkspace === 'business' ? <BusinessSelector fullWidth /> : null}
        </div>
      </div>

      <Link
        to="/add"
        className={styles.primaryAction}
        title="Quick log (N)"
        aria-label="Quick log"
      >
        <span className={styles.primaryActionLeft}>
          <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
          <span className={styles.actionLabel}>Quick log</span>
        </span>
        <kbd className={styles.actionKeycap}>N</kbd>
      </Link>

      <nav className={styles.navGroup} aria-label="Main">
        {PRIMARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.match(pathname);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={[styles.navLink, active ? styles.navLinkActive : '']
                .filter(Boolean)
                .join(' ')}
              aria-current={active ? 'page' : undefined}
              title={item.label}
            >
              <span className={styles.navIconBox}>
                <Icon size={16} strokeWidth={active ? 1.9 : 1.5} aria-hidden="true" />
              </span>
              <span className={styles.navLabel}>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className={styles.divider} role="separator" />

      <nav className={styles.navGroup} aria-label="Tools and settings">
        {SECONDARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.match(pathname);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={[styles.navLink, active ? styles.navLinkActive : '']
                .filter(Boolean)
                .join(' ')}
              aria-current={active ? 'page' : undefined}
              title={item.label}
            >
              <span className={styles.navIconBox}>
                <Icon size={16} strokeWidth={active ? 1.9 : 1.5} aria-hidden="true" />
              </span>
              <span className={styles.navLabel}>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className={styles.utilitySection}>
        <div className={styles.themeToggle} role="group" aria-label="Theme">
          <button
            type="button"
            className={[styles.themeBtn, !isMonochrome ? styles.themeBtnActive : '']
              .filter(Boolean)
              .join(' ')}
            onClick={() => setTheme('default')}
          >
            Default
          </button>
          <button
            type="button"
            className={[styles.themeBtn, isMonochrome ? styles.themeBtnActive : '']
              .filter(Boolean)
              .join(' ')}
            onClick={() => setTheme('monochrome')}
          >
            Mono
          </button>
        </div>

        {onSwitchToPhone ? (
          <button
            type="button"
            className={styles.phoneToggleBtn}
            onClick={onSwitchToPhone}
            title="Switch to interactive Phone Mockup"
          >
            <Smartphone size={15} strokeWidth={1.6} aria-hidden="true" />
            <span className={styles.navLabel}>Phone mockup</span>
          </button>
        ) : null}
      </div>

      <div className={styles.footer} aria-hidden="true">
        <span className={styles.hintItem}>
          <kbd className={styles.keycap}>P</kbd>
          <span>Privacy</span>
        </span>
        <span className={styles.hintItem}>
          <kbd className={styles.keycap}>W</kbd>
          <span>Switch</span>
        </span>
      </div>
    </aside>
  );
}
