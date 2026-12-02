// AddSupplierView: the "+Add Supplier" view of the Suppliers page (decision 046): name, base URL, account and API key, with the alert and the
// limits in a "More options" fold (decision 035), saved by the pinned bar (`POST /admin/suppliers`). The API type and the currency are not
// asked: a new supplier is sent the Dhru driver and USD. It was the "Connect supplier" dialog.
import { useForm } from 'react-hook-form';
import { dialogSubmit, PartForm, SectionHeading } from '@/components/ui';
import type { SupplierGrants } from '../../hooks/useSupplierGrants';
import { useCreateSupplier } from '../../hooks/useSupplierMutations';
import { SUPPLIER_FIELDS, toCreateBody, type SupplierFormValues } from '../../lib/input';
import type { SupplierDetail } from '../../types';
import { SupplierFields } from '../SupplierFields';

const EMPTY: SupplierFormValues = {
  name: '',
  baseUrl: '',
  username: '',
  apiKey: '',
  lowBalanceAlert: '',
  maxConcurrency: '',
  rateLimitPerMin: '',
  timeoutMs: '',
};

export interface AddSupplierViewProps {
  grants: SupplierGrants;
  /** Called with the new supplier once it is saved: the page opens it and offers to test the connection. */
  onConnected: (supplier: SupplierDetail) => void;
}

/** The empty connection form. Without `suppliers:create` the bar says what is missing. */
export function AddSupplierView({ grants, onConnected }: AddSupplierViewProps) {
  const create = useCreateSupplier();
  const form = useForm<SupplierFormValues>({ defaultValues: EMPTY });
  const lock = grants.needs('suppliers:create');

  const submit = dialogSubmit(
    form,
    async (values) => {
      onConnected(await create.mutateAsync(toCreateBody(values)));
    },
    { fields: SUPPLIER_FIELDS },
  );

  return (
    <PartForm
      label="Add Supplier"
      onSubmit={submit}
      dirty={form.formState.isDirty}
      lock={lock}
      submitLabel="Connect"
    >
      <SectionHeading className="mt-2">Add Supplier</SectionHeading>
      <p className="mb-3 mt-1 text-sm text-ink3">
        Connect a supplier API (Dhru Fusion 6.1). The API key is stored encrypted and is never shown again.
      </p>
      <fieldset disabled={lock.disabled} className="min-w-0 max-w-xl">
        <SupplierFields form={form} editing={false} />
      </fieldset>
    </PartForm>
  );
}
