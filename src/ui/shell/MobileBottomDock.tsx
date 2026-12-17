import { Link, useLocation } from 'react-router-dom';
import { BarChart3, Home, List, Plus, Wallet } from 'lucide-react';
import { getAppHomePath } from '../../core/appEnv';
import styles from './MobileBottomDock.module.css';

export interface MobileBottomDockProps {
  inPhoneMockup?: boolean;
}

export function MobileBottomDock({ inPhoneMockup = false }: MobileBottomDockProps) {
  const { pathname } = useLocation();
  const homePath = getAppHomePath();

  const isHome = pathname === '/' || pathname === '/home';
  const isActivity =
    pathname.startsWith('/activity') || pathname.startsWith('/summary');
  const isWallets =
    pathname.startsWith('/wallets') || pathname.startsWith('/goals');
  const isStats =
    pathname.startsWith('/insights') || pathname.startsWith('/budgets');
  const isAdd = pathname.startsWith('/add');

  return (
    <nav
      className={[styles.dock, inPhoneMockup ? styles.dockInPhone : '']
        .filter(Boolean)
        .join(' ')}
      aria-label="Primary navigation"
      data-tour="bottom-dock"
    >
      <div className={styles.inner}>
        <Link
          to={homePath}
          className={[styles.tab, isHome ? styles.tabActive : '']
            .filter(Boolean)
            .join(' ')}
          aria-current={isHome ? 'page' : undefined}
        >
          <Home size={19} strokeWidth={isHome ? 2 : 1.6} aria-hidden="true" />
          <span className={styles.tabLabel}>Home</span>
        </Link>

        <Link
          to="/activity"
          className={[styles.tab, isActivity ? styles.tabActive : '']
            .filter(Boolean)
            .join(' ')}
          aria-current={isActivity ? 'page' : undefined}
        >
          <List size={19} strokeWidth={isActivity ? 2 : 1.6} aria-hidden="true" />
          <span className={styles.tabLabel}>Activity</span>
        </Link>

        <div className={styles.addSlot}>
          <Link
            to="/add"
            className={[styles.addBtn, isAdd ? styles.addBtnActive : '']
              .filter(Boolean)
              .join(' ')}
            aria-label="Quick log flow"
            aria-current={isAdd ? 'page' : undefined}
          >
            <Plus size={20} strokeWidth={2.2} aria-hidden="true" />
          </Link>
        </div>

        <Link
          to="/wallets"
          className={[styles.tab, isWallets ? styles.tabActive : '']
            .filter(Boolean)
            .join(' ')}
          aria-current={isWallets ? 'page' : undefined}
        >
          <Wallet size={19} strokeWidth={isWallets ? 2 : 1.6} aria-hidden="true" />
          <span className={styles.tabLabel}>Wallets</span>
        </Link>

        <Link
          to="/insights"
          className={[styles.tab, isStats ? styles.tabActive : '']
            .filter(Boolean)
            .join(' ')}
          aria-current={isStats ? 'page' : undefined}
        >
          <BarChart3 size={19} strokeWidth={isStats ? 2 : 1.6} aria-hidden="true" />
          <span className={styles.tabLabel}>Stats</span>
        </Link>
      </div>
    </nav>
  );
}
