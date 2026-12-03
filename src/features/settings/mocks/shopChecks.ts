// The checks the mock of `PATCH /admin/storefront/settings` makes on the Shop tab's keys, the way the real server does in short (decision
// 050): the first sentence it would give for a value, or `undefined` when the value is fine. Mocks fake answers only (decision 014).
import { SERVICE_TYPES } from '@/lib/serviceTypes';

const TELEGRAM_HOSTS = ['t.me', 'telegram.me'];
const FACEBOOK_HOSTS = [
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'fb.com',
  'www.fb.com',
  'fb.me',
];
const MAX_LINK = 200;

/** Whether a text is an `https://` link on one of the hosts, at most 200 characters long. */
function isLinkOn(text: string, hosts: readonly string[]): boolean {
  if (text.length > MAX_LINK || !text.startsWith('https://')) return false;
  try {
    return hosts.includes(new URL(text).hostname);
  } catch {
    return false;
  }
}

/** The problem with a value of one of the six Shop keys, or `undefined` when it is fine. A key that is not one of them has a problem too. */
export function shopProblem(key: string, value: unknown): string | undefined {
  switch (key) {
    case 'helpCenter':
      return typeof value === 'boolean' ? undefined : 'Choose on or off.';
    case 'hiddenServiceTypes': {
      if (!Array.isArray(value) || !value.every((type) => SERVICE_TYPES.some((known) => known === type))) {
        return 'Choose service types from the list.';
      }
      if (new Set(value).size !== value.length) return 'List each service type once.';
      return value.length >= SERVICE_TYPES.length ? 'Keep at least one service type on show.' : undefined;
    }
    case 'contactTelegram':
      return value === '' || (typeof value === 'string' && isLinkOn(value, TELEGRAM_HOSTS))
        ? undefined
        : 'Enter an https link on t.me or telegram.me, or leave it empty.';
    case 'contactFacebook':
      return value === '' || (typeof value === 'string' && isLinkOn(value, FACEBOOK_HOSTS))
        ? undefined
        : 'Enter an https link on facebook.com, fb.com or fb.me, or leave it empty.';
    case 'contactEmail':
      return value === '' || (typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
        ? undefined
        : 'Enter one email address, or leave it empty.';
    case 'contactPhone':
      return value === '' || (typeof value === 'string' && /^\+?\d(?:[ -]?\d){5,19}$/.test(value))
        ? undefined
        : 'Enter a phone number of 6 to 20 digits, or leave it empty.';
    default:
      return undefined;
  }
}

/** The six keys the checks know. */
export const SHOP_SETTING_KEYS: readonly string[] = [
  'helpCenter',
  'hiddenServiceTypes',
  'contactTelegram',
  'contactFacebook',
  'contactEmail',
  'contactPhone',
];
