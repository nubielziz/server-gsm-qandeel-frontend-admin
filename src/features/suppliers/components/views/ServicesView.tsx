// ServicesView: the "Add Services" view of the Suppliers page (decision 046): the services of the console this supplier feeds, then the form
// that adds more of its services, by whole groups (what "Quick add" did) or one by one (what "Import services" did), in place and with no
// dialog. The form is the one of the Product / Services page's +Add Service view, with this supplier fixed and a switch for the kind.
import { SectionHeading, SegmentedControl } from '@/components/ui';
import { useStartPublish } from '@/features/storefront';
import { SERVICE_TYPES, TYPE_LABEL, type ServiceType } from '@/lib/serviceTypes';
import type { SupplierGrants } from '../../hooks/useSupplierGrants';
import { useSupplierDetail } from '../../hooks/useSupplierDetail';
import type { Supplier } from '../../types';
import { AddFromSupplierForm } from '../addFromSupplier/AddFromSupplierForm';
import { SupplierServices } from '../SupplierServices';
import type { SupplierDialogState } from '../supplierDialogState';

export interface ServicesViewProps {
  supplier: Supplier;
  grants: SupplierGrants;
  /** The kind of service the form adds (the address keeps it). */
  kind: ServiceType;
  onKind: (kind: ServiceType) => void;
  onDialog: (dialog: SupplierDialogState) => void;
}

const KIND_ITEMS = SERVICE_TYPES.map((type) => ({ value: type, label: `${TYPE_LABEL[type]} Service` }));

/** The table and the add form; a run that added services reads the table again. */
export function ServicesView({ supplier, grants, kind, onKind, onDialog }: ServicesViewProps) {
  const { detail, query } = useSupplierDetail(supplier.id);
  const publish = useStartPublish();
  // The kind switch mounts another form: it waits while a start, a preview or an import is on its way.
  const header = (busy: boolean) => (
    <>
      <div className="panel mb-4">
        <SupplierServices
          supplier={supplier}
          links={detail?.links}
          failed={query.isError}
          error={query.error}
          onRetry={() => void query.refetch()}
          grants={grants}
          onPublish={() => publish.start({ scope: { kind: 'supplier', supplierId: supplier.id } })}
          publishing={publish.pending}
          onEditLinks={(link) => onDialog({ kind: 'links', supplier, link })}
        />
      </div>
      <SectionHeading>Add services from {supplier.name}</SectionHeading>
      <fieldset disabled={busy} className="min-w-0">
        <SegmentedControl
          label="Kind of service"
          items={KIND_ITEMS}
          value={kind}
          onChange={onKind}
          className="mb-1 mt-2"
        />
      </fieldset>
    </>
  );
  return (
    <AddFromSupplierForm
      key={`${supplier.id}:${kind}`}
      type={kind}
      fixedSupplier
      initial={{ supplierId: supplier.id, from: 'groups' }}
      header={header}
      onDone={() => void query.refetch()}
    />
  );
}
