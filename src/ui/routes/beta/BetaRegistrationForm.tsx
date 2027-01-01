import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import mascotHappyImg from '../landing/assets/flow-3d-happy.png';
import {
  INTEREST_OPTIONS,
  PLATFORM_OPTIONS,
  ROLE_OPTIONS,
  detectPreferredPlatform,
  getPlatformMeta,
  getShareableBetaUrl,
  isGoogleEmail,
  isValidEmail,
  submitBetaRegistration,
  suggestEmailTypoFix,
  type BetaPlatformId,
  type BetaSubmissionResult,
} from './betaRegistration';
import './BetaRegisterRoute.css';

interface BetaRegistrationFormProps {
  /** Initial platform selection (falls back to auto-detection). */
  initialPlatform?: BetaPlatformId;
  /** Compact mode is used inside the main landing page section; full mode is used on /beta. */
  variant?: 'full' | 'compact';
  /** Optional prefix so IDs stay unique if rendered on a page with other forms. */
  idPrefix?: string;
  /** Optional callback fired when a submission succeeds. */
  onSuccess?: (result: BetaSubmissionResult) => void;
}

export function BetaRegistrationForm({
  initialPlatform,
  variant = 'full',
  idPrefix = 'beta',
  onSuccess,
}: BetaRegistrationFormProps) {
  const [platform, setPlatform] = useState<BetaPlatformId>(
    () => initialPlatform ?? detectPreferredPlatform(),
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<string>(ROLE_OPTIONS[0].id);
  const [interests, setInterests] = useState<string[]>([]);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState<{ name: boolean; email: boolean }>({
    name: false,
    email: false,
  });
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState<BetaSubmissionResult | null>(null);
  const [failedResult, setFailedResult] = useState<BetaSubmissionResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedDetails, setCopiedDetails] = useState(false);

  const emailInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const platformMeta = getPlatformMeta(platform);
  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const emailValid = isValidEmail(trimmedEmail);
  const typoSuggestion = suggestEmailTypoFix(trimmedEmail);

  // Show 1-tap domain chips once the user has typed at least 1 char before '@' (or right after '@')
  const atIndex = trimmedEmail.indexOf('@');
  const localPart = atIndex === -1 ? trimmedEmail : trimmedEmail.slice(0, atIndex);
  const typedDomain = atIndex === -1 ? '' : trimmedEmail.slice(atIndex + 1).toLowerCase();
  const showDomainChips =
    localPart.length >= 1 &&
    !localPart.includes(' ') &&
    !emailValid &&
    (atIndex === -1 ||
      platformMeta.domainChips.some((d) => d.startsWith(typedDomain) && d !== typedDomain));

  const visibleDomainChips =
    atIndex === -1
      ? platformMeta.domainChips
      : platformMeta.domainChips.filter((d) => d.startsWith(typedDomain) && d !== typedDomain);

  const showNonGmailTip =
    platform === 'android' && emailValid && !isGoogleEmail(trimmedEmail) && !typoSuggestion;

  const nameError =
    touched.name && trimmedName.length < 2 ? 'Please enter your name or nickname.' : null;
  const emailError =
    touched.email && !emailValid
      ? trimmedEmail.length === 0
        ? platform === 'android'
          ? 'Please enter your Google Play Gmail address.'
          : 'Please enter your email address.'
        : 'That does not look like a complete email address yet.'
      : null;

  const toggleInterest = (tag: string) => {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  };

  const applyDomainChip = (domain: string) => {
    if (!localPart) return;
    setEmail(`${localPart}@${domain}`);
    setTouched((prev) => ({ ...prev, email: true }));
    setFailedResult(null);
    emailInputRef.current?.focus();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true });
    setFailedResult(null);

    if (trimmedName.length < 2) {
      nameInputRef.current?.focus();
      return;
    }
    if (!emailValid) {
      emailInputRef.current?.focus();
      return;
    }

    setSending(true);
    const result = await submitBetaRegistration({
      name: trimmedName,
      email: trimmedEmail,
      platform,
      role,
      interests,
      note,
      source: variant === 'full' ? 'FLOW Dedicated Beta Page (/beta)' : 'FLOW Landing Page',
    });
    setSending(false);

    if (result.sentViaApi) {
      setSubmitted(result);
      onSuccess?.(result);
    } else {
      setFailedResult(result);
    }
  };

  const handleReset = () => {
    setName('');
    setEmail('');
    setInterests([]);
    setNote('');
    setNoteOpen(false);
    setTouched({ name: false, email: false });
    setSubmitted(null);
    setFailedResult(null);
    setCopiedLink(false);
    setCopiedDetails(false);
    window.setTimeout(() => nameInputRef.current?.focus(), 40);
  };

  const handleCopyBetaLink = async () => {
    const url = getShareableBetaUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      // Fallback prompt if clipboard is restricted
      window.prompt('Copy the FLOW Beta registration link:', url);
    }
  };

  const handleNativeShare = async () => {
    const url = getShareableBetaUrl();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Join the FLOW Beta',
          text: 'Try FLOW — an offline personal & business money tracker with Savings Goals, Local AI & 3D Aquarium. Register in 20 seconds:',
          url,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to copy
      }
    }
    void handleCopyBetaLink();
  };

  const handleCopyFallbackDetails = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDetails(true);
      window.setTimeout(() => setCopiedDetails(false), 2400);
    } catch {
      window.prompt('Copy your registration details to send to Raian:', text);
    }
  };

  if (submitted) {
    const isAndroid = submitted.platform === 'android';
    const canNativeShare =
      typeof navigator !== 'undefined' && typeof navigator.share === 'function';

    return (
      <div className="flow-beta-success" role="status" aria-live="polite">
        <div className="flow-beta-success-top">
          <div className="flow-beta-success-mascot">
            <img src={mascotHappyImg} alt="Happy 3D Flow mascot celebrating" width={72} height={72} />
            <span className="flow-beta-success-check" aria-hidden="true">
              <Check size={16} strokeWidth={3} />
            </span>
          </div>
          <div>
            <span className="flow-beta-success-eyebrow">Registration Received</span>
            <h3>You’re on the FLOW Beta list, {submitted.firstName}!</h3>
          </div>
        </div>

        <div className="flow-beta-receipt">
          <div className="flow-beta-receipt-row">
            <span>Email</span>
            <strong className="mono">{submitted.email}</strong>
          </div>
          <div className="flow-beta-receipt-row">
            <span>Track</span>
            <strong>{submitted.platformLabel}</strong>
          </div>
        </div>

        <div className="flow-beta-next-box">
          <h4>What happens next</h4>
          {isAndroid ? (
            <ol>
              <li>
                Raian adds <strong>{submitted.email}</strong> to the private Google Play Closed Testing list.
              </li>
              <li>
                Watch your Gmail inbox (and Spam/Promotions) for your official Google Play beta invite link.
              </li>
              <li>
                Tap <strong>Become a tester</strong>, install FLOW from Google Play, and use it naturally!
              </li>
            </ol>
          ) : (
            <ol>
              <li>
                Your email <strong>{submitted.email}</strong> is saved on the priority iOS Waitlist.
              </li>
              <li>
                You’ll be among the first notified as soon as iOS TestFlight beta testing opens.
              </li>
            </ol>
          )}
        </div>

        <div className="flow-beta-share-strip">
          <div className="flow-beta-share-copy">
            <strong>Invite a friend to test FLOW too</strong>
            <span>Share the direct 20-second beta sign-up link.</span>
          </div>
          <div className="flow-beta-share-actions">
            <button
              type="button"
              className="flow-beta-chip-action"
              onClick={handleCopyBetaLink}
            >
              {copiedLink ? <Check size={15} /> : <Copy size={15} />}
              <span>{copiedLink ? 'Link Copied!' : 'Copy Link'}</span>
            </button>
            {canNativeShare ? (
              <button
                type="button"
                className="flow-beta-chip-action flow-beta-chip-action--accent"
                onClick={handleNativeShare}
              >
                <Share2 size={15} />
                <span>Share</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="flow-beta-success-actions">
          <button
            type="button"
            className="flow-beta-secondary-btn"
            onClick={handleReset}
          >
            <RotateCcw size={15} />
            <span>Register another tester</span>
          </button>
          {variant === 'full' ? (
            <Link to="/" className="flow-beta-link-btn">
              <span>Explore FLOW features</span>
              <ArrowRight size={15} />
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <form className="flow-beta-form" onSubmit={handleSubmit} noValidate>
      {/* 1. Platform Selector — 1-Tap Visual Cards */}
      <div className="flow-beta-group">
        <div className="flow-beta-label-row">
          <span className="flow-beta-label" id={`${idPrefix}-platform-label`}>
            1. Choose your device
          </span>
          <span className="flow-beta-step-tag">1 tap</span>
        </div>

        <div
          className="flow-beta-platform-grid"
          role="radiogroup"
          aria-labelledby={`${idPrefix}-platform-label`}
        >
          {PLATFORM_OPTIONS.map((opt) => {
            const active = platform === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`flow-beta-platform-card ${active ? 'is-active' : ''}`}
                onClick={() => {
                  setPlatform(opt.id);
                  setFailedResult(null);
                }}
              >
                <div className="flow-beta-platform-head">
                  <span className="flow-beta-platform-icon" aria-hidden="true">
                    <Smartphone size={17} />
                  </span>
                  <span
                    className={`flow-beta-platform-badge ${
                      opt.id === 'android' ? 'is-open' : 'is-soon'
                    }`}
                  >
                    {opt.id === 'android' ? <span className="flow-beta-live-dot" /> : null}
                    {opt.badge}
                  </span>
                </div>
                <strong className="flow-beta-platform-title">{opt.label}</strong>
                <span className="flow-beta-platform-sub">{opt.subtitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Name Input */}
      <div className="flow-beta-group">
        <div className="flow-beta-label-row">
          <label className="flow-beta-label" htmlFor={`${idPrefix}-name`}>
            2. Your name
          </label>
          <span className="flow-beta-required">Required</span>
        </div>
        <div className={`flow-beta-input-wrap ${nameError ? 'has-error' : ''}`}>
          <User size={18} className="flow-beta-input-icon" aria-hidden="true" />
          <input
            ref={nameInputRef}
            id={`${idPrefix}-name`}
            name="name"
            type="text"
            autoComplete="name"
            autoCapitalize="words"
            enterKeyHint="next"
            placeholder="e.g. Alex Santos"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setFailedResult(null);
            }}
            onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? `${idPrefix}-name-err` : undefined}
            required
          />
          {name.length > 0 ? (
            <button
              type="button"
              className="flow-beta-input-clear"
              onClick={() => {
                setName('');
                nameInputRef.current?.focus();
              }}
              aria-label="Clear name"
            >
              <X size={15} />
            </button>
          ) : null}
        </div>
        {nameError ? (
          <p id={`${idPrefix}-name-err`} className="flow-beta-error-msg" role="alert">
            <AlertCircle size={14} aria-hidden="true" />
            <span>{nameError}</span>
          </p>
        ) : null}
      </div>

      {/* 3. Email Input + 1-Tap Domain Completion + Typo Fixer */}
      <div className="flow-beta-group">
        <div className="flow-beta-label-row">
          <label className="flow-beta-label" htmlFor={`${idPrefix}-email`}>
            3. {platformMeta.emailLabel}
          </label>
          <span className="flow-beta-required">Required</span>
        </div>

        <div
          className={`flow-beta-input-wrap ${
            emailError ? 'has-error' : emailValid && !typoSuggestion ? 'is-valid' : ''
          }`}
        >
          <Mail size={18} className="flow-beta-input-icon" aria-hidden="true" />
          <input
            ref={emailInputRef}
            id={`${idPrefix}-email`}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            placeholder={platformMeta.emailPlaceholder}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFailedResult(null);
            }}
            onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
            aria-invalid={Boolean(emailError)}
            aria-describedby={`${idPrefix}-email-hint`}
            required
          />
          {emailValid && !typoSuggestion ? (
            <span className="flow-beta-input-valid-icon" aria-hidden="true">
              <CheckCircle2 size={18} />
            </span>
          ) : email.length > 0 ? (
            <button
              type="button"
              className="flow-beta-input-clear"
              onClick={() => {
                setEmail('');
                emailInputRef.current?.focus();
              }}
              aria-label="Clear email"
            >
              <X size={15} />
            </button>
          ) : null}
        </div>

        {/* 1-Tap Domain Autocomplete Pills */}
        {showDomainChips && visibleDomainChips.length > 0 ? (
          <div className="flow-beta-domain-row" aria-label="Quick email endings">
            <span className="flow-beta-domain-hint">Tap to complete:</span>
            {visibleDomainChips.map((domain, idx) => (
              <button
                key={domain}
                type="button"
                className={`flow-beta-domain-chip ${idx === 0 ? 'is-primary' : ''}`}
                onClick={() => applyDomainChip(domain)}
              >
                {`@${domain}`}
              </button>
            ))}
          </div>
        ) : null}

        {/* Smart Typo Suggestion */}
        {typoSuggestion ? (
          <div className="flow-beta-tip-pill is-warning" role="status">
            <span>
              Did you mean <strong>{typoSuggestion}</strong>?
            </span>
            <button
              type="button"
              className="flow-beta-tip-btn"
              onClick={() => {
                setEmail(typoSuggestion);
                setTouched((prev) => ({ ...prev, email: true }));
              }}
            >
              Fix typo
            </button>
          </div>
        ) : null}

        {emailError ? (
          <p id={`${idPrefix}-email-hint`} className="flow-beta-error-msg" role="alert">
            <AlertCircle size={14} aria-hidden="true" />
            <span>{emailError}</span>
          </p>
        ) : showNonGmailTip ? (
          <p id={`${idPrefix}-email-hint`} className="flow-beta-helper-msg is-tip">
            Tip: Google Play Closed Testing usually uses a Gmail address — make sure this email is signed into Google Play on your phone.
          </p>
        ) : (
          <p id={`${idPrefix}-email-hint`} className="flow-beta-helper-msg">
            {platformMeta.emailHint}
          </p>
        )}
      </div>

      {/* 4. Role Selector — 1-Tap Pills (No Dropdown!) */}
      <div className="flow-beta-group">
        <div className="flow-beta-label-row">
          <span className="flow-beta-label" id={`${idPrefix}-role-label`}>
            4. How will you use FLOW?
          </span>
          <span className="flow-beta-optional">1 tap</span>
        </div>
        <div
          className="flow-beta-chip-grid"
          role="radiogroup"
          aria-labelledby={`${idPrefix}-role-label`}
        >
          {ROLE_OPTIONS.map((item) => {
            const active = role === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`flow-beta-pill-choice ${active ? 'is-active' : ''}`}
                onClick={() => setRole(item.id)}
              >
                {active ? <Check size={14} strokeWidth={2.8} aria-hidden="true" /> : null}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Optional Interests & Note — Quick Taps, Never Blocks Submission */}
      <div className="flow-beta-group">
        <div className="flow-beta-label-row">
          <span className="flow-beta-label">What are you excited to test?</span>
          <span className="flow-beta-optional">Optional</span>
        </div>

        <div className="flow-beta-interest-row" role="group" aria-label="Features you want to test">
          {INTEREST_OPTIONS.map((tag) => {
            const selected = interests.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={selected}
                className={`flow-beta-interest-chip ${selected ? 'is-active' : ''}`}
                onClick={() => toggleInterest(tag)}
              >
                {selected ? <Check size={13} strokeWidth={2.8} aria-hidden="true" /> : null}
                <span>{tag}</span>
              </button>
            );
          })}
        </div>

        {!noteOpen ? (
          <button
            type="button"
            className="flow-beta-add-note-btn"
            onClick={() => setNoteOpen(true)}
          >
            <MessageSquarePlus size={15} aria-hidden="true" />
            <span>Add a note or phone model (optional)</span>
          </button>
        ) : (
          <div className="flow-beta-note-wrap">
            <label htmlFor={`${idPrefix}-note`} className="sr-only">
              Optional note or phone model
            </label>
            <textarea
              id={`${idPrefix}-note`}
              rows={2}
              placeholder="e.g. Samsung Galaxy A55 — excited to track my business sales & ipon goals!"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        )}
      </div>

      {/* Fallback Banner if Network/API Fails */}
      {failedResult ? (
        <div className="flow-beta-fallback-box" role="alert">
          <div className="flow-beta-fallback-head">
            <AlertCircle size={17} aria-hidden="true" />
            <div>
              <strong>Couldn’t send automatically</strong>
              <p>{failedResult.error} You can retry, or send your invite request in 1 tap:</p>
            </div>
          </div>
          <div className="flow-beta-fallback-actions">
            <a className="flow-beta-chip-action flow-beta-chip-action--accent" href={failedResult.mailto}>
              <Mail size={14} />
              <span>Send via Email App</span>
            </a>
            <button
              type="button"
              className="flow-beta-chip-action"
              onClick={() => void handleCopyFallbackDetails(failedResult.copyText)}
            >
              {copiedDetails ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedDetails ? 'Copied!' : 'Copy Details'}</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Submit Button */}
      <div className="flow-beta-submit-wrap">
        <button
          type="submit"
          disabled={sending}
          className="flow-beta-submit-btn"
        >
          {sending ? (
            <>
              <span className="flow-beta-spinner" aria-hidden="true" />
              <span>Submitting your spot...</span>
            </>
          ) : (
            <>
              <Send size={17} aria-hidden="true" />
              <span>{platformMeta.ctaLabel}</span>
            </>
          )}
        </button>

        <p className="flow-beta-privacy-note">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>
            Used only to send your beta invite — zero spam.{' '}
            <a href="/privacy" target="_blank" rel="noreferrer">
              Privacy Policy
            </a>
          </span>
        </p>

        {variant === 'compact' ? (
          <Link to="/beta" className="flow-beta-dedicated-link">
            <Sparkles size={14} aria-hidden="true" />
            <span>Open standalone beta registration page</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </form>
  );
}
