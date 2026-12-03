// Words and lists for the service screens: the five types and the two statuses.
// The type labels are the orders feature's (the demo's spelling in a `TypeTag`, MISMATCHES M21).
import type { SelectOption } from '@/components/ui';
import { TYPE_LABEL } from '@/features/orders';
import { SERVICE_TYPES } from '@/lib/serviceTypes';
import type { ServiceStatus } from '../types';

export { SERVICE_TYPES, TYPE_LABEL };

/** The type menu of a form (no "all" entry). */
export const TYPE_OPTIONS: readonly SelectOption[] = SERVICE_TYPES.map((type) => ({
  value: type,
  label: TYPE_LABEL[type],
}));

/** What the Enabled switch does, in words, for the toast and the switch's accessible name. */
export const STATUS_TOAST: Record<ServiceStatus, { title: string; body: string }> = {
  active: { title: 'enabled', body: 'Merchants can order it again, and it goes on the shop.' },
  disabled: {
    title: 'disabled',
    body: 'Merchants and shop customers no longer see it. Open orders continue.',
  },
};
