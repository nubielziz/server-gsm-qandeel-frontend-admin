// SectionsTab: the "Home sections" tab (a backend addition, no demo page): the rows that make up the shop's home page below the hero.
// An intro, the counter ("3 of 12 sections"), Add section, and the sections as cards in staff's order (drag, Shown switch, Edit, Delete).
// Needs storefront:read; adding needs storefront:create and every other change storefront:update. The server decides every refusal.
import { useState } from 'react';
import { Button, EmptyState, Icon, Panel, QueryState, Skeleton } from '@/components/ui';
import { useHomeSections } from '../hooks/useHomeSections';
import { useSectionOrder } from '../hooks/useSectionOrder';
import type { StorefrontGrants } from '../hooks/useStorefrontGrants';
import { SECTIONS_FULL_WORDS, SECTIONS_INTRO } from '../lib/homeSections';
import { MAX_HOME_SECTIONS, type HomeSection } from '../types';
import { SectionCounter } from './sections/SectionCounter';
import { SectionDeleteDialog } from './sections/SectionDeleteDialog';
import { SectionDialog } from './sections/SectionDialog';
import { SectionList } from './sections/SectionList';

type Dialog = { kind: 'create' } | { kind: 'edit' | 'delete'; section: HomeSection };

/** Placeholder cards in the shape of the list. */
function SectionSkeleton() {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <Skeleton key={index} height={72} className="rounded-lg" />
      ))}
    </div>
  );
}

/** Intro, counter, Add section and the list; owns the dialogs. */
export function SectionsTab({ grants }: { grants: StorefrontGrants }) {
  const { sections, query } = useHomeSections(grants.ready);
  const { list, drop } = useSectionOrder(sections);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  // The button waits for the permission first, then for room on the home page; each says why in its title.
  const add = grants.needs('storefront:create');
  const full = list.length >= MAX_HOME_SECTIONS;
  const addLock = add.disabled ? add : full ? { disabled: true, title: SECTIONS_FULL_WORDS } : add;

  return (
    <>
      <Panel
        title="Home sections"
        sub={SECTIONS_INTRO}
        right={
          query.isSuccess ? (
            <div className="flex flex-wrap items-center gap-3">
              <SectionCounter count={list.length} />
              <Button variant="primary" {...addLock} onClick={() => setDialog({ kind: 'create' })}>
                <Icon name="plus" className="ic-sm" />
                Add section
              </Button>
            </div>
          ) : undefined
        }
      >
        <QueryState
          isLoading={query.isLoading}
          isError={query.isError}
          error={query.error}
          isEmpty={list.length === 0}
          errorTitle="Could not load the sections"
          onRetry={() => void query.refetch()}
          skeleton={<SectionSkeleton />}
          empty={
            <EmptyState icon="inbox" title="No sections yet">
              The home page shows only the hero and the brand tiles. Add a section to put a row of services or
              a row of pictures below them.
            </EmptyState>
          }
        >
          <SectionList
            sections={list}
            lock={grants.needs('storefront:update')}
            onDrop={drop}
            onEdit={(section) => setDialog({ kind: 'edit', section })}
            onDelete={(section) => setDialog({ kind: 'delete', section })}
          />
        </QueryState>
      </Panel>
      {dialog?.kind === 'create' && <SectionDialog section={null} onClose={() => setDialog(null)} />}
      {/* The section as the list holds it now: the pictures' panel shows each change as soon as the list is read again. */}
      {dialog?.kind === 'edit' && (
        <SectionDialog
          section={list.find((row) => row.id === dialog.section.id) ?? dialog.section}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'delete' && (
        <SectionDeleteDialog section={dialog.section} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
