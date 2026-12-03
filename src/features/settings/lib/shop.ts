// The Shop tab (decision 050): the keys of the shop's own settings (the Help Center switch, the service types on show, the four contact
// details), their words, and how each is read from `GET /admin/settings`. The server checks every value (a refused one is a `422` with a
// sentence on its key, which `policyMessage` finds); nothing here validates a contact.
import { hiddenServiceTypesOf, SERVICE_TYPES, type ServiceType } from '@/lib/serviceTypes';
import type { ContactKey, Settings, ShopKey } from '../types';
import type { BooleanSetting } from './system';

/** The Help Center switch. A missing key means on. */
export const HELP_CENTER: BooleanSetting = {
  key: 'helpCenter',
  label: 'Help Center',
  type: 'boolean',
  hint: 'Shows the Help Center and its links in the shop. When it is off, visitors are sent to Support instead. Your articles are kept.',
};

/** The words of the Service types panel. */
export const TYPES_PANEL_TEXT =
  "A hidden type leaves the shop's menu, lists and search, and this console's type menus. Its services are not switched off: merchants who order through the API still can. Switch the services or their groups off to stop selling them.";

/** Why the last type on show has a switch that cannot be turned off. */
export const LAST_TYPE_TEXT = 'Keep at least one service type on show.';

/** One contact box: the key, its label and what its empty box suggests. */
export type ContactSpec = { key: ContactKey; label: string; placeholder: string };

/** The four contact details, in the order the panel shows them. */
export const CONTACT_FIELDS: readonly ContactSpec[] = [
  { key: 'contactTelegram', label: 'Telegram', placeholder: 'https://t.me/yourname' },
  { key: 'contactFacebook', label: 'Facebook', placeholder: 'https://www.facebook.com/yourpage' },
  { key: 'contactEmail', label: 'Email', placeholder: 'support@example.com' },
  { key: 'contactPhone', label: 'Phone', placeholder: '+962 7 0000 0000' },
];

/** Every key of the tab, for the System tab to leave them to this one. */
export const SHOP_KEYS: readonly ShopKey[] = [
  'helpCenter',
  'hiddenServiceTypes',
  ...CONTACT_FIELDS.map((field) => field.key),
];

/** Whether the Help Center is on: a key the server never set means on, and only `false` turns it off. */
export function helpCenterOn(settings: Settings | undefined): boolean {
  return settings?.helpCenter !== false;
}

/** The service types that are hidden, in the list's order; a missing or unreadable key means none. */
export function hiddenTypesOf(settings: Settings | undefined): ServiceType[] {
  return hiddenServiceTypesOf(settings?.hiddenServiceTypes);
}

/** A contact detail as the text of its box; empty when the server never set it. */
export function contactText(settings: Settings | undefined, key: ContactKey): string {
  const value = settings?.[key];
  return typeof value === 'string' ? value : '';
}

/** Whether a type is the only one on show: its switch cannot be turned off (the server refuses an empty shop too). */
export function isLastShown(hidden: readonly ServiceType[], type: ServiceType): boolean {
  const shown = SERVICE_TYPES.filter((candidate) => !hidden.includes(candidate));
  return shown.length === 1 && shown[0] === type;
}

/**
 * The whole new list of hidden types after one switch is turned: the type is added when `on` is false (hidden) and taken out when it
 * is true. The list keeps the order of {@link SERVICE_TYPES} and has no repeats; this is what is sent as `hiddenServiceTypes`.
 */
export function hiddenAfter(hidden: readonly ServiceType[], type: ServiceType, on: boolean): ServiceType[] {
  return SERVICE_TYPES.filter((candidate) => (candidate === type ? !on : hidden.includes(candidate)));
}

/** The toast for a switch of the tab: "Help Center is off", "Rent is hidden", "Rent is on show". */
export function shopToast(
  label: string,
  on: boolean,
  words: readonly [on: string, off: string] = ['on', 'off'],
): string {
  return `${label} is ${on ? words[0] : words[1]}`;
}
