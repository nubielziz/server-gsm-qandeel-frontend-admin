// The "With selected" actions of the All view: runs one (useServicesBulk), unticks the services it covered and keeps the summary of what the
// server refused until it is closed.
import { useCallback, useState } from 'react';
import type { BulkSummary, RowSelection } from '@/components/ui';
import { useServicesBulk, type BulkResult } from '../../../hooks/useServicesBulk';
import type { Service } from '../../../types';

/** The actions, `finish` to run one over some services, and the summary of refusals to show until it is closed. */
export function useAllBulk(selection: RowSelection<number>) {
  const bulk = useServicesBulk();
  const [summary, setSummary] = useState<BulkSummary | null>(null);

  const { setMany } = selection;
  const finish = useCallback(
    async (action: Promise<BulkResult>, covered: readonly Service[]) => {
      const result = await action;
      setMany(
        covered.map((service) => service.id),
        false,
      );
      if (result.summary) setSummary(result.summary);
    },
    [setMany],
  );

  const closeSummary = useCallback(() => setSummary(null), []);

  return { bulk, finish, summary, closeSummary };
}
