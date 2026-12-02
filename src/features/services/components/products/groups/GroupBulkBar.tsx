// GroupBulkBar: "Check All / Uncheck All   With selected: [Activate] [Deactivate] [Delete]" under the Group table. Activate and Deactivate run at
// once; Delete asks first and names the services that go with the groups (backend decision 082: a group's delete takes its services); a
// refusal comes back in a summary in the server's words, and that group stays.
import { useState } from 'react';
import { BulkSummaryDialog, Button, ConfirmDialog, WithSelected, type BulkSummary } from '@/components/ui';
import { useGroupBulk } from '../../../hooks/useGroupActions';
import type { ServiceGrants } from '../../../hooks/useServiceGrants';
import type { ServiceCategory } from '../../../types';

export interface GroupBulkBarProps {
  /** The ticked groups. */
  selected: readonly ServiceCategory[];
  onCheckAll: () => void;
  onUncheckAll: () => void;
  /** An action ended (whatever it did): the ticks are cleared. */
  onDone: () => void;
  grants: ServiceGrants;
}

/**
 * The services a delete takes, in words: "the 12 services in it", "no service" when the ticked groups are empty, "every service in them"
 * when a count is missing.
 */
function servicesText(groups: readonly ServiceCategory[], many: boolean): string {
  const where = many ? 'them' : 'it';
  if (groups.some((group) => group.serviceCount === undefined)) return `every service in ${where}`;
  const count = groups.reduce((sum, group) => sum + (group.serviceCount ?? 0), 0);
  if (count === 0) return 'no service';
  return `the ${count} ${count === 1 ? 'service' : 'services'} in ${where}`;
}

/** The strip and its two dialogs: the delete question and the summary of what the server refused. */
export function GroupBulkBar({ selected, onCheckAll, onUncheckAll, onDone, grants }: GroupBulkBarProps) {
  const bulk = useGroupBulk();
  const [confirming, setConfirming] = useState(false);
  const [summary, setSummary] = useState<BulkSummary | null>(null);
  const updateLock = grants.needs('catalog:update');
  const deleteLock = grants.needs('catalog:delete');
  const busy = bulk.progress !== null;

  async function run(action: () => Promise<BulkSummary | null>) {
    setSummary(await action());
    onDone();
  }

  const many = selected.length !== 1;
  const services = servicesText(selected, many);
  return (
    <>
      <WithSelected count={selected.length} onCheckAll={onCheckAll} onUncheckAll={onUncheckAll}>
        <Button
          size="sm"
          {...updateLock}
          disabled={updateLock.disabled || busy}
          onClick={() => void run(() => bulk.activate(selected))}
        >
          Activate
        </Button>
        <Button
          size="sm"
          {...updateLock}
          disabled={updateLock.disabled || busy}
          onClick={() => void run(() => bulk.deactivate(selected))}
        >
          Deactivate
        </Button>
        <Button
          size="sm"
          variant="danger"
          {...deleteLock}
          disabled={deleteLock.disabled || busy}
          onClick={() => setConfirming(true)}
        >
          Delete
        </Button>
      </WithSelected>
      {bulk.progress && (
        <p role="status" className="px-3.5 text-xs text-ink3">
          {bulk.progress.verb} {bulk.progress.done} of {bulk.progress.total}…
        </p>
      )}
      {confirming && (
        <ConfirmDialog
          open
          title={many ? `Delete ${selected.length} groups?` : `Delete ${selected[0]?.name ?? 'the group'}?`}
          body={
            <>
              <p>
                {many ? 'These groups are' : 'This group is'} removed for good, with {services}. A service
                that orders, suppliers or the shop use is archived instead: it leaves every list, and its
                orders keep their history.
              </p>
              {many && (
                <ul className="mt-2 list-disc ps-5">
                  {selected.map((group) => (
                    <li key={group.id}>{group.name}</li>
                  ))}
                </ul>
              )}
            </>
          }
          confirm={many ? 'Delete groups' : 'Delete group'}
          kind="danger"
          onClose={() => setConfirming(false)}
          onConfirm={() => run(() => bulk.remove(selected))}
        />
      )}
      {summary && (
        <BulkSummaryDialog
          summary={summary}
          unit={{ one: 'group', many: 'groups' }}
          onClose={() => setSummary(null)}
        />
      )}
    </>
  );
}
