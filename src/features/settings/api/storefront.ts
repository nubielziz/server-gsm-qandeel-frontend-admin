// Storefront settings (`PATCH /admin/storefront/settings`): the policies of the Policies tab (guest checkout, 3D Secure, the
// refund window…) and the keys of the Shop tab (Help Center, hidden service types, contact details). The payment methods and the email
// templates have their own routes and tabs. Needs `settings:storefront`.
import { apiPatch, type ApiInit } from '@/lib/api';
import type { StorefrontSettings, StorefrontSettingsBody } from '../types';

/**
 * Changes storefront settings (policies and the Shop tab's keys); only the keys that change are sent. The server validates each value (a
 * `422` names the key and says why), writes the audit log and answers the settings after the change. The new values show in
 * `GET /admin/settings` too.
 * Assumed contract: body is flat keys (see `StorefrontSettings`), answer the same keys with their new values.
 * @route PATCH /admin/storefront/settings
 */
export function updateStorefrontSettings(
  body: StorefrontSettingsBody,
  init?: ApiInit,
): Promise<StorefrontSettings> {
  return apiPatch<StorefrontSettings>('/admin/storefront/settings', body, init);
}
