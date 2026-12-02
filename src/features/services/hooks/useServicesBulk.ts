// The bulk actions on ticked services that have no bulk route: one call per ticked service, one after the other, with one progress line,
// one toast and a summary of the refusals (the shared runner, MISMATCHES M23). Enable, Disable and Move to group change the service;
// Delete removes it (the server refuses a service that has orders). Enable also puts the service on the shop: the server does it (decision
// 083), so there is no shop action here. The All view of the Product / Services page uses it for its "With selected" strip.
import { useCallback } from 'react';
import { toast, type BulkSummary } from '@/components/ui';
import { summarizeOutcome, useSequentialRun, type SequentialOutcome } from '@/lib/bulk';
import { deleteService, updateService } from '../api';
import type { Service, ServiceCategory } from '../types';
import { useServicesRefresh } from './useServicesRefresh';

const NAMING = { keyOf: (service: Service) => service.id, labelOf: (service: Service) => service.name };
const servicesText = (count: number) => `${count} ${count === 1 ? 'service' : 'services'}`;

/** Which ticked services each action would change, from the row facts (the server still decides each one). */
export function bulkTargets(services: readonly Service[]) {
  return {
    enable: services.filter((service) => service.status === 'disabled'),
    disable: services.filter((service) => service.status === 'active'),
  };
}

/** What a finished action hands back: the summary when something was refused. */
export type BulkResult = { summary: BulkSummary | null };

/** `progress` is set while a run goes; each action resolves with what the view shows next. */
export function useServicesBulk() {
  const refresh = useServicesRefresh();
  // The run hands the ticked ids to `refresh`, so each changed service's own record (an open edit view) is made stale too.
  const { run, progress } = useSequentialRun<number>(refresh);

  /** Runs one single call per service and tells how it went: a toast, and the summary when some were refused. */
  const each = useCallback(
    async (
      verbs: { doing: string; done: string },
      targets: readonly Service[],
      step: (service: Service) => Promise<unknown>,
    ): Promise<BulkSummary | null> => {
      if (targets.length === 0) {
        toast({ kind: 'info', title: 'Nothing to change', body: 'None of the ticked services needs it.' });
        return null;
      }
      const byId = new Map(targets.map((service) => [service.id, service]));
      const outcome: SequentialOutcome<number> = await run(
        verbs.doing,
        targets.map((service) => service.id),
        (id) => step(byId.get(id) as Service),
      );
      toast(
        outcome.done > 0
          ? { kind: 'success', title: `${servicesText(outcome.done)} ${verbs.done}` }
          : { kind: 'error', title: `No service was ${verbs.done}`, body: outcome.failed[0]?.reason },
      );
      const summary = summarizeOutcome(verbs.done, targets, outcome, NAMING);
      return summary.failed.length > 0 ? summary : null;
    },
    [run],
  );

  const moveTo = useCallback(
    async (services: readonly Service[], category: ServiceCategory): Promise<BulkResult> => ({
      summary: await each(
        { doing: 'Moving', done: `moved to ${category.name}` },
        services.filter((service) => service.categoryId !== category.id),
        (service) => updateService(service.id, { categoryId: category.id }),
      ),
    }),
    [each],
  );

  const enable = useCallback(
    async (services: readonly Service[]): Promise<BulkResult> => ({
      summary: await each({ doing: 'Enabling', done: 'enabled' }, bulkTargets(services).enable, (service) =>
        updateService(service.id, { status: 'active' }),
      ),
    }),
    [each],
  );

  const disable = useCallback(
    async (services: readonly Service[]): Promise<BulkResult> => ({
      summary: await each(
        { doing: 'Disabling', done: 'disabled' },
        bulkTargets(services).disable,
        (service) => updateService(service.id, { status: 'disabled' }),
      ),
    }),
    [each],
  );

  /** Deletes every ticked service; the server refuses the ones it still needs (for example a service with orders), and they are listed. */
  const remove = useCallback(
    async (services: readonly Service[]): Promise<BulkResult> => ({
      summary: await each({ doing: 'Deleting', done: 'deleted' }, services, (service) =>
        deleteService(service.id),
      ),
    }),
    [each],
  );

  return { moveTo, enable, disable, remove, progress };
}
