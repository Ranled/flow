import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import {
  BarChart3,
  CheckSquare,
  Fish,
  Home,
  MessageCircle,
  Monitor,
  Play,
  PlusCircle,
  Settings,
  Smartphone,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { getAppHomePath, isStandaloneOrNativeApp } from '../../core/appEnv';
import { SWATCH_VARS } from '../../core/constants';
import type { ThemeMode } from '../../core/types';
import { useFlowStore } from '../../state/useFlowStore';
import { PHONE_PORTAL_ID } from '../components/BottomSheet';
import { BusinessSelector } from '../components/BusinessSelector';
import { ToastHost } from '../components/ToastHost';
import { DesktopSidebar } from './DesktopSidebar';
import {
  FLOW_INTRO_REPLAY_EVENT,
  FlowSplashIntro,
  hasIntroPlayed,
  markIntroPlayed,
} from './FlowSplashIntro';
import { FlowSpotlightTour } from './FlowSpotlightTour';
import { MobileBottomDock } from './MobileBottomDock';
import { TopChromeBar } from './TopChromeBar';
import { useGlobalShortcuts } from './useGlobalShortcuts';
import styles from './AppShell.module.css';

type ShellViewMode = 'phone' | 'full';

const VIEW_MODE_STORAGE_KEY = 'flow:view-mode';
const TOUR_DONE_STORAGE_KEY = 'flow:tour-done:v1';
export const FLOW_TOUR_START_EVENT = 'flow:start-tour';

export function triggerFlowTourStart(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(FLOW_TOUR_START_EVENT));
}

function hasTourFinished(): boolean {
  try {
    return window.localStorage.getItem(TOUR_DONE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function markTourFinished(): void {
  try {
    window.localStorage.setItem(TOUR_DONE_STORAGE_KEY, '1');
  } catch {
    // Ignore storage errors.
  }
}

function readInitialViewMode(): ShellViewMode {
  try {
    const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (saved === 'full' || saved === 'phone') {
      return saved;
    }
  } catch {
    // Default safely to phone mockup mode.
  }
  return 'phone';
}

interface QuickRoute {
  label: string;
  to: string;
  match: (pathname: string) => boolean;
  icon: typeof Home;
}

const QUICK_ROUTES: QuickRoute[] = [
  {
    label: 'Home',
    to: getAppHomePath(),
    match: (p) => p === '/' || p === '/home',
    icon: Home,
  },
  {
    label: 'Quick Log',
    to: '/add',
    match: (p) => p.startsWith('/add'),
    icon: PlusCircle,
  },
  {
    label: 'Activity / Select',
    to: '/activity?select=1',
    match: (p) => p.startsWith('/activity') || p.startsWith('/summary'),
    icon: CheckSquare,
  },
  {
    label: 'Wallets',
    to: '/wallets',
    match: (p) => p.startsWith('/wallets') || p.startsWith('/goals'),
    icon: Wallet,
  },
  {
    label: 'Statistics',
    to: '/insights',
    match: (p) => p.startsWith('/insights') || p.startsWith('/budgets'),
    icon: BarChart3,
  },
  {
    label: 'Ask Flow',
    to: '/chat',
    match: (p) => p.startsWith('/chat'),
    icon: MessageCircle,
  },
  {
    label: '3D Mascot',
    to: '/mascot',
    match: (p) => p.startsWith('/mascot'),
    icon: Sparkles,
  },
  {
    label: 'Aquarium',
    to: '/aquarium',
    match: (p) => p.startsWith('/aquarium'),
    icon: Fish,
  },
  {
    label: 'Settings',
    to: '/settings',
    match: (p) => p.startsWith('/settings'),
    icon: Settings,
  },
];

function StatusBarIcons() {
  return (
    <div className={styles.statusIcons} aria-hidden="true">
      {/* Signal bars */}
      <svg width="16" height="11" viewBox="0 0 16 11" fill="none">
        <rect x="0.5" y="7" width="2.6" height="3.5" rx="0.9" fill="currentColor" />
        <rect x="4.6" y="5" width="2.6" height="5.5" rx="0.9" fill="currentColor" />
        <rect x="8.7" y="2.8" width="2.6" height="7.7" rx="0.9" fill="currentColor" />
        <rect x="12.8" y="0.5" width="2.6" height="10" rx="0.9" fill="currentColor" />
      </svg>

      {/* Wi-Fi */}
      <svg width="15" height="11" viewBox="0 0 15 11" fill="none">
        <path
          d="M1.2 3.4C4.7 0.4 10.3 0.4 13.8 3.4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M3.6 6C5.8 4.1 9.2 4.1 11.4 6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="7.5" cy="9.2" r="1.4" fill="currentColor" />
      </svg>

      {/* Battery */}
      <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
        <rect
          x="0.75"
          y="1"
          width="19.5"
          height="10"
          rx="3"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeOpacity="0.45"
        />
        <rect x="2.4" y="2.6" width="15.2" height="6.8" rx="1.6" fill="currentColor" />
        <path
          d="M21.8 4.2V7.8C22.6 7.45 23.1 6.78 23.1 6C23.1 5.22 22.6 4.55 21.8 4.2Z"
          fill="currentColor"
          fillOpacity="0.45"
        />
      </svg>
    </div>
  );
}

export function AppShell() {
  useGlobalShortcuts();

  const location = useLocation();
  const { pathname } = location;
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activeWorkspace = useFlowStore((s) => s.snapshot.activeWorkspace);
  const businesses = useFlowStore((s) => s.snapshot.businesses);
  const activeBusinessId = useFlowStore((s) => s.snapshot.activeBusinessId);
  const rawTheme = useFlowStore((s) => s.snapshot.preferences.theme);
  const onboarded = useFlowStore((s) => s.snapshot.preferences.onboarded);
  const setTheme = useFlowStore((s) => s.setTheme);
  const setWorkspace = useFlowStore((s) => s.setWorkspace);

  const [viewMode, setViewMode] = useState<ShellViewMode>(readInitialViewMode);
  const [introOpen, setIntroOpen] = useState<boolean>(() => !hasIntroPlayed());
  const [introReplayKey, setIntroReplayKey] = useState<number>(0);
  const [tourActive, setTourActive] = useState<boolean>(false);
  const isStandaloneApp = isStandaloneOrNativeApp();
  const isNativeAndroid = Capacitor.isNativePlatform();
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (isStandaloneApp) return true;
    return window.matchMedia('(max-width: 539px)').matches;
  });

  const handleIntroComplete = useCallback(() => {
    markIntroPlayed();
    setIntroOpen(false);
    if (!onboarded) {
      navigate('/welcome', { replace: true });
    }
  }, [onboarded, navigate]);

  // First-time users who finished/skipped intro always go through Onboarding -> Setup before Home.
  useEffect(() => {
    if (!onboarded && !introOpen) {
      navigate('/welcome', { replace: true });
    }
  }, [onboarded, introOpen, navigate]);

  // After finishing Setup and arriving on Home for the first time, launch the interactive Spotlight Tour once.
  useEffect(() => {
    if (!onboarded || introOpen || tourActive || hasTourFinished()) return;
    if (pathname !== '/' && pathname !== '/home') return;
    const timer = window.setTimeout(() => {
      setTourActive(true);
    }, 360);
    return () => window.clearTimeout(timer);
  }, [onboarded, introOpen, tourActive, pathname]);

  const handleReplayIntro = useCallback(() => {
    setTourActive(false);
    setIntroReplayKey((prev) => prev + 1);
    setIntroOpen(true);
  }, []);

  const handleStartTour = useCallback(() => {
    setIntroOpen(false);
    setTourActive(true);
  }, []);

  const handleEndTour = useCallback(() => {
    markTourFinished();
    setTourActive(false);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onReplay = () => handleReplayIntro();
    const onTourStart = () => handleStartTour();
    window.addEventListener(FLOW_INTRO_REPLAY_EVENT, onReplay);
    window.addEventListener(FLOW_TOUR_START_EVENT, onTourStart);
    return () => {
      window.removeEventListener(FLOW_INTRO_REPLAY_EVENT, onReplay);
      window.removeEventListener(FLOW_TOUR_START_EVENT, onTourStart);
    };
  }, [handleReplayIntro, handleStartTour]);

  const activeTheme: ThemeMode = rawTheme === 'monochrome' ? 'monochrome' : 'default';

  const activeBusiness =
    activeWorkspace === 'business'
      ? (businesses ?? []).find((biz) => biz.id === activeBusinessId) ?? businesses?.[0]
      : null;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isStandaloneApp) {
      setIsMobileViewport(true);
      return;
    }
    const mql = window.matchMedia('(max-width: 539px)');
    const handleChange = (event: MediaQueryListEvent) => {
      setIsMobileViewport(event.matches);
    };
    setIsMobileViewport(mql.matches);
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, [isStandaloneApp]);

  // Native Android hardware back button handling
  useEffect(() => {
    if (!isNativeAndroid) return;
    let active = true;
    let removeHandle: (() => void) | null = null;
    void CapApp.addListener('backButton', ({ canGoBack }) => {
      if (pathname !== '/' && canGoBack) {
        navigate(-1);
      } else if (pathname !== '/') {
        navigate('/', { replace: true });
      } else {
        void CapApp.exitApp();
      }
    }).then((handle) => {
      if (!active) {
        void handle.remove();
      } else {
        removeHandle = () => {
          void handle.remove();
        };
      }
    });
    return () => {
      active = false;
      removeHandle?.();
    };
  }, [isNativeAndroid, pathname, navigate]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [pathname]);

  const updateViewMode = (mode: ShellViewMode) => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures.
    }
  };

  // On actual phones (< 540px), always render clean edge-to-edge native mobile UI.
  if (isMobileViewport) {
    return (
      <div className={styles.nativeMobileShell} data-shell-mode="mobile" data-tour-root="">
        <div ref={scrollRef} className={styles.nativeMobileScroll}>
          <TopChromeBar inPhoneMockup />
          <main
            key={location.pathname}
            className={[styles.nativeMobileMain, styles.routeTransition].join(' ')}
          >
            <Outlet />
          </main>
        </div>
        <MobileBottomDock inPhoneMockup />
        <ToastHost />
        <FlowSplashIntro
          key={introReplayKey}
          open={introOpen}
          onComplete={handleIntroComplete}
          onReplayIntro={handleReplayIntro}
          variant="mobile"
          ctaLabel={onboarded ? 'Enter FLOW' : 'Get started'}
        />
        <FlowSpotlightTour
          active={tourActive}
          onComplete={handleEndTour}
          onSkip={handleEndTour}
        />
      </div>
    );
  }

  // Full width desktop workspace mode
  if (viewMode === 'full') {
    return (
      <div className={styles.fullShell} data-shell-mode="full" data-tour-root="">
        <DesktopSidebar onSwitchToPhone={() => updateViewMode('phone')} />
        <div className={styles.contentColumn}>
          <TopChromeBar onSwitchToPhone={() => updateViewMode('phone')} />
          <main
            key={location.pathname}
            className={[styles.fullMain, styles.routeTransition].join(' ')}
          >
            <Outlet />
          </main>
        </div>
        <MobileBottomDock />
        <ToastHost />
        <FlowSplashIntro
          key={introReplayKey}
          open={introOpen}
          onComplete={handleIntroComplete}
          onReplayIntro={handleReplayIntro}
          variant="full"
          ctaLabel={onboarded ? 'Enter FLOW' : 'Get started'}
        />
        <FlowSpotlightTour
          active={tourActive}
          onComplete={handleEndTour}
          onSkip={handleEndTour}
        />
      </div>
    );
  }

  // Default desktop / tablet Interactive Phone Mockup Stage!
  return (
    <div className={styles.stage} data-shell-mode="phone">
      <div className={styles.stageInner}>
        {/* Interactive Hardware Phone Mockup */}
        <section className={styles.phoneColumn} aria-label="FLOW mobile app preview">
          <div className={styles.phoneFrame}>
            <span className={styles.sideBtnSilent} aria-hidden="true" />
            <span className={styles.sideBtnVolUp} aria-hidden="true" />
            <span className={styles.sideBtnVolDown} aria-hidden="true" />
            <span className={styles.sideBtnPower} aria-hidden="true" />

            <div className={styles.phoneScreen}>
              {/* iOS Status Bar + Dynamic Island */}
              <div className={styles.statusBar}>
                <span className={styles.statusTime}>9:41</span>
                <div className={styles.dynamicIsland} aria-hidden="true">
                  <span className={styles.cameraLens} />
                </div>
                <StatusBarIcons />
              </div>

              {/* Contained Phone App Viewport (traps position:fixed & portals!) */}
              <div className={styles.phoneViewport} data-tour-root="">
                <div ref={scrollRef} className={styles.phoneScroll}>
                  <TopChromeBar inPhoneMockup />
                  <main
                    key={location.pathname}
                    className={[styles.phoneMain, styles.routeTransition].join(' ')}
                  >
                    <Outlet />
                  </main>
                </div>

                <MobileBottomDock inPhoneMockup />
                <ToastHost inPhoneMockup />
                <div id={PHONE_PORTAL_ID} className={styles.phonePortal} />
                <FlowSplashIntro
                  key={introReplayKey}
                  open={introOpen}
                  onComplete={handleIntroComplete}
                  onReplayIntro={handleReplayIntro}
                  variant="phone"
                  ctaLabel={onboarded ? 'Enter FLOW' : 'Get started'}
                />
                <FlowSpotlightTour
                  active={tourActive}
                  onComplete={handleEndTour}
                  onSkip={handleEndTour}
                />
              </div>

              {/* iOS Home Indicator Bar */}
              <div className={styles.homeIndicatorBar} aria-hidden="true">
                <span className={styles.homeIndicatorPill} />
              </div>
            </div>
          </div>
        </section>

        {/* Unobtrusive FLOW Stage Controls Panel */}
        <aside className={styles.controlsPanel} aria-label="FLOW stage controls">
          <div className={styles.brandHeader}>
            <div className={styles.brandIdentity}>
              <img
                src="/logo.png"
                alt=""
                width={38}
                height={38}
                style={{
                  borderRadius: '11px',
                  objectFit: 'contain',
                  filter: 'var(--mascot-filter)',
                }}
              />
              <div className={styles.brandText}>
                <span className={styles.brandName}>FLOW</span>
                <span className={styles.brandTagline}>Pocket ledger preview</span>
              </div>
            </div>

            <span className={styles.activeScopeBadge}>
              <span
                className={styles.scopeBadgeDot}
                style={
                  activeBusiness
                    ? {
                        backgroundColor:
                          SWATCH_VARS[activeBusiness.swatch] ?? 'var(--business-rail)',
                      }
                    : undefined
                }
                aria-hidden="true"
              />
              <span className={styles.scopeBadgeText}>
                {activeBusiness ? activeBusiness.name : 'Personal'}
              </span>
            </span>
          </div>

          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>Theme palette</span>
            <div className={styles.segmented} role="group" aria-label="Theme palette">
              <button
                type="button"
                className={[
                  styles.segBtn,
                  activeTheme === 'default' ? styles.segBtnActive : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={activeTheme === 'default'}
                onClick={() => setTheme('default')}
              >
                <span className={styles.swatchDefault} aria-hidden="true" />
                <span>Default</span>
              </button>
              <button
                type="button"
                className={[
                  styles.segBtn,
                  activeTheme === 'monochrome' ? styles.segBtnActive : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={activeTheme === 'monochrome'}
                onClick={() => setTheme('monochrome')}
              >
                <span className={styles.swatchMono} aria-hidden="true" />
                <span>Monochrome</span>
              </button>
            </div>
          </div>

          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>Workspace</span>
            <div className={styles.segmented} role="group" aria-label="Workspace">
              <button
                type="button"
                className={[
                  styles.segBtn,
                  activeWorkspace === 'personal' ? styles.segBtnActive : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={activeWorkspace === 'personal'}
                onClick={() => setWorkspace('personal')}
              >
                Personal
              </button>
              <button
                type="button"
                className={[
                  styles.segBtn,
                  activeWorkspace === 'business' ? styles.segBtnActive : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={activeWorkspace === 'business'}
                onClick={() => setWorkspace('business')}
              >
                Business
              </button>
            </div>

            {activeWorkspace === 'business' ? (
              <BusinessSelector fullWidth className={styles.stageBizPicker} />
            ) : null}
          </div>

          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>Layout mode</span>
            <div className={styles.segmented} role="group" aria-label="Layout mode">
              <button
                type="button"
                className={[styles.segBtn, styles.segBtnActive].join(' ')}
                aria-pressed="true"
                onClick={() => updateViewMode('phone')}
              >
                <Smartphone size={14} strokeWidth={1.7} aria-hidden="true" />
                <span>Phone mockup</span>
              </button>
              <button
                type="button"
                className={styles.segBtn}
                aria-pressed="false"
                onClick={() => updateViewMode('full')}
              >
                <Monitor size={14} strokeWidth={1.7} aria-hidden="true" />
                <span>Full width</span>
              </button>
            </div>
          </div>

          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>Quick jump</span>
            <nav className={styles.routePills} aria-label="Quick jump routes">
              {QUICK_ROUTES.map((route) => {
                const Icon = route.icon;
                const active = route.match(pathname);
                return (
                  <button
                    key={route.label}
                    type="button"
                    className={[
                      styles.routePill,
                      active ? styles.routePillActive : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => navigate(route.to)}
                  >
                    <Icon size={14} strokeWidth={active ? 2 : 1.6} aria-hidden="true" />
                    <span>{route.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className={styles.stageFooter}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                className={styles.replayIntroBtn}
                onClick={handleReplayIntro}
              >
                <Play size={13} strokeWidth={1.7} aria-hidden="true" />
                <span>Intro</span>
              </button>
              <button
                type="button"
                className={styles.replayIntroBtn}
                onClick={handleStartTour}
              >
                <Sparkles size={13} strokeWidth={1.7} aria-hidden="true" />
                <span>Tour</span>
              </button>
            </div>
            <span className={styles.stageCredit}>Raian Lee D. Vallejo</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
