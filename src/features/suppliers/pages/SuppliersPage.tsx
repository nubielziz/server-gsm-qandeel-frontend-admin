// SuppliersPage: the Suppliers page (`/suppliers`), laid out like the Product / Services page (decision 046): the title with the health counts,
// a strip of tabs with one tab per supplier, a row of text links for the views (+Add Supplier, Health & API Log, Connection, +Add Services, +Add
// Group), then the view. Each link is a full view of the page, kept in the address (`?supplier=<id>&view=<view>`); the confirmations (disable,
// delete, reroute) stay dialogs. The page only composes; the server owns every number. The two add views are the only way to add a supplier's
// services from this page (decision 047).
import { useState } from 'react';
import { EmptyState, ErrorState, Panel, SkeletonTable, toast } from '@/components/ui';
import { OrderDrawerHost } from '@/features/orders';
import { useTabEnter } from '@/lib/motion';
import { SupplierDialogs } from '../components/SupplierDialogs';
import { SuppliersHeader } from '../components/SuppliersHeader';
import { SuppliersNav } from '../components/SuppliersNav';
import { SupplierTop } from '../components/SupplierTop';
import type { SupplierDialogState } from '../components/supplierDialogState';
import { AddFromView } from '../components/views/AddFromView';
import { AddSupplierView } from '../components/views/AddSupplierView';
import { ConnectionView } from '../components/views/ConnectionView';
import { HealthView } from '../components/views/HealthView';
import { useSupplierGrants } from '../hooks/useSupplierGrants';
import { useSupplierPageActions } from '../hooks/useSupplierPageActions';
import { useSuppliers } from '../hooks/useSuppliers';
import { useSuppliersAddress } from '../hooks/useSuppliersAddress';
import { SUPPLIERS_VIEWS } from '../lib/paths';
import { SUPPLIERS_VIEW_SPECS } from '../lib/suppliersViews';
import type { SupplierDetail } from '../types';

/** The route component: loads the list, reads the supplier and the view from the address and composes the rows of links, the view and the dialogs. */
export function SuppliersPage() {
  const grants = useSupplierGrants();
  const list = useSuppliers({ enabled: grants.ready });
  const suppliers = list.query.isSuccess ? list.suppliers : undefined;
  const { selected, view, kind, usable, open } = useSuppliersAddress(suppliers, grants);
  const [dialog, setDialog] = useState<SupplierDialogState | null>(null);
  const { test } = useSupplierPageActions();
  // The view fades in from the side of the tab or link that was clicked: suppliers in the strip's order, views in the row's order.
  const viewKey = view === 'add' ? 'add' : selected && view ? `${selected.id}:${view}` : '';
  const viewBox = useTabEnter(viewKey, [
    'add',
    ...(suppliers ?? []).flatMap((supplier) => SUPPLIERS_VIEWS.map((id) => `${supplier.id}:${id}`)),
  ]);

  function connected(supplier: SupplierDetail) {
    open({ supplier: supplier.id, view: 'health' });
    toast({
      kind: 'success',
      title: `${supplier.name} connected`,
      body: 'Test the connection to make sure the key works.',
      action: grants.can('suppliers:update')
        ? { label: 'Test connection', run: () => test.mutate(supplier) }
        : undefined,
      ttl: 12_000,
    });
  }

  let body;
  if (list.query.isError) {
    body = (
      <Panel flush>
        <ErrorState
          title="Could not load the suppliers"
          error={list.query.error}
          onRetry={() => void list.query.refetch()}
        />
      </Panel>
    );
  } else if (view === null) {
    body = (
      <Panel flush>
        <EmptyState icon="server" title="No suppliers connected">
          Your role cannot connect a supplier. Ask an owner to connect one (Dhru Fusion 6.1).
        </EmptyState>
      </Panel>
    );
  } else if (view === undefined) {
    body = (
      <Panel flush>
        <SkeletonTable cols={4} rows={6} />
      </Panel>
    );
  } else if (view === 'add') {
    body = <AddSupplierView grants={grants} onConnected={connected} />;
  } else if (selected) {
    // A new supplier or view starts with fresh state: the forms are filled from the supplier they show.
    const key = `${selected.id}:${view}`;
    body = (
      <>
        <SupplierTop key={selected.id} supplier={selected} grants={grants} onDialog={setDialog} />
        {view === 'health' && <HealthView key={key} supplier={selected} grants={grants} />}
        {view === 'connection' && <ConnectionView key={key} supplier={selected} grants={grants} />}
        {(view === 'services' || view === 'groups') && (
          <AddFromView
            key={key}
            supplier={selected}
            way={view}
            kind={kind}
            onKind={(next) => open({ supplier: selected.id, view, kind: next }, { replace: true })}
          />
        )}
      </>
    );
  }

  const label = SUPPLIERS_VIEW_SPECS.find((spec) => spec.id === view)?.label ?? 'Suppliers';
  return (
    <div className="page-frame">
      <SuppliersHeader suppliers={suppliers} />
      {suppliers && usable && view && (
        <SuppliersNav suppliers={suppliers} selectedId={selected?.id} view={view} usable={usable} />
      )}
      <section ref={viewBox} aria-label={label} className="flex flex-1 flex-col">
        {body}
      </section>
      <OrderDrawerHost />
      <SupplierDialogs dialog={dialog} onChange={setDialog} onDeleted={() => open({}, { replace: true })} />
    </div>
  );
}
