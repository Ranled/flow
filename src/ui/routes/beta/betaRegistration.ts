export const CREATOR_EMAIL = 'vallejoraianlee@gmail.com';

// Public Web3Forms access key (reads VITE_WEB3FORMS_ACCESS_KEY if set in Vercel, otherwise uses default public key)
export const WEB3FORMS_ACCESS_KEY =
  (import.meta.env.VITE_WEB3FORMS_ACCESS_KEY as string | undefined)?.trim() ||
  '3ee8b10b-a322-4ebb-9d1a-3835608ab9d3';

export const PUBLIC_BETA_URL = 'https://flow-offlinemoneytracker.vercel.app/beta';

export type BetaPlatformId = 'android' | 'ios';

export interface PlatformOption {
  id: BetaPlatformId;
  label: string;
  apiValue: string;
  badge: string;
  subtitle: string;
  emailLabel: string;
  emailPlaceholder: string;
  emailHint: string;
  ctaLabel: string;
  domainChips: readonly string[];
}

export const PLATFORM_OPTIONS: readonly PlatformOption[] = [
  {
    id: 'android',
    label: 'Android Beta',
    apiValue: 'Android Beta (Google Play Closed Test)',
    badge: 'Open Now',
    subtitle: 'Google Play Closed Test',
    emailLabel: 'Google Play Email (Gmail)',
    emailPlaceholder: 'yourname@gmail.com',
    emailHint: 'Use the Gmail signed into Google Play on your Android phone.',
    ctaLabel: 'Join Android Beta',
    domainChips: ['gmail.com', 'yahoo.com', 'outlook.com'],
  },
  {
    id: 'ios',
    label: 'iOS Waitlist',
    apiValue: 'iOS Waitlist (Coming Soon)',
    badge: 'Coming Soon',
    subtitle: 'iPhone & iPad TestFlight',
    emailLabel: 'Email Address',
    emailPlaceholder: 'you@icloud.com',
    emailHint: "We'll email you first as soon as iOS beta testing opens.",
    ctaLabel: 'Join iOS Waitlist',
    domainChips: ['gmail.com', 'icloud.com', 'outlook.com'],
  },
] as const;

export const ROLE_OPTIONS = [
  { id: 'Student & Business', label: 'Student & Business' },
  { id: 'Student', label: 'Student' },
  { id: 'Business Owner', label: 'Business Owner' },
  { id: 'Personal Budgeting', label: 'Personal Finance' },
] as const;

export const INTEREST_OPTIONS = [
  'Daily Expenses',
  'Savings Goals',
  'Business Ledger',
  'Bills & Utang',
  '3D Aquarium',
  'Local Flow AI',
] as const;

const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com',
  'gamil.con': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'hotmal.com': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'icoud.com': 'icloud.com',
  'iclould.com': 'icloud.com',
  'icloud.con': 'icloud.com',
};

export function getPlatformMeta(id: BetaPlatformId): PlatformOption {
  return PLATFORM_OPTIONS.find((p) => p.id === id) ?? PLATFORM_OPTIONS[0];
}

export function detectPreferredPlatform(search?: string): BetaPlatformId {
  if (search) {
    const params = new URLSearchParams(search);
    const param = params.get('platform')?.toLowerCase().trim();
    if (param === 'ios' || param === 'iphone' || param === 'apple') return 'ios';
    if (param === 'android' || param === 'play') return 'android';
  }
  if (typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    return 'ios';
  }
  return 'android';
}

export function isValidEmail(raw: string): boolean {
  const email = raw.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function isGoogleEmail(raw: string): boolean {
  const lower = raw.trim().toLowerCase();
  return lower.endsWith('@gmail.com') || lower.endsWith('@googlemail.com');
}

export function suggestEmailTypoFix(raw: string): string | null {
  const trimmed = raw.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return null;
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1).toLowerCase();
  const fixed = COMMON_DOMAIN_TYPOS[domain];
  if (!fixed) return null;
  return `${local}@${fixed}`;
}

export function getShareableBetaUrl(): string {
  if (typeof window === 'undefined') return PUBLIC_BETA_URL;
  const { origin, hostname } = window.location;
  if (!origin || hostname === 'localhost' || hostname === '127.0.0.1' || origin === 'null') {
    return PUBLIC_BETA_URL;
  }
  return `${origin}/beta`;
}

export interface BetaSubmissionInput {
  name: string;
  email: string;
  platform: BetaPlatformId;
  role: string;
  interests: string[];
  note: string;
  source?: string;
}

export interface BetaSubmissionResult {
  sentViaApi: boolean;
  error?: string;
  mailto: string;
  copyText: string;
  name: string;
  firstName: string;
  email: string;
  platform: BetaPlatformId;
  platformLabel: string;
}

export function buildSubmissionFallback(input: BetaSubmissionInput): {
  mailto: string;
  copyText: string;
  subject: string;
  combinedNote: string;
} {
  const name = input.name.trim();
  const email = input.email.trim();
  const platformMeta = getPlatformMeta(input.platform);
  const interestsLine = input.interests.length > 0 ? input.interests.join(', ') : '';
  const cleanNote = input.note.trim();
  const combinedNote = [
    interestsLine ? `Interested in: ${interestsLine}` : '',
    cleanNote ? `Note: ${cleanNote}` : '',
  ]
    .filter(Boolean)
    .join('\n') || 'Excited to test FLOW!';

  const subject = `FLOW Beta Tester Registration: ${name} (${platformMeta.label})`;
  const plainBody = [
    'Hi Raian,',
    '',
    'I would like to join the FLOW Beta!',
    '',
    `Name: ${name}`,
    `Email: ${email}`,
    `Platform: ${platformMeta.apiValue}`,
    `Role: ${input.role}`,
    interestsLine ? `Interested in: ${interestsLine}` : null,
    cleanNote ? `Note: ${cleanNote}` : null,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const mailto = `mailto:${CREATOR_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(plainBody)}`;
  return { mailto, copyText: plainBody, subject, combinedNote };
}

export async function submitBetaRegistration(
  input: BetaSubmissionInput,
): Promise<BetaSubmissionResult> {
  const name = input.name.trim();
  const email = input.email.trim();
  const firstName = name.split(/\s+/)[0] || name;
  const platformMeta = getPlatformMeta(input.platform);
  const { mailto, copyText, subject, combinedNote } = buildSubmissionFallback(input);

  if (!WEB3FORMS_ACCESS_KEY) {
    return {
      sentViaApi: false,
      error: 'Direct form service is not configured. Use the quick email option below.',
      mailto,
      copyText,
      name,
      firstName,
      email,
      platform: input.platform,
      platformLabel: platformMeta.label,
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        access_key: WEB3FORMS_ACCESS_KEY,
        subject,
        from_name: input.source || 'FLOW Beta Registration Page',
        botcheck: false,
        name,
        email,
        platform: platformMeta.apiValue,
        role: input.role,
        interests: input.interests.join(', ') || 'General testing',
        message: combinedNote,
      }),
    });

    const json = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string };
    if (res.ok && json.success) {
      return {
        sentViaApi: true,
        mailto,
        copyText,
        name,
        firstName,
        email,
        platform: input.platform,
        platformLabel: platformMeta.label,
      };
    }

    return {
      sentViaApi: false,
      error: json.message || 'Could not reach the registration server right now.',
      mailto,
      copyText,
      name,
      firstName,
      email,
      platform: input.platform,
      platformLabel: platformMeta.label,
    };
  } catch {
    return {
      sentViaApi: false,
      error: 'Connection timed out or you appear to be offline.',
      mailto,
      copyText,
      name,
      firstName,
      email,
      platform: input.platform,
      platformLabel: platformMeta.label,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
