// Tests for the checks the mock of the storefront settings route makes on the Shop tab's keys: what it takes and the sentence it gives for
// what it refuses.
import { describe, expect, it } from 'vitest';
import { SHOP_SETTING_KEYS, shopProblem } from './shopChecks';

describe('shopProblem', () => {
  it('knows the six keys', () => {
    expect(SHOP_SETTING_KEYS).toHaveLength(6);
  });

  it('takes a switch for the Help Center and nothing else', () => {
    expect(shopProblem('helpCenter', false)).toBeUndefined();
    expect(shopProblem('helpCenter', 'off')).toBe('Choose on or off.');
  });

  it('takes a list of known types, once each, with at least one left on show', () => {
    expect(shopProblem('hiddenServiceTypes', [])).toBeUndefined();
    expect(shopProblem('hiddenServiceTypes', ['rent', 'file'])).toBeUndefined();
    expect(shopProblem('hiddenServiceTypes', ['rent', 'rent'])).toBe('List each service type once.');
    expect(shopProblem('hiddenServiceTypes', ['ghost'])).toBe('Choose service types from the list.');
    expect(shopProblem('hiddenServiceTypes', 'rent')).toBe('Choose service types from the list.');
    expect(shopProblem('hiddenServiceTypes', ['imei', 'server', 'remote', 'file', 'rent'])).toBe(
      'Keep at least one service type on show.',
    );
  });

  it('takes an empty text or an https link on the right hosts for Telegram and Facebook', () => {
    expect(shopProblem('contactTelegram', '')).toBeUndefined();
    expect(shopProblem('contactTelegram', 'https://t.me/shop')).toBeUndefined();
    expect(shopProblem('contactTelegram', 'https://telegram.me/shop')).toBeUndefined();
    expect(shopProblem('contactTelegram', 'http://t.me/shop')).toBeDefined();
    expect(shopProblem('contactTelegram', 'https://example.com/shop')).toBeDefined();
    expect(shopProblem('contactTelegram', `https://t.me/${'a'.repeat(200)}`)).toBeDefined();
    expect(shopProblem('contactFacebook', 'https://www.facebook.com/shop')).toBeUndefined();
    expect(shopProblem('contactFacebook', 'https://fb.me/shop')).toBeUndefined();
    expect(shopProblem('contactFacebook', 'https://facebook.com.evil.example/shop')).toBeDefined();
  });

  it('takes an empty text or one email address', () => {
    expect(shopProblem('contactEmail', '')).toBeUndefined();
    expect(shopProblem('contactEmail', 'support@example.com')).toBeUndefined();
    expect(shopProblem('contactEmail', 'a@example.com, b@example.com')).toBeDefined();
    expect(shopProblem('contactEmail', 'support')).toBeDefined();
  });

  it('takes an empty text or 6 to 20 digits with an optional plus and single spaces or hyphens', () => {
    expect(shopProblem('contactPhone', '')).toBeUndefined();
    expect(shopProblem('contactPhone', '+962 7 0000 0000')).toBeUndefined();
    expect(shopProblem('contactPhone', '962-7-0000-0000')).toBeUndefined();
    expect(shopProblem('contactPhone', '12345')).toBeDefined();
    expect(shopProblem('contactPhone', '1'.repeat(21))).toBeDefined();
    expect(shopProblem('contactPhone', '+962  7 0000 0000')).toBeDefined();
    expect(shopProblem('contactPhone', 'call me')).toBeDefined();
  });
});
