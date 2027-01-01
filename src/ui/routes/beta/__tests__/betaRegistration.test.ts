import { describe, expect, it } from 'vitest';
import {
  buildSubmissionFallback,
  detectPreferredPlatform,
  isGoogleEmail,
  isValidEmail,
  suggestEmailTypoFix,
} from '../betaRegistration';

describe('betaRegistration helpers', () => {
  it('validates email addresses accurately', () => {
    expect(isValidEmail('alex@gmail.com')).toBe(true);
    expect(isValidEmail('  alex.santos+flow@gmail.com  ')).toBe(true);
    expect(isValidEmail('alex@')).toBe(false);
    expect(isValidEmail('alex@gmail')).toBe(false);
    expect(isValidEmail('not an email')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('detects Google / Gmail emails', () => {
    expect(isGoogleEmail('tester@gmail.com')).toBe(true);
    expect(isGoogleEmail('TESTER@GOOGLEMAIL.COM')).toBe(true);
    expect(isGoogleEmail('tester@yahoo.com')).toBe(false);
  });

  it('suggests fixes for common email domain typos', () => {
    expect(suggestEmailTypoFix('alex@gamil.com')).toBe('alex@gmail.com');
    expect(suggestEmailTypoFix('alex@gmial.com')).toBe('alex@gmail.com');
    expect(suggestEmailTypoFix('alex@gmail.con')).toBe('alex@gmail.com');
    expect(suggestEmailTypoFix('alex@icoud.com')).toBe('alex@icloud.com');
    expect(suggestEmailTypoFix('alex@gmail.com')).toBeNull();
    expect(suggestEmailTypoFix('alex')).toBeNull();
  });

  it('respects explicit platform query parameters', () => {
    expect(detectPreferredPlatform('?platform=ios')).toBe('ios');
    expect(detectPreferredPlatform('?platform=android')).toBe('android');
  });

  it('builds structured mailto and copy fallback text', () => {
    const fallback = buildSubmissionFallback({
      name: 'Alex Santos',
      email: 'alex@gmail.com',
      platform: 'android',
      role: 'Student & Business',
      interests: ['Savings Goals', '3D Aquarium'],
      note: 'Using Galaxy A55',
    });

    expect(fallback.mailto).toContain('mailto:vallejoraianlee@gmail.com');
    expect(fallback.subject).toContain('Alex Santos');
    expect(fallback.copyText).toContain('Email: alex@gmail.com');
    expect(fallback.copyText).toContain('Interested in: Savings Goals, 3D Aquarium');
    expect(fallback.copyText).toContain('Note: Using Galaxy A55');
  });
});
