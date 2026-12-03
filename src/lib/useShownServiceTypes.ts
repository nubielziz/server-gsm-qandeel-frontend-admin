// useShownServiceTypes: the service types the console's own type menus offer (the Product / Services tabs, Suppliers "Add from"). Staff hide a
// type on Settings > Shop (decision 050: the `hiddenServiceTypes` setting); this hook reads `GET /admin/settings` through the app's query client and
// returns the types left on show. It lives below the features, beside `serviceTypes.ts`, so no feature imports another one for it.
import { useGetIdentity } from '@refinedev/core';
import { useMemo } from 'react';
import { apiGet } from '@/lib/api';
import { hasPermission } from '@/lib/auth/permissions';
import { SETTINGS_KEY, useApiQuery } from '@/lib/query';
import { hiddenServiceTypesOf, SERVICE_TYPES, shownServiceTypes, type ServiceType } from './serviceTypes';

/** How long a read of the settings stays fresh: a menu that mounts again inside this time does not read them again. */
const SETTINGS_FRESH_MS = 60_000;

/**
 * The service types on show: every type minus the hidden ones. While the settings load, when they cannot be read (an error, or a role
 * without `settings:read`) every type is returned: hiding is a convenience for the menus, never a lock (a page opened on a hidden type by
 * its address still works, and the API still takes the type).
 * Side effects: one `GET /admin/settings` for a role that may read settings; the entry is shared with the Settings page (`SETTINGS_KEY`).
 * Do not use it for history (Orders, the dashboard, filters over past data): a hidden type still has its orders.
 * It carries no route tag on purpose: the tag marks the one function per endpoint whose return type is the wire shape (the settings
 * feature's `getSettings`), and the backend's contract check reads this hook's return type as that route's answer otherwise.
 */
export function useShownServiceTypes(): readonly ServiceType[] {
  // `lib` may not import the auth feature: the identity is Refine's, the same one `useMe()` reads.
  const { data: identity } = useGetIdentity<{ permissions?: readonly string[] }>();
  const mayRead = identity?.permissions !== undefined && hasPermission(identity.permissions, 'settings:read');
  const settings = useApiQuery({
    queryKey: SETTINGS_KEY,
    queryFn: ({ signal }) => apiGet<Record<string, unknown>>('/admin/settings', undefined, { signal }),
    enabled: mayRead,
    staleTime: SETTINGS_FRESH_MS,
  });
  const hidden = mayRead && settings.isSuccess ? settings.data.hiddenServiceTypes : undefined;
  return useMemo(
    () => (hidden === undefined ? SERVICE_TYPES : shownServiceTypes(hiddenServiceTypesOf(hidden))),
    [hidden],
  );
}
