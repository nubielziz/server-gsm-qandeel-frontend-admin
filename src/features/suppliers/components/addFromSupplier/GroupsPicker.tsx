// GroupsPicker: the whole-groups picker of the Add-from-supplier form, in place: a Quick Search box, the table of the supplier's groups of the
// page's kind with a tick box each (a lock and "Already added" for a group that is in the console, decision 048), "Check All / Uncheck All"
// and what is picked. The notes about prices and the last run are gone (decision 047).
import { useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LegendBox,
  SearchInput,
  SectionHeading,
  SkeletonTable,
} from '@/components/ui';
import { TYPE_LABEL } from '@/lib/serviceTypes';
import {
  allPickable,
  groupsText,
  matchesSearch,
  MAX_QUICK_ADD_GROUPS,
  servicesText,
} from '../../lib/quickAdd';
import { CheckStrip } from './CheckStrip';
import { GroupsTable } from './GroupsTable';
import type { AddState } from './hooks/useAddFromSupplier';

/** The picker. Nothing here works out a count: every figure is the server's (`addable`, `imported`, `unavailable`, `unsupported`). */
export function GroupsPicker({ add }: { add: AddState }) {
  const { groupsQuery, kindList, groups, type } = add;
  const [text, setText] = useState('');
  const data = groupsQuery.data;

  if (data === undefined) {
    return groupsQuery.isError ? (
      <ErrorState
        title="Could not load the supplier's groups"
        error={groupsQuery.error}
        onRetry={() => void groupsQuery.refetch()}
      />
    ) : (
      <SkeletonTable cols={4} rows={5} />
    );
  }

  const kind = TYPE_LABEL[type];
  if (kindList.length === 0) {
    return (
      <EmptyState icon="inbox" title={`No ${kind} services`}>
        This supplier lists no {kind} services yet. Sync the supplier to copy its service list, or look at
        another kind.
      </EmptyState>
    );
  }
  const every = allPickable(kindList);
  const { picked } = groups;
  const shown = kindList.filter((group) => matchesSearch(group, text));
  return (
    <section aria-label="Groups to add" className="space-y-3 pb-4">
      <SectionHeading>Groups to add</SectionHeading>
      {/* The groups stay listed, each one added already with its lock (decision 048), so the person sees what is there. */}
      {every.groups === 0 && (
        <p className="text-sm text-ink2" role="status">
          Nothing to add: every {kind} group of this supplier is already added, or cannot be added.
        </p>
      )}
      <LegendBox legend="Quick Search">
        <SearchInput
          value={text}
          onChange={setText}
          placeholder="Search groups"
          // Enter must not submit the form (that would press Add).
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.preventDefault();
          }}
        />
      </LegendBox>
      <div>
        <GroupsTable rows={shown} selection={groups.selection} />
        <CheckStrip
          onCheckAll={() => groups.selection.setMany(every.keys, true)}
          onUncheckAll={() => groups.selection.clear()}
          summary={`${groupsText(picked.groups)} picked, ${servicesText(picked.services)} to add`}
        />
      </div>
      {picked.tooMany && (
        <p className="text-xs text-crit-fg" role="alert">
          Pick at most {MAX_QUICK_ADD_GROUPS} groups, or all of them.
        </p>
      )}
    </section>
  );
}
