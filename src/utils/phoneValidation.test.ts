import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NEPAL_PHONE_ERROR,
  sanitizeNepalPhoneInput,
  sanitizeNepalCoreDigits,
  getNepalPhoneMaxLength,
  validateNepalPhone
} from './phoneValidation.ts';

describe('phoneValidation (strict Nepal format)', () => {
  it('accepts strictly 10 digits without prefix', () => {
    const res = validateNepalPhone('9841234567');
    assert.equal(res.valid, true);
    assert.equal(res.normalized, '9841234567');
    assert.equal(res.coreDigits, '9841234567');
    assert.equal(res.error, null);
  });

  it('accepts optional +977 prefix followed strictly by 10 digits (with or without space)', () => {
    const compact = validateNepalPhone('+9779841234567');
    assert.equal(compact.valid, true);
    assert.equal(compact.normalized, '+9779841234567');
    assert.equal(compact.coreDigits, '9841234567');

    const spaced = validateNepalPhone('+977 9841234567');
    assert.equal(spaced.valid, true);
    assert.equal(spaced.normalized, '+9779841234567');
    assert.equal(spaced.coreDigits, '9841234567');
  });

  it('rejects fewer than 10 digits, more than 10 digits, wrong prefix, and non-digits', () => {
    for (const bad of [
      '',
      '984123456',
      '98412345678',
      '+977984123456',
      '+97798412345678',
      '+919841234567',
      '98412abc67',
      '+977'
    ]) {
      const res = validateNepalPhone(bad);
      assert.equal(res.valid, false, `Expected "${bad}" to be invalid`);
      assert.equal(res.error, NEPAL_PHONE_ERROR);
    }
  });

  it('restricts live typing to max 10 digits without prefix and max 14 chars with +977', () => {
    assert.equal(sanitizeNepalPhoneInput('984123456789999'), '9841234567');
    assert.equal(sanitizeNepalPhoneInput('+9779841234567899'), '+9779841234567');
    assert.equal(sanitizeNepalPhoneInput('+977 98412-34567'), '+9779841234567');
    assert.equal(sanitizeNepalPhoneInput('98abc41234567'), '9841234567');
    assert.equal(getNepalPhoneMaxLength('98412'), 10);
    assert.equal(getNepalPhoneMaxLength('+97798'), 14);
  });

  it('sanitizes separate core digit field cleanly when +977 dropdown is used', () => {
    assert.equal(sanitizeNepalCoreDigits('+977 984123456789'), '9841234567');
    assert.equal(sanitizeNepalCoreDigits('9779841234567'), '9841234567');
    assert.equal(sanitizeNepalCoreDigits('984123456712'), '9841234567');
  });
});
