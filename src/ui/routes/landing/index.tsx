import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import flowIconImg from './assets/flow-icon.png';
import homeDefaultImg from './assets/home-default-phone.png';
import summaryBusinessImg from './assets/summary-populated-phone.png';
import insightsDefaultImg from './assets/insights-phone.png';
import insightsMonoImg from './assets/insights-monochrome-phone.png';
import chatAiImg from './assets/chat-ai-phone.png';
import aquariumImg from './assets/aquarium-phone.png';
import homeMonoImg from './assets/home-monochrome-phone.png';
import './LandingRoute.css';

const APK_DOWNLOAD_URL = 'https://github.com/Ranled/flow/raw/main/FLOW-Money-Tracker.apk';
const IOS_IPA_DOWNLOAD_URL =
  'https://github.com/Ranled/flow/releases/download/latest/FLOW-Money-Tracker.ipa';
const RELEASES_INSPECT_URL = 'https://github.com/Ranled/flow/releases/tag/latest';
const GITHUB_PROFILE_URL = 'https://github.com/Ranled';
const GITHUB_REPO_URL = 'https://github.com/Ranled/flow';
const CREATOR_EMAIL = 'vallejoraianlee@gmail.com';

interface StageTab {
  id: string;
  tabLabel: string;
  slotName: string;
  slotAlt: string;
  imgSrc: string;
  imgAlt: string;
  caption: string;
  captionNote: string;
  heading: string;
  summary: string;
  facts: ReadonlyArray<{ term: string; detail: string }>;
  footLeft: string;
  footRight: string;
}

const STAGE_TABS: readonly StageTab[] = [
  {
    id: 'ai',
    tabLabel: '2.1 Flow AI',
    slotName: 'stage-chat',
    slotAlt: 'FLOW Android Talk with Flow AI screen with live 3D Flow mascot and Site Works Co. analysis',
    imgSrc: chatAiImg,
    imgAlt: 'Talk with Flow AI screen featuring the 3D Flow mascot analyzing Site Works Co. finances offline',
    caption: 'Talk with Flow',
    captionNote: 'Local brain',
    heading: 'Ask Flow about balances offline',
    summary:
      'Check affordability or compare Site Works Co. and Brew & Bake Kiosk locally on your phone.',
    facts: [
      {
        term: 'Local engine',
        detail: 'Computes category shares, net flow, and safe daily pace on device.',
      },
      {
        term: 'Six 3D reactions',
        detail: 'Blender Flow shifts expression live as you chat.',
      },
      {
        term: 'Optional BYOK',
        detail: 'Add your own Gemini key only if you want cloud replies.',
      },
    ],
    footLeft: 'Built into FLOW Android APK',
    footRight: 'Zero server required',
  },
  {
    id: 'aquarium',
    tabLabel: '2.2 Aquarium',
    slotName: 'stage-aquarium',
    slotAlt: 'FLOW Android Aquarium mini-game tank showing five named Flow fish swimming together',
    imgSrc: aquariumImg,
    imgAlt: 'Flow Aquarium screen displaying five named swimming Flow fish and Sovereign Flow tier progress',
    caption: 'Flow Aquarium',
    captionNote: '60fps tank',
    heading: 'Feed a school that grows with savings',
    summary:
      'Tap the water to drop food pellets. Your named fish evolve across six wealth tiers and multiply up to six companions.',
    facts: [
      {
        term: 'Wealth biology',
        detail: 'Empty funds leave a ghostly fish; growing balances reach Rare, Epic, and Legendary schools.',
      },
      {
        term: 'Custom names',
        detail: 'Name every swimming fish individually and inspect it live in 3D.',
      },
      {
        term: 'Instant preview',
        detail: 'Test any balance tier directly from the tank strip without touching your real ledger.',
      },
    ],
    footLeft: 'Runs at 60fps offline',
    footRight: 'Up to 6 named fish',
  },
  {
    id: 'summary',
    tabLabel: '2.3 Summary',
    slotName: 'stage-summary',
    slotAlt: 'FLOW Android Custom Summary screen for Site Works Co. showing exact expense items',
    imgSrc: summaryBusinessImg,
    imgAlt: 'FLOW Custom Summary screen for Site Works Co. totaling ₱3,300 with highlighted exact origins',
    caption: 'Custom summary',
    captionNote: 'Receipt sheet',
    heading: 'Export highlighted Site Works Co. expense origins',
    summary:
      'Select any business entries or add custom titled expenses, then print a clean summary highlighting where every peso went.',
    facts: [
      {
        term: 'Strict isolation',
        detail: 'Separate ledgers keep Site Works Co., Brew & Bake Kiosk, and Personal distinct.',
      },
      {
        term: 'Exact origins',
        detail: 'Every category bar prints the exact item and vendor underneath.',
      },
      {
        term: 'PNG and CSV',
        detail: 'Export screenshot-ready paper cards or spreadsheets straight from Android.',
      },
    ],
    footLeft: 'Multi-business isolation',
    footRight: 'PNG and CSV export',
  },
  {
    id: 'mono',
    tabLabel: '2.4 Monochrome',
    slotName: 'stage-mono',
    slotAlt: 'FLOW Android Home screen in Monochrome mode with grayscale peeking 3D Flow mascot',
    imgSrc: homeMonoImg,
    imgAlt: 'FLOW Android Home screen in Monochrome mode showing ₱33,770 balance and grayscale 3D Flow mascot',
    caption: 'Monochrome home',
    captionNote: 'Pure ink mode',
    heading: 'Keep every peso calm in pure grayscale',
    summary:
      'Strip colour down to black ink and white paper across Home, Activity, Wallets, and the peeking 3D Flow mascot.',
    facts: [
      {
        term: 'Four quick actions',
        detail: 'Add expense, transfer between wallets, log income, or build a summary in one tap.',
      },
      {
        term: 'Privacy blur',
        detail: 'Hide balances in public with one tap from the top header icon.',
      },
      {
        term: 'Safe daily pace',
        detail: 'Daily spend allowance recalculates live from remaining balances and guards.',
      },
    ],
    footLeft: 'Available on every screen',
    footRight: 'Default or Mono',
  },
];

declare global {
  interface Window {
    hallmarkSlots?: (map: Record<string, string | { src: string; alt?: string }>) => void;
  }
}

function DownloadIcon() {
  return (
    <svg
      className="btn__icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

export function LandingRoute() {
  const [activeTabId, setActiveTabId] = useState<string>(STAGE_TABS[0].id);
  const [installPlatform, setInstallPlatform] = useState<'android' | 'ios'>('android');
  const [retracted, setRetracted] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useLayoutEffect(() => {
    document.body.classList.add('is-landing');
    document.documentElement.classList.add('js');
    return () => {
      document.body.classList.remove('is-landing');
    };
  }, []);

  useEffect(() => {
    window.hallmarkSlots = (map) => {
      for (const [key, value] of Object.entries(map)) {
        const slot = document.querySelector<HTMLElement>(`[data-slot="${key}"]`);
        if (!slot) continue;
        const img = new Image();
        img.src = typeof value === 'string' ? value : value.src;
        img.alt = (typeof value === 'object' && value.alt) || slot.dataset.alt || '';
        slot.querySelectorAll(':scope > img').forEach((oldImg) => oldImg.remove());
        slot.prepend(img);
      }
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        if (y > lastY + 8 && y > 180) setRetracted(true);
        else if (y < lastY - 4 || y <= 120) setRetracted(false);
        lastY = y;
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleTabKeyDown = (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % STAGE_TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + STAGE_TABS.length) % STAGE_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = STAGE_TABS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTabId(STAGE_TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const activeStage = STAGE_TABS.find((t) => t.id === activeTabId) ?? STAGE_TABS[0];

  return (
    <div id="top" className="flow-landing">
      <a className="skip" href="#main">
        Skip to content
      </a>

      <div className="notice-banner" role="region" aria-label="Mobile release status">
        <div className="container notice-banner__inner">
          <div className="notice-banner__copy">
            <span className="tag tag--in">Updated</span>
            <span>
              FLOW for Android (APK) &amp; iOS (IPA)
              <span className="notice-banner__detail"> · Starts clean from scratch with local device storage</span>
            </span>
          </div>
          <a className="notice-banner__link" href="#install">
            Install guide
          </a>
        </div>
      </div>

      <header className={`site-nav${retracted ? ' is-retracted' : ''}`}>
        <div className="container site-nav__inner">
          <a className="brand" href="#top" aria-label="FLOW home">
            <img className="brand__mark" src={flowIconImg} width={28} height={28} alt="" />
            <span>FLOW</span>
          </a>

          <div className="site-nav__group">
            <nav aria-label="Primary">
              <ul className="site-nav__links">
                <li>
                  <a href="#workflow">Screens</a>
                </li>
                <li>
                  <a href="#specs">App specs</a>
                </li>
                <li>
                  <a href="#creator">Credits</a>
                </li>
              </ul>
            </nav>

            <a className="btn btn--quiet btn--nav" href="#install">
              Get FLOW
            </a>
          </div>
        </div>
      </header>

      <main id="main">
        {/* Hero: Counter posture */}
        <section className="hero" aria-labelledby="hero-heading">
          <div className="container hero__grid">
            <div className="hero__copy">
              <h1 id="hero-heading" className="hero__title">
                Track every peso, keep businesses separate.
              </h1>
              <p className="lead hero__lead">
                Offline Android APK &amp; iOS app for personal wallets, separate businesses, and
                local Flow AI — starting clean from scratch on first open.
              </p>

              <div className="apk-counter" aria-label="Android and iOS download counter">
                <div className="apk-counter__head">
                  <span className="apk-counter__file">Android APK &amp; iOS IPA</span>
                  <span className="tag tag--in">v1.1 Offline</span>
                </div>

                <dl className="apk-counter__meta">
                  <div>
                    <dt>Platforms</dt>
                    <dd>
                      Android <span className="mono-val">8.0+</span> · iOS{' '}
                      <span className="mono-val">16+</span>
                    </dd>
                  </div>
                  <div>
                    <dt>First open</dt>
                    <dd>Zero demo data · Saved locally</dd>
                  </div>
                </dl>

                <div className="hero__actions">
                  <a
                    className="btn btn--primary"
                    href={APK_DOWNLOAD_URL}
                    download="FLOW-Money-Tracker.apk"
                  >
                    <DownloadIcon />
                    Download APK
                  </a>
                  <a
                    className="btn btn--quiet"
                    href={IOS_IPA_DOWNLOAD_URL}
                    download="FLOW-Money-Tracker.ipa"
                  >
                    <DownloadIcon />
                    Download iOS (.ipa)
                  </a>
                  <a className="btn btn--quiet" href="/home">
                    Try web app
                  </a>
                </div>
              </div>
            </div>

            <div className="hero__screens">
              <figure className="screen-card">
                <div
                  className="screen-card__slot"
                  data-slot="hero-personal"
                  data-kind="product"
                  data-alt="FLOW Personal Home screen showing ₱33,770 balance, quick log controls, peeking 3D Flow mascot, and recent entries"
                >
                  <img
                    src={homeDefaultImg}
                    width={780}
                    height={1688}
                    alt="FLOW Android Personal home screen displaying a ₱33,770 balance, four circular quick actions, peeking 3D Flow mascot, and recent spending logs"
                    fetchPriority="high"
                  />
                </div>
                <figcaption className="screen-card__bar">
                  <span className="screen-card__label">Personal ledger</span>
                  <span className="screen-card__note">Offline home</span>
                </figcaption>
              </figure>

              <figure className="screen-card">
                <div
                  className="screen-card__slot"
                  data-slot="hero-business"
                  data-kind="product"
                  data-alt="FLOW Site Works Co. isolated business summary screen showing ₱3,300 breakdown and highlighted exact items"
                >
                  <img
                    src={summaryBusinessImg}
                    width={780}
                    height={1688}
                    alt="FLOW Android Business summary screen for Site Works Co. showing ₱3,300 total and highlighted expense origins"
                    fetchPriority="high"
                  />
                </div>
                <figcaption className="screen-card__bar">
                  <span className="screen-card__label">Site Works Co.</span>
                  <span className="screen-card__note">Isolated business</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* Stage 1.0: Before & After on paper-2 surface */}
        <section id="themes" className="stage-themes" aria-labelledby="themes-heading">
          <div className="container">
            <div className="section-head">
              <h2 id="themes-heading">1.0 Lemon paper to pure ink</h2>
              <p className="lead section-head__lead">
                Toggle warm cream surfaces and slate accents into architectural monochrome anytime.
              </p>
            </div>

            <div className="compare-pair">
              <figure className="screen-card">
                <div
                  className="screen-card__slot"
                  data-slot="theme-default"
                  data-kind="product"
                  data-alt="FLOW Android Statistics screen in Default lemon-cream theme with warm chart highlights"
                >
                  <img
                    src={insightsDefaultImg}
                    width={780}
                    height={1688}
                    alt="FLOW Android Statistics screen in Default lemon-cream theme showing weekly spending peaks and category shares"
                    loading="lazy"
                  />
                </div>
                <figcaption className="screen-card__bar">
                  <span className="screen-card__label">Default lemon paper</span>
                  <span className="screen-card__note">Before</span>
                </figcaption>
              </figure>

              <figure className="screen-card">
                <div
                  className="screen-card__slot"
                  data-slot="theme-mono"
                  data-kind="product"
                  data-alt="FLOW Android Statistics screen in Monochrome theme with pure black, white, and gray ink"
                >
                  <img
                    src={insightsMonoImg}
                    width={780}
                    height={1688}
                    alt="FLOW Android Statistics screen in architectural Monochrome theme with neutral grayscale chart and cards"
                    loading="lazy"
                  />
                </div>
                <figcaption className="screen-card__bar">
                  <span className="screen-card__label">Monochrome ink</span>
                  <span className="screen-card__note">After</span>
                </figcaption>
              </figure>
            </div>

            <dl className="compare-notes">
              <div className="compare-notes__item">
                <dt>Zero colour noise</dt>
                <dd>Cream surfaces shift to neutral paper and black ink.</dd>
              </div>
              <div className="compare-notes__item">
                <dt>Grayscale 3D Flow</dt>
                <dd>Mascot renders follow monochrome mode automatically.</dd>
              </div>
              <div className="compare-notes__item">
                <dt>Saved on Android</dt>
                <dd>Preference persists locally with zero launch flash.</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Stage 2.0: Switcher defaulting to Flow AI */}
        <section id="workflow" className="stage-switcher" aria-labelledby="workflow-heading">
          <div className="container">
            <div className="section-head section-head--stack">
              <h2 id="workflow-heading">2.0 Flow AI, tank, and summaries</h2>
              <p className="lead section-head__lead">
                Switch between four real Android screens bundled inside the signed APK.
              </p>
            </div>

            <div className="switcher">
              <div className="switcher__tabs" role="tablist" aria-label="FLOW Android screens">
                {STAGE_TABS.map((tab, index) => {
                  const selected = tab.id === activeStage.id;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      className="switcher__tab"
                      type="button"
                      role="tab"
                      id={`tab-${tab.id}`}
                      aria-selected={selected}
                      aria-controls={`panel-${tab.id}`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setActiveTabId(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(index, e)}
                    >
                      {tab.tabLabel}
                    </button>
                  );
                })}
              </div>

              <div
                className="switcher__panel"
                role="tabpanel"
                id={`panel-${activeStage.id}`}
                aria-labelledby={`tab-${activeStage.id}`}
              >
                <figure className="screen-card switcher__screen">
                  <div
                    className="screen-card__slot"
                    data-slot={activeStage.slotName}
                    data-kind="product"
                    data-alt={activeStage.slotAlt}
                  >
                    <img
                      src={activeStage.imgSrc}
                      width={780}
                      height={1688}
                      alt={activeStage.imgAlt}
                      loading="lazy"
                    />
                  </div>
                  <figcaption className="screen-card__bar">
                    <span className="screen-card__label">{activeStage.caption}</span>
                    <span className="screen-card__note">{activeStage.captionNote}</span>
                  </figcaption>
                </figure>

                <div className="switcher__body">
                  <div>
                    <h3 className="switcher__heading">{activeStage.heading}</h3>
                    <p className="switcher__summary">{activeStage.summary}</p>
                  </div>

                  <dl className="switcher__facts">
                    {activeStage.facts.map((fact) => (
                      <div key={fact.term} className="switcher__fact">
                        <dt>{fact.term}</dt>
                        <dd>{fact.detail}</dd>
                      </div>
                    ))}
                  </dl>

                  <div className="switcher__foot">
                    <span>{activeStage.footLeft}</span>
                    <span className="mono-val">{activeStage.footRight}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stage 3.0: Table of offline mobile specs */}
        <section id="specs" className="stage-specs" aria-labelledby="specs-heading">
          <div className="container">
            <div className="section-head">
              <h2 id="specs-heading">3.0 Offline mobile build specs</h2>
              <p className="lead section-head__lead">
                Native Android APK, native iOS IPA, and full-screen iPhone Safari web app with
                persistent on-device storage.
              </p>
            </div>

            <table className="spec-table">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Details</th>
                  <th scope="col">Spec</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Android APK</td>
                  <td>
                    Direct install (<span className="mono-val">com.raianvallejo.flow</span>)
                  </td>
                  <td className="mono-val">Android 8.0+</td>
                  <td>
                    <span className="tag tag--in">Ready</span>
                  </td>
                </tr>
                <tr>
                  <td>iOS IPA</td>
                  <td>
                    Native Capacitor package (<span className="mono-val">FLOW-Money-Tracker.ipa</span>)
                  </td>
                  <td className="mono-val">iOS 16+</td>
                  <td>
                    <span className="tag tag--in">Ready</span>
                  </td>
                </tr>
                <tr>
                  <td>First open</td>
                  <td>Intro &rarr; Onboarding &rarr; Setup &rarr; Home (zero pre-filled data)</td>
                  <td>From scratch</td>
                  <td>
                    <span className="tag tag--in">Included</span>
                  </td>
                </tr>
                <tr>
                  <td>Storage</td>
                  <td>Dual local persistence (localStorage + IndexedDB), JSON &amp; CSV export</td>
                  <td>100% Offline</td>
                  <td>
                    <span className="tag tag--in">Included</span>
                  </td>
                </tr>
                <tr>
                  <td>Currencies</td>
                  <td>Peso plus four currencies</td>
                  <td className="mono-val">PHP, USD, EUR, JPY, SGD</td>
                  <td>
                    <span className="tag tag--in">Included</span>
                  </td>
                </tr>
                <tr>
                  <td>Flow AI</td>
                  <td>Local brain, optional Gemini key</td>
                  <td>No server</td>
                  <td>
                    <span className="tag tag--out">Optional</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Stage 4.0: Creator Credits */}
        <section id="creator" className="stage-creator" aria-labelledby="creator-heading">
          <div className="container creator-layout">
            <div>
              <h2 id="creator-heading">4.0 Built by Raian Vallejo</h2>
              <p className="lead creator-head__lead">
                Designed, built, and 3D sculpted independently.
              </p>
            </div>

            <dl className="credit-rows">
              <div className="credit-row">
                <dt>Developer</dt>
                <dd>
                  <span className="credit-row__strong">Raian Lee D. Vallejo</span>
                  Creator of FLOW, its offline ledger, Flow AI, Aquarium, and APK.
                </dd>
              </div>
              <div className="credit-row">
                <dt>3D mascot</dt>
                <dd>
                  <span className="credit-row__strong">Blender 4.5.3 LTS</span>
                  Hand-sculpted <span className="mono-val">flow-mascot.glb</span> rendered live on Android.
                </dd>
              </div>
              <div className="credit-row">
                <dt>GitHub</dt>
                <dd>
                  <span className="credit-row__strong">
                    <a
                      className="text-link"
                      href={GITHUB_PROFILE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      github.com/Ranled
                    </a>
                  </span>
                  APK releases at{' '}
                  <a
                    className="text-link"
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    github.com/Ranled/flow
                  </a>
                  .
                </dd>
              </div>
              <div className="credit-row">
                <dt>Contact</dt>
                <dd>
                  <span className="credit-row__strong">
                    <a className="text-link" href={`mailto:${CREATOR_EMAIL}`}>
                      {CREATOR_EMAIL}
                    </a>
                  </span>
                  Direct email for Android feedback or issues.
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Stage 5.0: Open ruled Offer close beside Aquarium screen */}
        <section id="install" className="stage-install" aria-labelledby="install-heading">
          <div className="container">
            <div className="install-offer__top">
              <h2 id="install-heading">5.0 Install FLOW on Android or iOS</h2>
              <div className="install-platform-tabs" role="tablist" aria-label="Install platform">
                <button
                  type="button"
                  role="tab"
                  aria-selected={installPlatform === 'android'}
                  className={`install-platform-tab${installPlatform === 'android' ? ' is-active' : ''}`}
                  onClick={() => setInstallPlatform('android')}
                >
                  Android APK
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={installPlatform === 'ios'}
                  className={`install-platform-tab${installPlatform === 'ios' ? ' is-active' : ''}`}
                  onClick={() => setInstallPlatform('ios')}
                >
                  iOS (.ipa &amp; iPhone)
                </button>
              </div>
            </div>

            <div className="install-offer__body">
              <div>
                {installPlatform === 'android' ? (
                  <ol className="install-steps">
                    <li>
                      <div>
                        <h3>Download the APK</h3>
                        <p>
                          Save <span className="mono-val">FLOW-Money-Tracker.apk</span> directly to
                          your Android phone.
                        </p>
                      </div>
                    </li>
                    <li>
                      <div>
                        <h3>Approve install</h3>
                        <p>Open the APK file and allow your browser or Files app to install it.</p>
                      </div>
                    </li>
                    <li>
                      <div>
                        <h3>Set up from scratch</h3>
                        <p>
                          Watch Flow&apos;s launch intro, pick your currency &amp; first wallet, and
                          start saving locally offline.
                        </p>
                      </div>
                    </li>
                  </ol>
                ) : (
                  <ol className="install-steps">
                    <li>
                      <div>
                        <h3>Download the iOS IPA</h3>
                        <p>
                          Download <span className="mono-val">FLOW-Money-Tracker.ipa</span> and
                          install to your iPhone with AltStore, Sideloadly, or Xcode for 100%
                          offline native storage.
                        </p>
                      </div>
                    </li>
                    <li>
                      <div>
                        <h3>Or add instantly in Safari</h3>
                        <p>
                          On iPhone Safari, open <a className="text-link" href="/home">FLOW</a>, tap
                          Share &rarr; <strong>Add to Home Screen</strong> for an instant
                          full-screen app icon with zero Mac needed.
                        </p>
                      </div>
                    </li>
                    <li>
                      <div>
                        <h3>Set up from scratch</h3>
                        <p>
                          Complete the 3-step onboarding (currency, mode, first wallet, pet name)
                          and every entry stays saved on your iPhone.
                        </p>
                      </div>
                    </li>
                  </ol>
                )}

                <div className="install-offer__actions">
                  <a
                    className="btn btn--primary"
                    href={APK_DOWNLOAD_URL}
                    download="FLOW-Money-Tracker.apk"
                  >
                    <DownloadIcon />
                    Download Android APK
                  </a>
                  <a
                    className="btn btn--quiet"
                    href={IOS_IPA_DOWNLOAD_URL}
                    download="FLOW-Money-Tracker.ipa"
                  >
                    <DownloadIcon />
                    Download iOS IPA
                  </a>
                  <a
                    className="btn btn--quiet"
                    href={RELEASES_INSPECT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View Release on GitHub
                  </a>
                </div>
              </div>

              <figure className="screen-card install-offer__screen">
                <div
                  className="screen-card__slot"
                  data-slot="close-aquarium"
                  data-kind="product"
                  data-alt="FLOW Android Aquarium screen showing five named fish swimming in live 60fps tank"
                >
                  <img
                    src={aquariumImg}
                    width={780}
                    height={1688}
                    alt="FLOW Android Aquarium screen with five named swimming Flow fish"
                    loading="lazy"
                  />
                </div>
                <figcaption className="screen-card__bar">
                  <span className="screen-card__label">Flow Aquarium</span>
                  <span className="screen-card__note">Offline pet</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>
      </main>

      {/* Mast footer */}
      <footer className="site-footer">
        <div className="container">
          <div className="site-footer__mast" aria-hidden="true">
            FLOW
          </div>
          <div className="site-footer__bar">
            <ul className="site-footer__links">
              <li>
                <a href="#themes">Themes</a>
              </li>
              <li>
                <a href="#workflow">Screens</a>
              </li>
              <li>
                <a href="#specs">App specs</a>
              </li>
              <li>
                <a href="#creator">Credits</a>
              </li>
              <li>
                <a href={APK_DOWNLOAD_URL} download="FLOW-Money-Tracker.apk">
                  Android APK
                </a>
              </li>
              <li>
                <a href={IOS_IPA_DOWNLOAD_URL} download="FLOW-Money-Tracker.ipa">
                  iOS IPA
                </a>
              </li>
              <li>
                <a href={GITHUB_PROFILE_URL} target="_blank" rel="noopener noreferrer">
                  GitHub (@Ranled)
                </a>
              </li>
            </ul>
            <p className="site-footer__credit">Created by Raian Lee D. Vallejo (@Ranled).</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
