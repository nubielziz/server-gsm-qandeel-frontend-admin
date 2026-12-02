// SupplierTop: what every view about one supplier starts with (decision 046): its name, state, API type and host with Test connection, Sync now
// and the "⋯" menu, and the red or orange banner of an enabled supplier that is not healthy. It runs the test, sync and enable actions.
import type { SupplierGrants } from '../hooks/useSupplierGrants';
import { useSupplierDetail } from '../hooks/useSupplierDetail';
import { useSetSupplierEnabled, useSyncSupplier, useTestSupplier } from '../hooks/useSupplierMutations';
import { needsAttention } from '../lib/state';
import type { Supplier } from '../types';
import { SupplierBanner } from './SupplierBanner';
import { SupplierHead } from './SupplierHead';
import type { SupplierDialogState } from './supplierDialogState';

export interface SupplierTopProps {
  /** The supplier as the list has it, so the header always agrees with the strip. */
  supplier: Supplier;
  grants: SupplierGrants;
  onDialog: (dialog: SupplierDialogState) => void;
}

/** The header block of a supplier's views. The detail read gives the menu the linked services (the Disable dialog counts them). */
export function SupplierTop({ supplier, grants, onDialog }: SupplierTopProps) {
  const { detail } = useSupplierDetail(supplier.id);
  const test = useTestSupplier();
  const sync = useSyncSupplier();
  const enable = useSetSupplierEnabled({ toastErrors: true });
  const bad = needsAttention(supplier);
  return (
    <section className="panel mb-3" aria-label={`${supplier.name}`}>
      <SupplierHead
        supplier={supplier}
        grants={grants}
        links={detail?.links}
        bannerPrimary={bad && supplier.openOrders > 0}
        testing={test.isPending}
        syncing={sync.isPending}
        onTest={() => test.mutate(supplier)}
        onSync={() => sync.mutate(supplier)}
        onEnable={(target) => enable.mutate({ supplier: target, enabled: true })}
        onDialog={onDialog}
      />
      {bad && (
        <SupplierBanner
          supplier={supplier}
          grants={grants}
          onReroute={() => onDialog({ kind: 'reroute', supplier })}
        />
      )}
    </section>
  );
}
