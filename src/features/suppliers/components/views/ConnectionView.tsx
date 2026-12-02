// ConnectionView: the "Connection" view of the Suppliers page (decision 046): what is stored (API type, base URL, account, a hint of the key,
// the last sync, the alert and the limits) beside the form that changes it (`PATCH /admin/suppliers/:id`), saved by the pinned bar. Only the
// fields that changed are sent, and nothing when none did; an empty key field keeps the stored key. It was the "Edit connection" dialog.
import { useForm } from 'react-hook-form';
import { dialogSubmit, PartForm, SectionHeading, toast } from '@/components/ui';
import type { SupplierGrants } from '../../hooks/useSupplierGrants';
import { useUpdateSupplier } from '../../hooks/useSupplierMutations';
import { fixedFactsLine } from '../../lib/connection';
import {
  changedFields,
  hasCustomLimits,
  SUPPLIER_FIELDS,
  valuesOf,
  type SupplierFormValues,
} from '../../lib/input';
import type { Supplier } from '../../types';
import { SupplierConnection } from '../SupplierConnection';
import { SupplierFields } from '../SupplierFields';

export interface ConnectionViewProps {
  supplier: Supplier;
  grants: SupplierGrants;
}

/** The stored connection and its form. Without `suppliers:update` the fields are read-only and the bar says why. */
export function ConnectionView({ supplier, grants }: ConnectionViewProps) {
  const lock = grants.needs('suppliers:update');
  const update = useUpdateSupplier();
  const form = useForm<SupplierFormValues>({ defaultValues: valuesOf(supplier) });
  const fixedFacts = fixedFactsLine(supplier);

  const submit = dialogSubmit(
    form,
    async (values) => {
      const body = changedFields(supplier, values);
      if (Object.keys(body).length === 0) {
        toast({ kind: 'info', title: 'Nothing changed' });
        return;
      }
      await update.mutateAsync({ supplier, body });
      // What was saved is the new starting point; the key is write-only, so its field empties again.
      form.reset({ ...values, apiKey: '' });
    },
    { fields: SUPPLIER_FIELDS },
  );

  return (
    <PartForm
      label={`Connection of ${supplier.name}`}
      onSubmit={submit}
      dirty={form.formState.isDirty}
      lock={lock}
      submitLabel="Save changes"
    >
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="panel">
          <SupplierConnection supplier={supplier} />
        </div>
        <div className="panel p-3.5">
          <SectionHeading as="h3">Edit connection</SectionHeading>
          <p className="mb-3 mt-1 text-sm text-ink3">
            Changes are written to the audit log. Test the connection after changing the key or the URL.
          </p>
          {fixedFacts && <p className="mb-3 text-sm text-ink2">{fixedFacts}</p>}
          <fieldset disabled={lock.disabled} className="min-w-0">
            <SupplierFields form={form} editing foldOpen={hasCustomLimits(supplier)} />
          </fieldset>
        </div>
      </div>
    </PartForm>
  );
}
