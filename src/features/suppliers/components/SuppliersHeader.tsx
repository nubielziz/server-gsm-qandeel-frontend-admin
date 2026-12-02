// SuppliersHeader: the page title with how many suppliers there are, how many are not healthy and how many are low on balance. Ports the
// `pageHead` of pageSuppliers in 44-p-suppliers.js; connecting a supplier is the +Add Supplier view now (decision 046), not a header button.
import { PageHeader } from '@/components/ui';
import { summarize } from '../lib/state';
import type { Supplier } from '../types';

export interface SuppliersHeaderProps {
  /** Undefined while the list loads: the title shows alone. */
  suppliers: readonly Supplier[] | undefined;
}

/** The title and the health counts. */
export function SuppliersHeader({ suppliers }: SuppliersHeaderProps) {
  const counts = suppliers && suppliers.length > 0 ? summarize(suppliers) : null;
  return (
    <PageHeader
      title="Suppliers"
      sub={
        counts && (
          <>
            {counts.total} {counts.total === 1 ? 'supplier' : 'suppliers'}
            {counts.unhealthy > 0 ? (
              <>
                , <span className="font-medium text-serious-fg">{counts.unhealthy} not healthy</span>
              </>
            ) : (
              ', all healthy'
            )}
            {counts.low > 0 && (
              <>
                , <span className="font-medium text-warn-fg">{counts.low} low on prepaid balance</span>
              </>
            )}
          </>
        )
      }
    />
  );
}
