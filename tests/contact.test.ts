import { describe, expect, it } from 'vitest';

import { contactError, isValidEmail, isValidPhone } from '../src/domain/contact';
import { formatMoneyInput } from '../src/domain/money';

describe('contact validation', () => {
  it('allows blank phone and email', () => {
    expect(isValidPhone('')).toBe(true);
    expect(isValidEmail('')).toBe(true);
    expect(contactError('', '')).toBe('');
  });

  it('rejects short phones and invalid emails', () => {
    expect(isValidPhone('123')).toBe(false);
    expect(isValidEmail('maya')).toBe(false);
    expect(contactError('416-555-0148', 'maya@example.com')).toBe('');
  });
});

describe('money input formatting', () => {
  it('pads unit prices to two decimals', () => {
    expect(formatMoneyInput('45')).toBe('45.00');
    expect(formatMoneyInput('-150')).toBe('-150.00');
  });
});
