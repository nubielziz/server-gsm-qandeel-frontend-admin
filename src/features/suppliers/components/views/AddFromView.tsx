// AddFromView: the "+Add Services" and "+Add Group" views of the Suppliers page (decision 047): the heading "Add services from <name>" or "Add groups
// from <name>", a switch for the kind of service, then the add-from-supplier form with the supplier of the strip and the way fixed, in place and
// with no dialog. The form is the one of the Product / Services page's +Add Service view; the table of the services the supplier feeds is gone.
import { SectionHeading, SegmentedControl } from '@/components/ui';
import { SERVICE_TYPES, TYPE_LABEL, type ServiceType } from '@/lib/serviceTypes';
import type { Supplier } from '../../types';
import { AddFromSupplierForm } from '../addFromSupplier/AddFromSupplierForm';
import type { AddWay } from '../addFromSupplier/lib/addRules';

export interface AddFromViewProps {
  supplier: Supplier;
  /** Single services (+Add Services) or whole groups (+Add Group). */
  way: AddWay;
  /** The kind of service the form adds (the address keeps it). */
  kind: ServiceType;
  onKind: (kind: ServiceType) => void;
}

const KIND_ITEMS = SERVICE_TYPES.map((type) => ({ value: type, label: `${TYPE_LABEL[type]} Service` }));

/** The heading of each way: what the view adds, and from whom. */
const HEADING: Readonly<Record<AddWay, string>> = {
  services: 'Add services from',
  groups: 'Add groups from',
};

/** The heading, the kind switch and the form. A kind or a way starts the form again, so a pick never crosses from one to the other. */
export function AddFromView({ supplier, way, kind, onKind }: AddFromViewProps) {
  // The kind switch mounts another form: it waits while a start, a preview or an import is on its way.
  const header = (busy: boolean) => (
    <>
      <SectionHeading>
        {HEADING[way]} {supplier.name}
      </SectionHeading>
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
      key={`${supplier.id}:${way}:${kind}`}
      type={kind}
      fixedSupplier
      way={way}
      initial={{ supplierId: supplier.id }}
      header={header}
    />
  );
}
