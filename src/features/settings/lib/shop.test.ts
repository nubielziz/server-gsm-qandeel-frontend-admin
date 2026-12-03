// Tests for the Shop tab helpers: the keys it owns, how each value is read from the settings (a missing Help Center is on, a missing
// list hides nothing) and the whole new list a type switch sends.
import { describe, expect, it } from 'vitest';
import { SERVICE_TYPES } from '@/lib/serviceTypes';
import {
  CONTACT_FIELDS,
  contactText,
  helpCenterOn,
  HELP_CENTER,
  hiddenAfter,
  hiddenTypesOf,
  isLastShown,
  LAST_TYPE_TEXT,
  shopToast,
  SHOP_KEYS,
} from './shop';

describe('the keys', () => {
  it('names the six keys of the Shop tab', () => {
    expect(SHOP_KEYS).toEqual([
      'helpCenter',
      'hiddenServiceTypes',
      'contactTelegram',
      'contactFacebook',
      'contactEmail',
      'contactPhone',
    ]);
  });

  it('has the four contact boxes with the placeholders of the brief', () => {
    expect(CONTACT_FIELDS.map((field) => [field.key, field.label, field.placeholder])).toEqual([
      ['contactTelegram', 'Telegram', 'https://t.me/yourname'],
      ['contactFacebook', 'Facebook', 'https://www.facebook.com/yourpage'],
      ['contactEmail', 'Email', 'support@example.com'],
      ['contactPhone', 'Phone', '+962 7 0000 0000'],
    ]);
  });

  it('words the Help Center switch', () => {
    expect(HELP_CENTER.key).toBe('helpCenter');
    expect(HELP_CENTER.label).toBe('Help Center');
    expect(HELP_CENTER.hint).toBe(
      'Shows the Help Center and its links in the shop. When it is off, visitors are sent to Support instead. Your articles are kept.',
    );
  });
});

describe('helpCenterOn', () => {
  it('is on when the key was never set, and off only for false', () => {
    expect(helpCenterOn(undefined)).toBe(true);
    expect(helpCenterOn({})).toBe(true);
    expect(helpCenterOn({ helpCenter: true })).toBe(true);
    expect(helpCenterOn({ helpCenter: false })).toBe(false);
  });
});

describe('hiddenTypesOf', () => {
  it('hides nothing when the key is missing or not a list', () => {
    expect(hiddenTypesOf(undefined)).toEqual([]);
    expect(hiddenTypesOf({})).toEqual([]);
    expect(hiddenTypesOf({ hiddenServiceTypes: 'rent' })).toEqual([]);
  });

  it('keeps the types it knows, once each, in the order of the list', () => {
    expect(hiddenTypesOf({ hiddenServiceTypes: ['rent', 'imei', 'rent', 'ghost'] })).toEqual([
      'imei',
      'rent',
    ]);
  });
});

describe('contactText', () => {
  it('is the saved text, or empty when the key was never set or holds something else', () => {
    expect(contactText({ contactEmail: 'support@example.com' }, 'contactEmail')).toBe('support@example.com');
    expect(contactText({}, 'contactEmail')).toBe('');
    expect(contactText(undefined, 'contactPhone')).toBe('');
    expect(contactText({ contactPhone: 5 }, 'contactPhone')).toBe('');
  });
});

describe('isLastShown', () => {
  it('is true only for the one type left on show', () => {
    const allButFile = SERVICE_TYPES.filter((type) => type !== 'file');
    expect(isLastShown(allButFile, 'file')).toBe(true);
    expect(isLastShown(allButFile, 'imei')).toBe(false);
    expect(isLastShown([], 'imei')).toBe(false);
    expect(isLastShown(['rent'], 'imei')).toBe(false);
  });

  it('says why in the words of the brief', () => {
    expect(LAST_TYPE_TEXT).toBe('Keep at least one service type on show.');
  });
});

describe('hiddenAfter', () => {
  it('adds a type that is turned off, and takes out one that is turned on, keeping the list’s order', () => {
    expect(hiddenAfter([], 'rent', false)).toEqual(['rent']);
    expect(hiddenAfter(['rent'], 'imei', false)).toEqual(['imei', 'rent']);
    expect(hiddenAfter(['imei', 'rent'], 'imei', true)).toEqual(['rent']);
    expect(hiddenAfter(['rent'], 'rent', true)).toEqual([]);
  });

  it('never repeats a type that is already hidden', () => {
    expect(hiddenAfter(['rent'], 'rent', false)).toEqual(['rent']);
  });
});

describe('shopToast', () => {
  it('says a switch is on or off, or in other words', () => {
    expect(shopToast('Help Center', false)).toBe('Help Center is off');
    expect(shopToast('Help Center', true)).toBe('Help Center is on');
    expect(shopToast('Rent', false, ['on show', 'hidden'])).toBe('Rent is hidden');
    expect(shopToast('Rent', true, ['on show', 'hidden'])).toBe('Rent is on show');
  });
});
