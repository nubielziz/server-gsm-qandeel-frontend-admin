// Quick add's hooks: the supplier's service groups (with its newest run), the start, and the run followed while it goes on in the
// background. A start raises one toast ("Adding 15 services in the background") and a run that ended raises another ("15 services added", or
// the server's words when it failed) and makes the reads it changed stale (decision 047: toasts replace the progress section). The form
// shows a refused start itself, so the start hook toasts no error.
import { useInvalidate } from '@refinedev/core';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { toast } from '@/components/ui';
import type { Id } from '@/lib/api';
import { SERVICE_ROWS_KEY, useApiMutation, useApiQuery } from '@/lib/query';
import { getQuickAddRun, listServiceGroups, startQuickAdd } from '../api';
import { isLive, resultLines, RUN_POLL_MS, servicesText } from '../lib/quickAdd';
import type { QuickAddBody, QuickAddRun } from '../types';
import {
  staleSupplier,
  SUPPLIER_CATALOGUE_KEY,
  SUPPLIER_GROUPS_KEY,
  SUPPLIER_QUICK_ADD_KEY,
  SUPPLIER_STALE_KEYS,
} from './keys';

const NO_ERROR_TOAST = () => false as const;

/**
 * The supplier's service groups with their counts, and its newest run. Counts move whenever anything is imported, so they are
 * read again each time a dialog opens (the app's default is to read a stale answer again on mount).
 */
export function useServiceGroups(supplierId: Id | undefined, enabled = true) {
  return useApiQuery({
    queryKey: [...SUPPLIER_GROUPS_KEY, supplierId],
    queryFn: ({ signal }) => listServiceGroups(supplierId as Id, { signal }),
    enabled: enabled && supplierId !== undefined,
  });
}

/**
 * Starts a quick add. The answer is the queued run; the work goes on in the background, and a toast says how many services it will add
 * (the server's own count, `run.total`).
 */
export function useStartQuickAdd(supplierId: Id) {
  return useApiMutation({
    mutationFn: (body: QuickAddBody) => startQuickAdd(supplierId, body),
    onSuccess: (run) => {
      toast({ kind: 'info', title: `Adding ${servicesText(run.total)} in the background` });
    },
    errorNotification: NO_ERROR_TOAST,
  });
}

/**
 * Follows a run: reads it again every 1.5 seconds while it is `queued` or `running`, and not once it has finished. `tracked` is
 * the run as it is known now (the start's answer, or the newest run of the groups listing) and is shown until the first read
 * arrives. When a run that was live finishes here, the supplier's lists, the services lists, the groups and the dashboard figures
 * are made stale, and one toast says how it ended: how many services it added, or the server's words when it failed. The watch lasts
 * as long as the form is on screen: a run that ends after the person left the page raises no toast.
 */
export function useQuickAddRun(supplier: { id: Id; name: string }, tracked: QuickAddRun | null) {
  const runId = tracked?.id ?? null;
  const invalidate = useInvalidate();
  const queryClient = useQueryClient();
  // The runs seen live by this form: only those that finish while it watches raise the refresh and the toast.
  const seenLive = useRef(new Set<Id>());

  const query = useApiQuery({
    queryKey: [...SUPPLIER_QUICK_ADD_KEY, supplier.id, runId],
    queryFn: ({ signal }) => getQuickAddRun(supplier.id, runId as Id, { signal }),
    enabled: runId !== null,
    placeholderData: tracked ?? undefined,
    refetchInterval: (read) => (read.state.data && isLive(read.state.data) ? RUN_POLL_MS : false),
  });
  const run = query.data ?? tracked ?? undefined;

  useEffect(() => {
    if (!run) return;
    if (isLive(run)) {
      seenLive.current.add(run.id);
      return;
    }
    if (!seenLive.current.delete(run.id)) return;
    void Promise.all([
      ...staleSupplier(supplier.id).map((target) =>
        invalidate({ resource: target.resource, id: target.id, invalidates: ['list', 'many', 'detail'] }),
      ),
      invalidate({ resource: 'services', invalidates: ['list', 'many', 'detail'] }),
      // The services lists' rows and counts read the new services and their supplier chain.
      ...[SUPPLIER_CATALOGUE_KEY, SUPPLIER_GROUPS_KEY, ...SUPPLIER_STALE_KEYS, SERVICE_ROWS_KEY].map(
        (queryKey) => queryClient.invalidateQueries({ queryKey }),
      ),
    ]);
    if (run.status === 'succeeded') {
      const [headline, ...rest] = resultLines(run);
      toast({ kind: 'success', title: headline, body: [`From ${supplier.name}`, ...rest].join('. ') });
    } else if (run.status === 'failed') {
      // A stalled run reads as failed with a hint of its own in `error`; some of its services may have been made before it stopped.
      toast({
        kind: 'error',
        title: run.error ?? 'The quick add stopped before it finished.',
        body: run.created > 0 ? `${servicesText(run.created)} added before it stopped.` : undefined,
        ttl: 12_000,
      });
    }
  }, [run, supplier.id, supplier.name, invalidate, queryClient]);

  return { run, query };
}
