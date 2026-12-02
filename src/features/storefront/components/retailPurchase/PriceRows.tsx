// PriceRows: the rows of the shop price form as label-left rows: the typed shop price (empty means the shop sells at the cost), the red
// loss line while clearance is on and the price is under the cost, and the B2B base price and the supplier cost read-only. Every figure is
// the server's. The same values and rules as shop/priceForm.ts; only the drawing differs.
import type { UseFormReturn } from 'react-hook-form';
import { FormRow, ReadValue, TextField } from '@/components/ui';
import { money } from '@/lib/format';
import { lossWords } from '../../lib/money';
import type { ServiceListing } from '../../types';
import { emptyPriceWords, priceHint, priceProblem, type PriceFormValues } from '../shop/priceForm';

export interface PriceRowsProps {
  form: UseFormReturn<PriceFormValues>;
  listing: ServiceListing;
  /** The service's clearance switch: a price under the cost is allowed and its loss is shown. */
  allowBelowCost: boolean;
}

/** The typed price with its words, the loss line, and the two read-only figures. */
export function PriceRows({ form, listing, allowBelowCost }: PriceRowsProps) {
  const {
    register,
    watch,
    formState: { errors },
  } = form;
  const loss = allowBelowCost ? lossWords(watch('retailPrice'), listing.service.cost) : null;
  return (
    <>
      <TextField
        label="Shop price (USD)"
        layout="row"
        className="mono"
        inputMode="decimal"
        autoComplete="off"
        placeholder={emptyPriceWords(listing.service.cost)}
        hint={priceHint(listing.floorPrice, allowBelowCost)}
        error={errors.retailPrice}
        {...register('retailPrice', { validate: (_value, values) => priceProblem(values) })}
      />
      {loss && (
        <FormRow label={null}>
          <p className="text-xs text-crit-fg">{loss}</p>
        </FormRow>
      )}
      <FormRow label="B2B base price">
        <ReadValue>{money(listing.service.basePrice)}</ReadValue>
      </FormRow>
      <FormRow label="Supplier cost">
        <ReadValue>{money(listing.service.cost)}</ReadValue>
      </FormRow>
    </>
  );
}
