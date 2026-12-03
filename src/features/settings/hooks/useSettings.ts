// The system settings as a cached read. The settings page will use it for its tabs; the access page reads the
// admin-console restriction from it.
import { SETTINGS_KEY, useApiQuery } from '@/lib/query';
import { getSettings } from '../api';

// The key is shared (`src/lib/query/sharedKeys.ts`): the console's type menus read the same entry. A mutation that changes a setting
// invalidates it.
export { SETTINGS_KEY };

/** `data` is the flat settings object. Pass `enabled: false` while the staff member may not read settings. */
export function useSettings(options: { enabled?: boolean } = {}) {
  return useApiQuery({
    queryKey: SETTINGS_KEY,
    queryFn: ({ signal }) => getSettings({ signal }),
    enabled: options.enabled ?? true,
  });
}
