// Types for the storefront settings (`PATCH /admin/storefront/settings`): the policies of the Policies tab and the keys of the Shop tab
// (decision 050). The demo's `S.settings.policies`. Assumed contract: both live in the settings as flat keys of these names, and the
// route takes the same keys back.
import type { ServiceType } from '@/lib/serviceTypes';

/** The yes/no policies of the Policies tab. */
export type BooleanPolicyKey = 'guestCheckout' | 'require3ds' | 'withdrawalWaiver' | 'autoRefundFailed';

/** The policies that are a number: hours, minutes or days. */
export type NumberPolicyKey = 'refundHoursBeforeDispatch';

export type PolicyKey = BooleanPolicyKey | NumberPolicyKey;

/** The current value of every policy, read from `GET /admin/settings`; a key the server never set is missing. */
export type StorefrontPolicies = {
  [K in BooleanPolicyKey]?: boolean;
} & {
  [K in NumberPolicyKey]?: number;
};

/** The four contact details the shop prints at the foot of every page. The server checks each one; an empty text clears it. */
export type ContactKey = 'contactTelegram' | 'contactFacebook' | 'contactEmail' | 'contactPhone';

/** Every key of the Shop tab. */
export type ShopKey = 'helpCenter' | 'hiddenServiceTypes' | ContactKey;

/**
 * The Shop tab's settings, read from `GET /admin/settings`; a key the server never set is missing (a missing `helpCenter` means on, a
 * missing `hiddenServiceTypes` means no type is hidden, a missing contact is empty).
 */
export type ShopSettings = {
  helpCenter?: boolean;
  hiddenServiceTypes?: ServiceType[];
} & { [K in ContactKey]?: string };

/** What the storefront settings route answers: the keys it holds, with their new values. */
export type StorefrontSettings = StorefrontPolicies & ShopSettings;

/** Body of `PATCH /admin/storefront/settings`: only the keys that change. */
export type StorefrontSettingsBody = StorefrontSettings;
