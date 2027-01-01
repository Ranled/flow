import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Clock,
  Contrast,
  Link2,
  Lock,
  Sparkles,
  Sun,
  WifiOff,
} from 'lucide-react';
import flowIconImg from '../landing/assets/flow-icon.png';
import creatorIconImg from '../landing/assets/creator-icon.png';
import mascotHappyImg from '../landing/assets/flow-3d-happy.png';
import { BetaRegistrationForm } from './BetaRegistrationForm';
import {
  CREATOR_EMAIL,
  detectPreferredPlatform,
  getShareableBetaUrl,
} from './betaRegistration';
import './BetaRegisterRoute.css';

const STEPS = [
  {
    num: '01',
    title: 'Submit in 20 seconds',
    desc: 'Pick Android or iOS, type your name, and tap to complete your Gmail or email.',
  },
  {
    num: '02',
    title: 'Get your private invite',
    desc: 'Raian adds your Gmail to Google Play Closed Testing and emails your opt-in link.',
  },
  {
    num: '03',
    title: 'Install & help shape FLOW',
    desc: 'Use FLOW naturally for 14 days and share quick ideas before public Play Store launch.',
  },
] as const;

const PERKS = [
  {
    icon: WifiOff,
    title: '100% Offline & Private',
    desc: 'No account login, no bank links, and zero cloud tracking.',
  },
  {
    icon: Sparkles,
    title: 'Full App Access — Free',
    desc: 'Wallets, Business ledgers, Savings Goals, Local AI & 3D Aquarium.',
  },
  {
    icon: Lock,
    title: 'Your Data Stays Yours',
    desc: 'Export JSON backups, CSV sheets, or PNG receipts anytime.',
  },
] as const;

export function BetaRegisterRoute() {
  const location = useLocation();
  const initialPlatform = detectPreferredPlatform(location.search);

  const [theme, setTheme] = useState<'default' | 'monochrome'>(() => {
    try {
      return localStorage.getItem('flow:landing-theme') === 'monochrome'
        ? 'monochrome'
        : 'default';
    } catch {
      return 'default';
    }
  });
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    document.title = 'Join FLOW Beta — Early Tester Registration';
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'monochrome' ? 'default' : 'monochrome';
      try {
        localStorage.setItem('flow:landing-theme', next);
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  const handleCopyUrl = async () => {
    const url = getShareableBetaUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      window.prompt('Share this FLOW Beta registration link:', url);
    }
  };

  return (
    <div className="flow-landing-root flow-beta-page" data-landing-theme={theme}>
      <div className="flow-beta-container">
        {/* Clean Minimal Header */}
        <header className="flow-beta-topbar">
          <Link to="/" className="flow-beta-brand" aria-label="Back to FLOW home page">
            <img src={flowIconImg} alt="FLOW Official App Icon" width={40} height={40} />
            <div className="flow-beta-brand-text">
              <span className="flow-beta-brand-name">FLOW</span>
              <span className="flow-beta-brand-pill">Beta Program</span>
            </div>
          </Link>

          <div className="flow-beta-topbar-actions">
            <button
              type="button"
              className="flow-beta-top-btn"
              onClick={handleCopyUrl}
              title="Copy link to this beta registration page"
            >
              {copiedUrl ? <Check size={15} /> : <Link2 size={15} />}
              <span>{copiedUrl ? 'Copied!' : 'Copy Link'}</span>
            </button>

            <Link to="/" className="flow-beta-top-btn" aria-label="Explore FLOW">
              <ArrowLeft size={15} />
              <span className="flow-beta-hide-xs">Explore FLOW</span>
            </Link>

            <button
              type="button"
              className="flow-beta-theme-btn"
              onClick={toggleTheme}
              title="Switch between Vibrant Orange and Monochrome Ink"
              aria-label={
                theme === 'monochrome'
                  ? 'Switch to Vibrant Orange theme'
                  : 'Switch to Monochrome Ink theme'
              }
            >
              {theme === 'monochrome' ? <Sun size={16} /> : <Contrast size={16} />}
            </button>
          </div>
        </header>

        {/* Compact Mobile-First Intro (Hidden on Desktop where Left Column carries the Hero) */}
        <section className="flow-beta-mobile-hero" aria-label="Beta registration summary">
          <div className="flow-beta-mobile-hero-row">
            <img
              src={mascotHappyImg}
              alt="Happy 3D Flow mascot"
              className="flow-beta-mobile-mascot"
              width={64}
              height={64}
            />
            <div>
              <span className="flow-beta-eyebrow">
                <span className="flow-beta-live-dot" aria-hidden="true" />
                Android Closed Beta Open
              </span>
              <h1>Join the FLOW Beta</h1>
              <p>Takes 20 seconds · 100% free, private &amp; offline.</p>
            </div>
          </div>
        </section>

        {/* Main Shell: Info Column + Elevated Registration Card */}
        <main className="flow-beta-shell">
          {/* Registration Card (Order 1 on Mobile, Column 2 on Desktop) */}
          <section
            className="flow-beta-form-column"
            aria-labelledby="beta-register-card-title"
          >
            <div className="flow-beta-card">
              <div className="flow-beta-card-head">
                <div>
                  <h2 id="beta-register-card-title">Beta Tester Registration</h2>
                  <p>Enter your details below to get your private invite.</p>
                </div>
                <span className="flow-beta-time-pill">
                  <Clock size={13} aria-hidden="true" />
                  ~20 sec
                </span>
              </div>

              <BetaRegistrationForm
                initialPlatform={initialPlatform}
                variant="full"
                idPrefix="dedicated-beta"
              />
            </div>
          </section>

          {/* Info & Trust Column (Order 2 on Mobile, Column 1 on Desktop) */}
          <aside className="flow-beta-info-column" aria-label="About the FLOW Beta Program">
            <div className="flow-beta-desktop-hero">
              <span className="flow-beta-eyebrow">
                <span className="flow-beta-live-dot" aria-hidden="true" />
                Android Closed Beta Open · iOS Waitlist
              </span>
              <h1>Be one of the first to test FLOW.</h1>
              <p className="flow-beta-lead">
                FLOW is a fast, 100% offline personal &amp; business money tracker with Savings Goals,
                Local Flow AI, and a live 3D Aquarium. Join our early tester group and help polish
                FLOW before public Google Play launch.
              </p>
            </div>

            {/* 3-Step Visual Guide */}
            <div className="flow-beta-info-card">
              <h2 className="flow-beta-info-title">How beta access works</h2>
              <ol className="flow-beta-steps">
                {STEPS.map((step) => (
                  <li key={step.num} className="flow-beta-step">
                    <span className="flow-beta-step-num mono" aria-hidden="true">
                      {step.num}
                    </span>
                    <div>
                      <strong>{step.title}</strong>
                      <p>{step.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Key Reassurances */}
            <div className="flow-beta-perks-grid">
              {PERKS.map((perk) => {
                const Icon = perk.icon;
                return (
                  <div key={perk.title} className="flow-beta-perk-card">
                    <span className="flow-beta-perk-icon" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <div>
                      <strong>{perk.title}</strong>
                      <p>{perk.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mascot + Founder Strip */}
            <div className="flow-beta-founder-card">
              <img
                src={creatorIconImg}
                alt="Raian Lee D. Vallejo creator icon"
                className="flow-beta-founder-avatar"
                width={46}
                height={46}
              />
              <div className="flow-beta-founder-copy">
                <strong>Built personally by Raian Lee D. Vallejo</strong>
                <span>
                  Every beta invite is sent personally. Questions? Email{' '}
                  <a href={`mailto:${CREATOR_EMAIL}`}>{CREATOR_EMAIL}</a>
                </span>
              </div>
              <img
                src={mascotHappyImg}
                alt="Happy 3D Flow companion"
                className="flow-beta-founder-mascot"
                width={58}
                height={58}
              />
            </div>
          </aside>
        </main>

        <footer className="flow-beta-footer">
          <div>
            <strong>FLOW</strong> · Pocket Ledger, Savings Goals &amp; Multi-Business Tracker
          </div>
          <nav className="flow-beta-footer-links" aria-label="Footer navigation">
            <Link to="/">Full Overview</Link>
            <a href="/privacy" target="_blank" rel="noreferrer">
              Privacy Policy
            </a>
            <a href={`mailto:${CREATOR_EMAIL}`}>Contact Creator</a>
          </nav>
        </footer>
      </div>
    </div>
  );
}
