// ActiveCell: the one switch of a row of the All view. "Active" is the service's status: merchants can order an active service, and the
// server puts it on the shop too when it is switched on (decision 083, point 5), so there is no separate shop switch. The permission lock
// and the hint stay; the server still checks every call.
import { SquareToggle } from '@/components/ui';
import type { ServiceGrants } from '../../../hooks/useServiceGrants';
import type { Service } from '../../../types';

export interface ActiveCellProps {
  service: Service;
  grants: ServiceGrants;
  /** The row's status is saving: the square waits and a second press does nothing. */
  busy: boolean;
  onToggle: (service: Service) => void;
}

/** A green square when the service is active, a hollow one when it is switched off; a button that flips it. */
export function ActiveCell({ service, grants, busy, onToggle }: ActiveCellProps) {
  const lock = grants.needs('catalog:update');
  const on = service.status === 'active';
  return (
    <SquareToggle
      on={on}
      busy={busy}
      disabled={lock.disabled}
      label={`${service.name} active`}
      title={
        lock.title ??
        (on
          ? 'Active, for merchants and the shop. Press to switch it off.'
          : 'Switched off. Press to switch it on, for merchants and the shop.')
      }
      onToggle={() => onToggle(service)}
    />
  );
}
