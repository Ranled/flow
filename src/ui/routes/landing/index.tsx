import { useEffect, useState, type FormEvent } from 'react';
import type { FishColorId, SuitColorId } from '../../../core/types';
import { FlowLiveCharacter, type FlowExpression } from '../../mascot/FlowLiveCharacter';
import flowIconImg from './assets/flow-icon.png';
import creatorIconImg from './assets/creator-icon.png';
import mascotCoachImg from './assets/flow-3d-coach.png';
import mascotHappyImg from './assets/flow-3d-happy.png';
import mascotFocusedImg from './assets/flow-3d-focused.png';
import mascotPeekingImg from './assets/flow-3d-peeking.png';
import homeDefaultImg from './assets/home-default-phone.png';
import summaryBusinessImg from './assets/summary-populated-phone.png';
import insightsDefaultImg from './assets/insights-phone.png';
import chatAiImg from './assets/chat-ai-phone.png';
import aquariumImg from './assets/aquarium-phone.png';
import homeMonoImg from './assets/home-monochrome-phone.png';
import './LandingRoute.css';

const CREATOR_EMAIL = 'vallejoraianlee@gmail.com';
// Public Web3Forms access key (reads VITE_WEB3FORMS_ACCESS_KEY if set in Vercel, otherwise uses default public key)
const WEB3FORMS_ACCESS_KEY =
  (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY as string | undefined)?.trim() ||
  '3ee8b10b-a322-4ebb-9d1a-3835608ab9d3';

const FISH_OPTIONS: ReadonlyArray<{
  id: FishColorId;
  name: string;
  label: string;
  gradient: string;
}> = [
  { id: 'orange', name: 'Orange', label: 'Orange · Classic koi', gradient: 'radial-gradient(circle at 32% 28%, #ffd996, #f58426 68%)' },
  { id: 'black', name: 'Black', label: 'Black · Midnight onyx', gradient: 'radial-gradient(circle at 32% 28%, #667085, #242830 68%)' },
  { id: 'red', name: 'Red', label: 'Red · Crimson koi', gradient: 'radial-gradient(circle at 32% 28%, #ff9b8a, #dc352e 68%)' },
  { id: 'yellow', name: 'Yellow', label: 'Yellow · Sunburst gold', gradient: 'radial-gradient(circle at 32% 28%, #fef08a, #eab308 68%)' },
  { id: 'purple', name: 'Purple', label: 'Purple · Amethyst fin', gradient: 'radial-gradient(circle at 32% 28%, #d8b4fe, #7c3aed 68%)' },
];

const SUIT_OPTIONS: ReadonlyArray<{
  id: SuitColorId;
  name: string;
  label: string;
  bg: string;
  tie: string;
}> = [
  { id: 'brown', name: 'Brown', label: 'Brown · Warm wool', bg: 'linear-gradient(135deg, #7d5b42, #593e2b)', tie: '#436496' },
  { id: 'black', name: 'Black', label: 'Black · Obsidian', bg: 'linear-gradient(135deg, #1f2229, #111318)', tie: '#b8323e' },
  { id: 'purple', name: 'Purple', label: 'Purple · Royal plum', bg: 'linear-gradient(135deg, #5c3a82, #3e235c)', tie: '#a78bfa' },
  { id: 'blue', name: 'Blue', label: 'Blue · Classic navy', bg: 'linear-gradient(135deg, #254e96, #163366)', tie: '#60a5fa' },
];

const CURRENCIES = [
  { code: 'PHP', symbol: '₱', label: 'PHP (₱)', sample: '₱33,770.00' },
  { code: 'USD', symbol: '$', label: 'USD ($)', sample: '$615.40' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)', sample: '€568.20' },
  { code: 'JPY', symbol: '¥', label: 'JPY (¥)', sample: '¥92,400' },
  { code: 'SGD', symbol: 'S$', label: 'SGD (S$)', sample: 'S$824.50' },
] as const;

type ScreenKey = 'home' | 'summary' | 'ai' | 'aquarium' | 'insights' | 'mono';

const SCREENS: Record<
  ScreenKey,
  {
    tab: string;
    img: string;
    alt: string;
    title: string;
    desc: string;
    bullets: ReadonlyArray<[string, string]>;
  }
> = {
  home: {
    tab: 'Wallet Home',
    img: homeDefaultImg,
    alt: 'FLOW Personal Home screen showing balance and quick actions',
    title: 'Instant Wallet Balance & One-Tap Logging',
    desc: 'Open FLOW and immediately see how much money you have across all wallets, log expenses or income in one tap, and let your peeking 3D Flow mascot keep you on pace.',
    bullets: [
      ['Four Quick Actions', 'Log expense, income, wallet transfer, or build a custom summary in seconds.'],
      ['Privacy Blur', 'Hide balances in public with one tap when checking your wallet on the go.'],
      ['100% Offline', 'All entries stay directly on your device with JSON and CSV backup export.'],
    ],
  },
  summary: {
    tab: 'Business Summary',
    img: summaryBusinessImg,
    alt: 'FLOW Custom Business Summary screen showing exact expense items',
    title: 'Multi-Business Isolation & Custom Summaries',
    desc: 'Keep your personal student allowance strictly separate from your business cashflow. Highlight exact expense origins and export clean PNG receipt cards or CSV sheets.',
    bullets: [
      ['Isolated Ledgers', 'Switch between Personal and multiple Business profiles with zero overlap.'],
      ['Exact Origins', 'See every item and vendor printed clearly under each category total.'],
      ['PNG & CSV Export', 'Share clean summary receipts or spreadsheets straight from your device.'],
    ],
  },
  ai: {
    tab: 'Local Flow AI',
    img: chatAiImg,
    alt: 'Talk with Local Flow AI screen with live 3D mascot',
    title: 'Ask Local Flow AI About Your Money Offline',
    desc: 'Ask "Where did my money go this week?" or "Can I afford this?" and Flow AI computes safe daily pace, category shares, and business margins locally on your device.',
    bullets: [
      ['On-Device Brain', 'Analyzes your wallets, spending pace, and goals with zero server required.'],
      ['Live 3D Reactions', 'Your 3D Flow companion shifts expressions in real time as you chat.'],
      ['Optional BYOK', 'Bring your own Gemini API key anytime if you also want cloud replies.'],
    ],
  },
  aquarium: {
    tab: '3D Aquarium',
    img: aquariumImg,
    alt: 'FLOW 3D Aquarium screen with named swimming fish',
    title: 'Flow Aquarium That Grows With Your Savings',
    desc: 'Saving money should feel rewarding. Tap the tank to feed your named 3D Flow fish as your savings grow across six wealth tiers and up to six swimming companions.',
    bullets: [
      ['60fps 3D Tank', 'Smooth interactive water physics and swimming fish running completely offline.'],
      ['Wealth Biology', 'Watch your school evolve from Starter to Rare, Epic, and Sovereign tiers.'],
      ['Custom Names', 'Name every fish companion and inspect its coat and suit live in 3D.'],
    ],
  },
  insights: {
    tab: 'Insights & Goals',
    img: insightsDefaultImg,
    alt: 'FLOW Insights and Savings Goals analytics screen',
    title: 'Savings Goals & Clear Spending Breakdown',
    desc: 'Spot spending leaks before they drain your wallet. Visual category charts and dedicated Savings Goal vaults keep your daily habits aligned with what matters most.',
    bullets: [
      ['Goal Vaults', 'Track progress toward tuition, emergency funds, or business capital.'],
      ['Safe Daily Pace', 'Automatically calculates how much you can safely spend today.'],
      ['Spending Peaks', 'See weekly highs and category percentages at a single glance.'],
    ],
  },
  mono: {
    tab: 'Monochrome Mode',
    img: homeMonoImg,
    alt: 'FLOW Monochrome Ink Mode home screen',
    title: 'Calm Architectural Monochrome Mode',
    desc: 'Prefer zero color distraction? Switch FLOW to pure black ink and crisp white paper across every screen, including the live 3D Flow mascot.',
    bullets: [
      ['One-Tap Switch', 'Toggle between Vibrant Orange and Monochrome Ink anytime.'],
      ['Grayscale 3D Flow', 'Even the 3D mascot adapts smoothly to your chosen theme.'],
      ['Saved Locally', 'Your preference persists instantly with zero launch flicker.'],
    ],
  },
};

const FEATURE_ROWS: ReadonlyArray<{
  name: string;
  dot: string;
  tag: string;
  screen: ScreenKey;
  target: string;
}> = [
  { name: 'Wallet Monitor', dot: '₱', tag: 'Live', screen: 'home', target: '#screens' },
  { name: 'Savings Goals', dot: '◎', tag: 'Vaults', screen: 'insights', target: '#savings-goals' },
  { name: 'Multi-Business', dot: '▤', tag: 'Isolated', screen: 'summary', target: '#screens' },
  { name: 'Local Flow AI', dot: '✦', tag: 'Offline', screen: 'ai', target: '#screens' },
  { name: '3D Flow Aquarium', dot: '≈', tag: '60fps', screen: 'aquarium', target: '#screens' },
  { name: 'Custom Summary', dot: '↗', tag: 'PNG/CSV', screen: 'summary', target: '#screens' },
  { name: 'Privacy & Themes', dot: '◐', tag: 'Blur', screen: 'mono', target: '#screens' },
];

interface GoalVault {
  id: string;
  name: string;
  tag: string;
  saved: number;
  target: number;
}

const INITIAL_VAULTS: GoalVault[] = [
  { id: 'emergency', name: 'Emergency Fund', tag: 'Safety', saved: 15600, target: 20000 },
  { id: 'tuition', name: 'Tuition & School', tag: 'Student', saved: 9600, target: 15000 },
  { id: 'business', name: 'Business Capital', tag: 'Business', saved: 14500, target: 16000 },
  { id: 'gear', name: 'Laptop & Gear', tag: 'Milestone', saved: 4800, target: 12000 },
];

export function LandingRoute() {
  const [fishColor, setFishColor] = useState<FishColorId>('orange');
  const [suitColor, setSuitColor] = useState<SuitColorId>('brown');
  const [expression, setExpression] = useState<FlowExpression>('curious');
  const [pokeSignal, setPokeSignal] = useState(0);
  const [modelReady, setModelReady] = useState(false);
  const [stageSize, setStageSize] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 480 ? 236 : 295,
  );
  const [activeAvatarIdx, setActiveAvatarIdx] = useState(0);
  const [landingTheme, setLandingTheme] = useState<'default' | 'monochrome'>('default');
  const [privacyBlur, setPrivacyBlur] = useState(false);
  const [currencyIdx, setCurrencyIdx] = useState(0);
  const [featureSearch, setFeatureSearch] = useState('');
  const [activeFeatureIdx, setActiveFeatureIdx] = useState(0);
  const [activeScreen, setActiveScreen] = useState<ScreenKey>('home');
  const [iconModalOpen, setIconModalOpen] = useState(false);

  // Dashboard mini goal bars
  const [miniGoals, setMiniGoals] = useState([
    { id: 'emergency', name: 'Safety', pct: 78, tone: '' },
    { id: 'tuition', name: 'School', pct: 64, tone: 'goal-fill--soft' },
    { id: 'business', name: 'Biz', pct: 90, tone: 'goal-fill--dark' },
    { id: 'gear', name: 'Gear', pct: 48, tone: '' },
    { id: 'trip', name: 'Trip', pct: 30, tone: 'goal-fill--soft' },
  ]);

  // Full interactive Savings Goals Studio
  const [vaults, setVaults] = useState<GoalVault[]>(INITIAL_VAULTS);
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('10000');
  const [newGoalSaved, setNewGoalSaved] = useState('1500');

  // Beta registration form
  const [betaName, setBetaName] = useState('');
  const [betaEmail, setBetaEmail] = useState('');
  const [betaRole, setBetaRole] = useState('Student & Business Owner');
  const [betaPlatform, setBetaPlatform] = useState('Android Beta');
  const [betaNote, setBetaNote] = useState('');
  const [betaSending, setBetaSending] = useState(false);
  const [betaSubmitted, setBetaSubmitted] = useState<{ mailto: string; summary: string; sentViaApi: boolean } | null>(null);

  useEffect(() => {
    document.title = 'FLOW | Pocket Ledger, Savings Goals & Beta Access';
    const onResize = () => setStageSize(window.innerWidth < 480 ? 236 : 295);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && iconModalOpen) setIconModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [iconModalOpen]);

  const curr = CURRENCIES[currencyIdx];
  const activeFishMeta = FISH_OPTIONS.find((f) => f.id === fishColor) ?? FISH_OPTIONS[0];
  const activeSuitMeta = SUIT_OPTIONS.find((s) => s.id === suitColor) ?? SUIT_OPTIONS[0];
  const screenData = SCREENS[activeScreen];

  const miniGoalsAvg = Math.round(miniGoals.reduce((a, g) => a + g.pct, 0) / miniGoals.length);
  const totalVaultSaved = vaults.reduce((a, v) => a + v.saved, 0);
  const totalVaultTarget = vaults.reduce((a, v) => a + v.target, 0);
  const overallVaultPct = Math.min(100, Math.round((totalVaultSaved / Math.max(1, totalVaultTarget)) * 100));

  const formatCurr = (val: number) => `${curr.symbol}${val.toLocaleString('en-US')}`;

  const handleTopUpMiniGoal = (id: string) => {
    setMiniGoals((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g;
        const next = g.pct + 10 > 100 ? 25 : g.pct + 10;
        if (next >= 90) setExpression('smile');
        return { ...g, pct: next };
      }),
    );
    setPokeSignal((n) => n + 1);
  };

  const handleAddVaultDeposit = (id: string) => {
    setVaults((prev) =>
      prev.map((v) => (v.id === id ? { ...v, saved: Math.min(v.target, v.saved + 500) } : v)),
    );
    setExpression('smile');
    setPokeSignal((n) => n + 1);
  };

  const handleCreateGoal = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newGoalName.trim();
    if (!trimmed) return;
    const target = Math.max(100, Number(newGoalTarget) || 10000);
    const saved = Math.max(0, Math.min(target, Number(newGoalSaved) || 0));
    setVaults((prev) => [{ id: `custom-${Date.now()}`, name: trimmed, tag: 'Custom', saved, target }, ...prev]);
    setNewGoalName('');
    setNewGoalTarget('10000');
    setNewGoalSaved('1500');
    setExpression('smile');
    setPokeSignal((n) => n + 1);
  };

  const handleBetaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const name = betaName.trim();
    const email = betaEmail.trim();
    if (!name || !email) return;

    const subject = encodeURIComponent(`FLOW Beta Tester Registration: ${name} (${betaPlatform})`);
    const body = encodeURIComponent(
      `Hi Raian,\n\nI would love to join the FLOW Beta!\n\nName: ${name}\nEmail: ${email}\nRole: ${betaRole}\nPlatform: ${betaPlatform}\nNotes / Goals: ${betaNote.trim() || 'Excited to test FLOW!'}\n`,
    );
    const mailto = `mailto:${CREATOR_EMAIL}?subject=${subject}&body=${body}`;

    if (WEB3FORMS_ACCESS_KEY) {
      setBetaSending(true);
      try {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            access_key: WEB3FORMS_ACCESS_KEY,
            subject: `FLOW Beta Tester Registration: ${name} (${betaPlatform})`,
            from_name: 'FLOW Beta Landing Page',
            name,
            email,
            role: betaRole,
            platform: betaPlatform,
            message: betaNote.trim() || 'Excited to test FLOW!',
          }),
        });
        const json = (await res.json()) as { success?: boolean };
        if (json.success) {
          setBetaSubmitted({
            mailto,
            sentViaApi: true,
            summary: `Thanks, ${name}! Your beta request (${email} · ${betaPlatform}) was sent directly to Raian. Watch your inbox for your invite!`,
          });
          setExpression('smile');
          return;
        }
      } catch {
        // Fall back to mailto below
      } finally {
        setBetaSending(false);
      }
    }

    setBetaSubmitted({
      mailto,
      sentViaApi: false,
      summary: `Thanks, ${name}! Your beta invite request for ${email} (${betaPlatform}) is ready. Click below to send it to Raian right away.`,
    });
    setExpression('smile');
    window.location.href = mailto;
  };

  const filteredFeatures = FEATURE_ROWS.filter(
    (f) => !featureSearch.trim() || f.name.toLowerCase().includes(featureSearch.trim().toLowerCase()) || f.tag.toLowerCase().includes(featureSearch.trim().toLowerCase()),
  );

  return (
    <div className="flow-landing-root" data-landing-theme={landingTheme} id="top">
      <div className="page-wrap">
        {/* MAIN TABLET / DESKTOP DASHBOARD SHELL */}
        <div className="app-shell">
          {/* Left Vertical Navigation Rail */}
          <aside className="shell-rail" aria-label="Primary navigation">
            <button
              type="button"
              className="rail-logo"
              onClick={() => setIconModalOpen(true)}
              title="View Official FLOW App Icon"
              aria-label="View Official FLOW App Icon"
            >
              <img src={flowIconImg} alt="FLOW Official App Icon" width={46} height={46} />
            </button>

            <nav className="rail-nav" aria-label="Sections">
              <a className="rail-btn is-active" href="#studio" title="Live 3D & Customizer" aria-label="Live 3D and Customizer">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>
              </a>
              <a className="rail-btn" href="#savings-goals" title="Savings Goals" aria-label="Savings Goals">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></svg>
              </a>
              <a className="rail-btn" href="#features-highlight" title="Highlighted Features" aria-label="Highlighted Features">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></svg>
              </a>
              <a className="rail-btn" href="#story" title="Why I Built FLOW" aria-label="Why I Built FLOW">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>
              </a>
              <a className="rail-btn" href="#screens" title="App Screens" aria-label="App Screens">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" /><line x1="12" y1="18" x2="12.01" y2="18" /></svg>
              </a>
              <a className="rail-btn" href="#beta-register" title="Join Beta Testers" aria-label="Join Beta Testers">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>
              </a>
            </nav>

            <div className="rail-footer">
              <button
                type="button"
                className="theme-pill-vertical"
                onClick={() => setLandingTheme((t) => (t === 'monochrome' ? 'default' : 'monochrome'))}
                title="Toggle Vibrant Orange / Monochrome Ink"
                aria-label="Toggle app theme between Vibrant Orange and Monochrome"
              >
                <span className={`theme-pill-dot ${landingTheme === 'default' ? 'is-on' : ''}`} aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" /></svg>
                </span>
                <span className={`theme-pill-dot ${landingTheme === 'monochrome' ? 'is-on' : ''}`} aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" /></svg>
                </span>
              </button>
              <a className="rail-avatar" href="#story" title="Built by Raian Lee D. Vallejo">
                <img src={creatorIconImg} alt="Raian Lee D. Vallejo creator icon" width={38} height={38} />
              </a>
            </div>
          </aside>

          {/* Top Bar */}
          <header className="shell-topbar">
            <div className="topbar-search">
              <label htmlFor="feature-filter-input" className="sr-only">Search FLOW features</label>
              <input
                id="feature-filter-input"
                type="search"
                value={featureSearch}
                onChange={(e) => setFeatureSearch(e.target.value)}
                placeholder="Search features: savings goals, AI, aquarium..."
                autoComplete="off"
              />
              <span className="topbar-search-icon" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
              </span>
            </div>

            <div className="topbar-actions">
              <span className="pill-badge">
                <span className="status-dot" aria-hidden="true" />
                Android Beta Open
              </span>
              <span className="pill-badge pill-badge--ios">iOS · Coming Soon</span>
              <a className="creator-chip" href="#story">
                <span>Raian Lee D. Vallejo</span>
                <img src={creatorIconImg} alt="Raian Lee D. Vallejo icon" width={28} height={28} />
              </a>
            </div>
          </header>

          {/* Center Main White Canvas */}
          <main className="shell-main" id="studio">
            <div className="stats-header">
              <div className="stats-title-group">
                <span className="stats-eyebrow">FLOW · Pocket Ledger &amp; Multi-Business Tracker</span>
                <h1 className="stats-title">Know where every peso went.</h1>
              </div>

              <div className="stats-kpis" aria-label="Key FLOW app stats">
                <div className="kpi-item">
                  <span className="kpi-icon" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                  </span>
                  <div>
                    <span className="kpi-label">Offline-first speed</span>
                    <span className="kpi-value">100%<span className="kpi-unit">local</span></span>
                  </div>
                </div>

                <div className="kpi-item">
                  <span className="kpi-icon" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>
                  </span>
                  <div>
                    <span className="kpi-label">Built-in currencies</span>
                    <span className="kpi-value">5<span className="kpi-unit">PHP · USD · EUR · JPY · SGD</span></span>
                  </div>
                </div>
              </div>
            </div>

            <div className="filter-bar">
              <div className="filter-pills" role="navigation" aria-label="Quick section jump">
                <a className="filter-pill is-active" href="#studio">3D Customizer</a>
                <a className="filter-pill" href="#savings-goals">Savings Goals</a>
                <a className="filter-pill" href="#features-highlight">Highlighted Features</a>
                <a className="filter-pill" href="#story">Why I Built FLOW</a>
                <a className="filter-pill" href="#screens">Real Screens</a>
              </div>

              <div className="filter-ctas">
                <a className="btn btn--primary" href="#beta-register">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2L11 13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>
                  Try Now · Join Beta
                </a>
              </div>
            </div>

            {/* HERO INTERACTIVE CUSTOMIZER + LIVE 3D FLOW MODEL */}
            <section className="studio-card" aria-label="Customize FLOW web app and live 3D mascot">
              <div className="studio-controls">
                <div className="studio-head">
                  <div>
                    <h2 className="studio-title">Customize Your FLOW</h2>
                    <p className="studio-sub">Try the real web app controls live on the 3D Flow companion.</p>
                  </div>

                  <div className="live-balance-pill" title="Live balance preview responds to currency & privacy blur">
                    <div>
                      <div className="live-balance-label">Wallet Balance</div>
                      <div className={`live-balance-amount mono ${privacyBlur ? 'is-blurred' : ''}`}>
                        {curr.sample}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Fish Coat Color */}
                <div className="customizer-block">
                  <div className="customizer-row-head">
                    <span>Fish Coat Color</span>
                    <span className="customizer-row-val">{activeFishMeta.label}</span>
                  </div>
                  <div className="swatch-row" role="radiogroup" aria-label="Fish coat color">
                    {FISH_OPTIONS.map((item) => {
                      const active = fishColor === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`fish-swatch ${active ? 'is-active' : ''}`}
                          aria-checked={active}
                          role="radio"
                          onClick={() => {
                            setFishColor(item.id);
                            setPokeSignal((n) => n + 1);
                          }}
                        >
                          <span className="swatch-orb" style={{ background: item.gradient }} />
                          {item.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tailored Suit Color */}
                <div className="customizer-block">
                  <div className="customizer-row-head">
                    <span>Tailored Suit</span>
                    <span className="customizer-row-val">{activeSuitMeta.label}</span>
                  </div>
                  <div className="swatch-row" role="radiogroup" aria-label="Tailored suit color">
                    {SUIT_OPTIONS.map((suit) => {
                      const active = suitColor === suit.id;
                      return (
                        <button
                          key={suit.id}
                          type="button"
                          className={`suit-swatch ${active ? 'is-active' : ''}`}
                          aria-checked={active}
                          role="radio"
                          onClick={() => {
                            setSuitColor(suit.id);
                            setPokeSignal((n) => n + 1);
                          }}
                        >
                          <span
                            className="suit-chip"
                            style={{ background: suit.bg, ['--tie-color' as string]: suit.tie }}
                          />
                          {suit.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* App Theme, Currency & Privacy Blur Controls (Clean SVG Icons) */}
                <div className="quick-toggles">
                  <button
                    type="button"
                    className={`mini-toggle ${landingTheme === 'monochrome' ? 'is-active' : ''}`}
                    onClick={() => setLandingTheme((t) => (t === 'monochrome' ? 'default' : 'monochrome'))}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor" /><circle cx="17.5" cy="10.5" r=".5" fill="currentColor" /><circle cx="8.5" cy="7.5" r=".5" fill="currentColor" /><circle cx="6.5" cy="12.5" r=".5" fill="currentColor" /><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" /></svg>
                    <span>{landingTheme === 'monochrome' ? 'Monochrome Ink' : 'Vibrant Orange'}</span>
                  </button>
                  <button
                    type="button"
                    className={`mini-toggle ${privacyBlur ? 'is-active' : ''}`}
                    onClick={() => setPrivacyBlur((b) => !b)}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
                    <span>{privacyBlur ? 'Privacy Blur: On' : 'Privacy Blur: Off'}</span>
                  </button>
                  <button
                    type="button"
                    className="mini-toggle"
                    onClick={() => setCurrencyIdx((i) => (i + 1) % CURRENCIES.length)}
                    title="Switch currency"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 15V9h3.5a2 2 0 0 1 0 4H9.5" /><path d="M8 11h7" /></svg>
                    <span>{curr.label}</span>
                  </button>
                </div>
              </div>

              {/* Center: Live Flowy 3D Model Canvas with Skeleton Loader */}
              <div
                className={`flow-3d-stage ${modelReady ? 'is-3d-ready' : ''}`}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <div className="flow-3d-skeleton" role="status" aria-live="polite" aria-hidden={modelReady}>
                  <div className="skeleton-mascot-shape" aria-hidden="true">
                    <div className="skeleton-fin" />
                    <div className="skeleton-body" />
                    <div className="skeleton-suit" />
                  </div>
                  <div className="skeleton-caption">
                    <span className="skeleton-spinner" aria-hidden="true" />
                    <span>Loading 3D Flow...</span>
                  </div>
                </div>
                <FlowLiveCharacter
                  expression={expression}
                  fishColor={fishColor}
                  suitColor={suitColor}
                  size={stageSize}
                  interactive
                  pokeSignal={pokeSignal}
                  onReady={() => setModelReady(true)}
                />
                <span className="flow-3d-badge">Live 3D · Drag or tap</span>
              </div>

              {/* Right: Expression / Mood Rail (Clean SVG Icons) */}
              <div className="studio-mood-rail" role="group" aria-label="Live 3D Flow expressions">
                <button
                  type="button"
                  className={`mood-btn ${expression === 'curious' ? 'is-active' : ''}`}
                  onClick={() => setExpression('curious')}
                  title="Curious (Default)"
                  aria-label="Curious expression"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
                </button>
                <button
                  type="button"
                  className={`mood-btn ${expression === 'smile' ? 'is-active' : ''}`}
                  onClick={() => setExpression('smile')}
                  title="Happy / Goal Hit"
                  aria-label="Happy expression"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" /></svg>
                </button>
                <button
                  type="button"
                  className={`mood-btn ${expression === 'thinking' ? 'is-active' : ''}`}
                  onClick={() => setExpression('thinking')}
                  title="Thinking / Flow AI"
                  aria-label="Thinking expression"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18h6" /><path d="M10 22h4" /><path d="M12 2a7 7 0 0 0-4 12.7V16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-1.3A7 7 0 0 0 12 2z" /></svg>
                </button>
                <button
                  type="button"
                  className={`mood-btn ${expression === 'surprised' ? 'is-active' : ''}`}
                  onClick={() => setExpression('surprised')}
                  title="Surprised"
                  aria-label="Surprised expression"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="15.5" r="1.7" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" /></svg>
                </button>
                <button
                  type="button"
                  className="mood-btn"
                  onClick={() => setPokeSignal((n) => n + 1)}
                  title="Poke Flow"
                  aria-label="Poke Flow animation"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3z" /></svg>
                </button>
              </div>
            </section>

            {/* BOTTOM 3-CARD BENTO ROW */}
            <div className="bento-bottom">
              {/* Card 1: Savings Goals */}
              <section className="bento-card" id="goals-card" aria-labelledby="goals-heading">
                <div className="bento-head">
                  <div>
                    <h2 className="bento-title" id="goals-heading">Savings Goals</h2>
                    <p className="bento-sub">Tap any bar to top up live</p>
                  </div>
                  <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--brand-orange)' }}>
                    {miniGoalsAvg}% avg
                  </span>
                </div>

                <div className="goals-bars">
                  {miniGoals.map((goal) => (
                    <button
                      key={goal.id}
                      type="button"
                      className="goal-col"
                      onClick={() => handleTopUpMiniGoal(goal.id)}
                    >
                      <span className="goal-track">
                        <span className={`goal-fill ${goal.tone}`} style={{ height: `${goal.pct}%` }}>
                          <span className="goal-pct">{goal.pct}%</span>
                        </span>
                      </span>
                      <span className="goal-name">{goal.name}</span>
                    </button>
                  ))}
                </div>

                <div className="goal-hint">
                  <a href="#savings-goals" style={{ color: 'var(--brand-orange-deep)', fontWeight: 700 }}>
                    Open full Savings Goals →
                  </a>
                  <span>+10% tap</span>
                </div>
              </section>

              {/* Card 2: Founder Story + Cashflow Pulse */}
              <section className="bento-card" aria-labelledby="why-heading">
                <div className="bento-head">
                  <div>
                    <h2 className="bento-title" id="why-heading">Why FLOW Exists</h2>
                    <p className="bento-sub">Built by a student &amp; business owner</p>
                  </div>
                  <a href="#story" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--brand-orange)' }}>
                    Read story →
                  </a>
                </div>

                <div className="story-stack">
                  <div className="story-mini-top">
                    <span className="story-mini-tag">Student + Business Owner</span>
                    <p className="story-mini-quote">
                      “I used to spend all day and wonder at night: <strong>where did my money come from, and where did it go?</strong> I built FLOW so I always know my exact wallet balance.”
                    </p>
                  </div>

                  <div className="story-mini-dark">
                    <div className="story-dark-top">
                      <span className="story-dark-label">Daily Wallet Clarity</span>
                      <span className="story-dark-pill">Zero Guesswork</span>
                    </div>
                    <div className="pulse-row">
                      <svg className="pulse-svg" viewBox="0 0 180 48" fill="none" aria-hidden="true">
                        <defs>
                          <linearGradient id="pulseGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#FF6B1A" stopOpacity="0.55" />
                            <stop offset="100%" stopColor="#FF6B1A" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path d="M2 38 L28 28 L52 33 L82 14 L112 22 L144 8 L178 16 L178 46 L2 46 Z" fill="url(#pulseGrad)" />
                        <path d="M2 38 L28 28 L52 33 L82 14 L112 22 L144 8 L178 16" stroke="#FF8533" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                        <circle cx="144" cy="8" r="3.5" fill="#FFFFFF" stroke="#FF6B1A" strokeWidth="2" />
                      </svg>
                      <div style={{ textAlign: 'right' }}>
                        <div className="pulse-stat">+100%</div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--dark-muted)' }}>Tracked origins</div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Card 3: Beta Release */}
              <section className="bento-card" aria-labelledby="beta-mini-heading">
                <div className="bento-head">
                  <div>
                    <h2 className="bento-title" id="beta-mini-heading">Beta Release</h2>
                    <p className="bento-sub">Early access for testers</p>
                  </div>
                </div>

                <div className="beta-visual-card">
                  <div className="beta-visual-top">
                    <span className="beta-chip">Android Beta</span>
                    <span className="beta-chip">iOS Soon</span>
                  </div>

                  <img
                    className="beta-visual-mascot"
                    src={mascotHappyImg}
                    alt="Happy 3D Flow mascot welcoming beta testers"
                    width={88}
                    height={88}
                  />

                  <div className="beta-visual-foot">
                    <div>
                      <strong>Test FLOW Early</strong>
                      <span>Invite beta, no public APK</span>
                    </div>
                    <a className="beta-mini-btn" href="#beta-register">Try Now</a>
                  </div>
                </div>
              </section>
            </div>
          </main>

          {/* RIGHT SIDEBAR */}
          <aside className="shell-sidebar">
            <section className="brand-emblem-card" aria-label="FLOW official app icon and mascot profile icons">
              <button
                type="button"
                className="brand-emblem"
                onClick={() => setIconModalOpen(true)}
                title="Tap to preview the official FLOW App Icon"
                aria-label="Preview the official FLOW App Icon"
              >
                <img src={flowIconImg} alt="FLOW Official App Icon" width={86} height={86} />
              </button>
              <h2 className="brand-emblem-title">FLOW App</h2>
              <p className="brand-emblem-sub">Tap app icon to preview, or tap a mascot below</p>

              <div className="profile-icons-bar" role="group" aria-label="FLOW mascot profile icons">
                {[
                  { img: mascotCoachImg, alt: 'FLOW Coach icon', fish: 'orange' as FishColorId, mood: 'curious' as FlowExpression, title: 'Classic Orange Coach' },
                  { img: mascotHappyImg, alt: 'FLOW Happy icon', fish: 'yellow' as FishColorId, mood: 'smile' as FlowExpression, title: 'Happy Gold Flow' },
                  { img: mascotFocusedImg, alt: 'FLOW Focused icon', fish: 'purple' as FishColorId, mood: 'thinking' as FlowExpression, title: 'Focused Analyst Flow' },
                  { img: mascotPeekingImg, alt: 'FLOW Peeking icon', fish: 'red' as FishColorId, mood: 'surprised' as FlowExpression, title: 'Peeking Crimson Flow' },
                ].map((av, idx) => (
                  <button
                    key={av.title}
                    type="button"
                    className={`avatar-chip ${activeAvatarIdx === idx ? 'is-active' : ''}`}
                    title={av.title}
                    onClick={() => {
                      setActiveAvatarIdx(idx);
                      setFishColor(av.fish);
                      setExpression(av.mood);
                      setPokeSignal((n) => n + 1);
                    }}
                  >
                    <img src={av.img} alt={av.alt} width={40} height={40} />
                  </button>
                ))}
                <a className="avatar-more" href="#beta-register" title="Join Beta Testers" aria-label="Join Beta Testers">+</a>
              </div>
            </section>

            {/* Resources -> All Features */}
            <section className="features-card" id="features-panel" aria-labelledby="features-heading">
              <div className="features-head">
                <h2 id="features-heading">App Features</h2>
                <span>7 Core Modules</span>
              </div>

              <ul className="feature-list">
                {filteredFeatures.map((feat, idx) => (
                  <li key={feat.name}>
                    <button
                      type="button"
                      className={`feature-pill-row ${activeFeatureIdx === idx ? 'is-active' : ''}`}
                      onClick={() => {
                        setActiveFeatureIdx(idx);
                        setActiveScreen(feat.screen);
                        document.querySelector(feat.target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                    >
                      <span className="feature-pill-name">{feat.name}</span>
                      <span className="feature-pill-meta">
                        <span className="feature-dot" aria-hidden="true">{feat.dot}</span>
                        <span className="feature-tag">{feat.tag}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {/* Bottom Dark Beta Card */}
            <section className="beta-dark-card" aria-label="Beta tester registration highlight">
              <div className="beta-dark-meter">
                <strong>Beta v1.0</strong>
                <span>Android Open · iOS Coming Soon</span>
              </div>
              <div className="beta-dark-body">
                <h3>Become a Beta Tester</h3>
                <p>Get early access via email and help shape FLOW before public launch.</p>
                <a className="btn btn--primary" href="#beta-register" style={{ width: '100%' }}>
                  Register for Beta
                </a>
              </div>
            </section>
          </aside>
        </div>

        {/* SECTION 1: INTERACTIVE SAVINGS GOALS STUDIO */}
        <section className="landing-section" id="savings-goals" aria-labelledby="savings-goals-title">
          <div className="section-header">
            <div>
              <span className="stats-eyebrow">Core Feature · Savings Goals</span>
              <h2 className="section-title" id="savings-goals-title">Build your Savings Goals, one deposit at a time</h2>
            </div>
            <p className="section-lead">
              Set dedicated vaults for tuition, emergency funds, business capital, or personal milestones. Try adding deposits or creating your own goal live below.
            </p>
          </div>

          <div className="goals-showcase-grid">
            <div className="goals-vault-list">
              {vaults.map((v) => {
                const pct = Math.min(100, Math.round((v.saved / Math.max(1, v.target)) * 100));
                return (
                  <article key={v.id} className="vault-card">
                    <div className="vault-top">
                      <h3 className="vault-name">{v.name}</h3>
                      <span className="vault-badge">{v.tag}</span>
                    </div>
                    <div className="vault-amounts">
                      <span className="vault-saved mono">{formatCurr(v.saved)}</span>
                      <span className="mono">of {formatCurr(v.target)}</span>
                    </div>
                    <div className="vault-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${v.name} progress`}>
                      <div className="vault-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="vault-actions">
                      <span className="vault-pct-label">{pct >= 100 ? 'Goal Reached!' : `${pct}% funded`}</span>
                      <button type="button" className="vault-add-btn" onClick={() => handleAddVaultDeposit(v.id)}>
                        + Add {formatCurr(500)}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="goal-creator-panel">
              <div className="goals-summary-strip">
                <div>
                  <span>Total Saved Across Vaults</span>
                  <strong className="mono">{formatCurr(totalVaultSaved)}</strong>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span>Overall Goal Progress</span>
                  <strong className="mono">{overallVaultPct}%</strong>
                </div>
              </div>

              <h3>Create a New Savings Goal</h3>
              <p>Experience how FLOW lets you establish and fund new savings targets in seconds.</p>

              <form onSubmit={handleCreateGoal} className="beta-form">
                <div className="field">
                  <label htmlFor="new-goal-name">Goal Name</label>
                  <input
                    id="new-goal-name"
                    type="text"
                    value={newGoalName}
                    onChange={(e) => setNewGoalName(e.target.value)}
                    placeholder="e.g. Laptop Upgrade or Business Stock"
                    required
                  />
                </div>
                <div className="form-row-2">
                  <div className="field">
                    <label htmlFor="new-goal-target">Target Amount ({curr.symbol})</label>
                    <input
                      id="new-goal-target"
                      type="number"
                      min={100}
                      step={100}
                      value={newGoalTarget}
                      onChange={(e) => setNewGoalTarget(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="new-goal-saved">Starting Saved ({curr.symbol})</label>
                    <input
                      id="new-goal-saved"
                      type="number"
                      min={0}
                      step={100}
                      value={newGoalSaved}
                      onChange={(e) => setNewGoalSaved(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn--primary" style={{ width: '100%' }}>
                  + Add Savings Goal Vault
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* SECTION 2: HIGHLIGHTED FEATURES */}
        <section className="landing-section" id="features-highlight" aria-labelledby="features-highlight-title">
          <div className="section-header">
            <div>
              <span className="stats-eyebrow">Highlighted Features</span>
              <h2 className="section-title" id="features-highlight-title">Everything you need to master your money</h2>
            </div>
            <p className="section-lead">
              Designed to be fast, offline, and joyful to open every day so tracking your cashflow feels effortless.
            </p>
          </div>

          <div className="features-highlight-grid">
            <article className="highlight-card highlight-card--featured">
              <div className="highlight-icon" aria-hidden="true">◎</div>
              <h3>Savings Goals &amp; Progress Vaults</h3>
              <p>Create dedicated savings pots for school, emergency reserves, gadgets, or business inventory with live progress bars and milestone celebrations.</p>
            </article>

            <article className="highlight-card">
              <div className="highlight-icon" aria-hidden="true">₱</div>
              <h3>Instant Wallet Monitoring</h3>
              <p>Track cash, e-wallets, and bank accounts in one glance. Always know exactly how much money you have and where every peso went today.</p>
            </article>

            <article className="highlight-card">
              <div className="highlight-icon" aria-hidden="true">▤</div>
              <h3>Personal + Business Separation</h3>
              <p>Keep personal student allowance completely separate from business finances with isolated ledgers and exportable PNG or CSV receipt summaries.</p>
            </article>

            <article className="highlight-card">
              <div className="highlight-icon" aria-hidden="true">✦</div>
              <h3>Local Flow AI Assistant</h3>
              <p>Ask questions about your spending pace, affordability, or business margins directly on your device with zero server required, plus optional Gemini BYOK.</p>
            </article>

            <article className="highlight-card">
              <div className="highlight-icon" aria-hidden="true">≈</div>
              <h3>60fps 3D Flow Companion &amp; Aquarium</h3>
              <p>Customize your live 3D Flow fish coat and tailored suit, and watch your named school of fish evolve across six wealth tiers as your savings grow.</p>
            </article>

            <article className="highlight-card">
              <div className="highlight-icon" aria-hidden="true">◐</div>
              <h3>Privacy Blur &amp; Monochrome Mode</h3>
              <p>Hide your balances in public with one tap, switch between Vibrant Orange and Monochrome Ink anytime, and keep 100% of your data offline on device.</p>
            </article>
          </div>
        </section>

        {/* SECTION 3: FOUNDER'S STORY */}
        <section className="landing-section" id="story" aria-labelledby="story-title">
          <div className="section-header">
            <div>
              <span className="stats-eyebrow">The Story Behind FLOW</span>
              <h2 className="section-title" id="story-title">Built because I kept asking: “Where did my money go?”</h2>
            </div>
            <p className="section-lead">
              Balancing student life and running a business means money moves fast. FLOW was created to turn end of day confusion into instant clarity.
            </p>
          </div>

          <div className="story-grid">
            <div className="story-narrative">
              <div>
                <blockquote>
                  “As both a student and a business owner, I would spend throughout the day on food, supplies, fares, and business expenses. By the end of the day I would look at my wallet and wonder: where did my money come from, and where did my money go?”
                </blockquote>
                <p style={{ marginTop: 14 }}>
                  I did not want another complicated spreadsheet or cloud subscription that locks my own numbers behind an account. I built <strong>FLOW</strong> so I can monitor every wallet in seconds, keep personal allowance separate from business cashflow, know exactly how much money I actually have right now, and steadily build toward my <strong>Savings Goals</strong>.
                </p>
              </div>

              <div className="founder-sig">
                <img src={creatorIconImg} alt="Raian Lee D. Vallejo hand-drawn Go with the FLOW icon" width={52} height={52} loading="lazy" decoding="async" />
                <div>
                  <strong>Raian Lee D. Vallejo</strong>
                  <span>Student, Business Owner &amp; Creator of FLOW</span>
                </div>
              </div>
            </div>

            <div className="story-pillars">
              <article className="pillar-card">
                <span className="pillar-kicker">01 · Wallet Monitoring</span>
                <h3>See every inflow &amp; outflow clearly</h3>
                <p>Track cash, e-wallets, banks, and business accounts offline so you never lose track of a single peso at the end of the day.</p>
              </article>

              <article className="pillar-card pillar-card--accent">
                <span className="pillar-kicker">02 · Savings Goals First</span>
                <h3>Turn small daily savings into real milestones</h3>
                <p>Create dedicated goal vaults for tuition, emergency funds, equipment, or business expansion, and watch your Flow Aquarium grow with your savings.</p>
              </article>

              <article className="pillar-card">
                <span className="pillar-kicker">03 · Personal + Business Separation</span>
                <h3>Zero mixing between school &amp; business funds</h3>
                <p>Switch cleanly between Personal and isolated Business ledgers with custom receipt summaries ready to export as PNG or CSV.</p>
              </article>
            </div>
          </div>
        </section>

        {/* SECTION 4: REAL APP SCREENS GALLERY */}
        <section className="landing-section" id="screens" aria-labelledby="screens-title">
          <div className="section-header">
            <div>
              <span className="stats-eyebrow">Inside the App</span>
              <h2 className="section-title" id="screens-title">Real screens built into FLOW</h2>
            </div>
            <p className="section-lead">
              Explore the actual interface running on Android, from daily wallet home and multi-business summaries to Local Flow AI and the 60fps 3D Aquarium.
            </p>
          </div>

          <div className="screens-showcase">
            <div className="screen-frame">
              <img className="screen-preview-img" src={screenData.img} alt={screenData.alt} loading="lazy" decoding="async" />
            </div>

            <div className="screen-details">
              <div className="screen-tabs" role="tablist" aria-label="FLOW App Screens">
                {(Object.keys(SCREENS) as ScreenKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`screen-tab ${activeScreen === key ? 'is-active' : ''}`}
                    role="tab"
                    aria-selected={activeScreen === key}
                    onClick={() => setActiveScreen(key)}
                  >
                    {SCREENS[key].tab}
                  </button>
                ))}
              </div>

              <div className="screen-copy-card">
                <h3>{screenData.title}</h3>
                <p>{screenData.desc}</p>
                <div className="screen-bullets">
                  {screenData.bullets.map(([t, d]) => (
                    <div key={t} className="screen-bullet">
                      <strong>{t}</strong>
                      <span>{d}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: BETA TESTER REGISTRATION */}
        <section className="landing-section beta-section" id="beta-register" aria-labelledby="beta-title">
          <div className="beta-grid">
            <div className="beta-copy">
              <span className="stats-eyebrow" style={{ color: '#FFA057' }}>Closed / Early Beta Program</span>
              <h2 id="beta-title">Register as a FLOW Beta Tester</h2>
              <p>
                FLOW is currently in active beta testing. We are inviting students, business owners, and everyday budgeters to try it first and send feedback before the public release. Leave your email below to receive your private beta invite.
              </p>

              <div className="platform-pills">
                <span className="platform-pill platform-pill--android">
                  <span className="status-dot" aria-hidden="true" />
                  Android Beta · Accepting Testers
                </span>
                <span className="platform-pill platform-pill--ios">
                  iOS · Coming Soon (Join Waitlist)
                </span>
              </div>
            </div>

            <div className="beta-form-card">
              {!betaSubmitted ? (
                <form className="beta-form" onSubmit={handleBetaSubmit}>
                  <div className="form-row-2">
                    <div className="field">
                      <label htmlFor="beta-name">Your Name</label>
                      <input id="beta-name" type="text" value={betaName} onChange={(e) => setBetaName(e.target.value)} placeholder="e.g. Alex Santos" required />
                    </div>
                    <div className="field">
                      <label htmlFor="beta-email">Email Address</label>
                      <input id="beta-email" type="email" value={betaEmail} onChange={(e) => setBetaEmail(e.target.value)} placeholder="you@example.com" required />
                    </div>
                  </div>

                  <div className="form-row-2">
                    <div className="field">
                      <label htmlFor="beta-role">How will you use FLOW?</label>
                      <select id="beta-role" value={betaRole} onChange={(e) => setBetaRole(e.target.value)}>
                        <option value="Student & Business Owner">Student &amp; Business Owner</option>
                        <option value="Student">Student (Allowance &amp; Savings Goals)</option>
                        <option value="Business Owner">Business Owner (Separate Ledgers)</option>
                        <option value="Personal Finance">Personal Wallet &amp; Savings Goals</option>
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="beta-platform">Platform</label>
                      <select id="beta-platform" value={betaPlatform} onChange={(e) => setBetaPlatform(e.target.value)}>
                        <option value="Android Beta">Android Beta (Invite Now)</option>
                        <option value="iOS Waitlist (Coming Soon)">iOS (Coming Soon Waitlist)</option>
                        <option value="Android Tablet + Phone">Android Tablet &amp; Phone</option>
                      </select>
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="beta-note">What savings goal or feature are you most excited for? (Optional)</label>
                    <textarea id="beta-note" rows={2} value={betaNote} onChange={(e) => setBetaNote(e.target.value)} placeholder="e.g. Tracking daily spending & saving for my business inventory..." />
                  </div>

                  <button type="submit" disabled={betaSending} className="btn btn--primary" style={{ width: '100%', padding: '13px 20px' }}>
                    {betaSending ? 'Sending registration...' : 'Register as Beta Tester'}
                  </button>
                </form>
              ) : (
                <div className="beta-success">
                  <h3>You’re on the FLOW Beta list!</h3>
                  <p>{betaSubmitted.summary}</p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {!betaSubmitted.sentViaApi ? (
                      <a className="btn btn--primary" href={betaSubmitted.mailto}>
                        Open Email to Send Registration
                      </a>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={() => {
                        setBetaName('');
                        setBetaEmail('');
                        setBetaNote('');
                        setBetaSubmitted(null);
                      }}
                    >
                      Register another email
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="site-footer">
          <div>
            <strong style={{ color: 'var(--ink-primary)' }}>FLOW</strong> · Created by <strong style={{ color: 'var(--ink-primary)' }}>Raian Lee D. Vallejo</strong>.
          </div>
          <nav className="footer-links" aria-label="Footer">
            <a href="#studio">3D Customizer</a>
            <a href="#savings-goals">Savings Goals</a>
            <a href="#features-highlight">Features</a>
            <a href="#story">Why FLOW</a>
            <a href="#beta-register">Join Beta</a>
            <a href={`mailto:${CREATOR_EMAIL}`}>{CREATOR_EMAIL}</a>
          </nav>
        </footer>
      </div>

      {/* Official FLOW App Icon Preview Modal */}
      {iconModalOpen ? (
        <div
          className="icon-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="icon-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIconModalOpen(false);
          }}
        >
          <div className="icon-modal">
            <img className="icon-modal-img" src={flowIconImg} alt="FLOW Official App Icon" width={184} height={184} />
            <h3 id="icon-modal-title">Official FLOW App Icon</h3>
            <p>The final glossy orange FLOW icon you will see on your home screen on Android Beta and Web (iOS Coming Soon).</p>
            <div style={{ display: 'flex', gap: 10, width: '100%' }}>
              <a className="btn btn--primary" href="#beta-register" onClick={() => setIconModalOpen(false)} style={{ flex: 1 }}>
                Join Beta
              </a>
              <button type="button" className="btn btn--ghost" onClick={() => setIconModalOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
