// PriceReadOnly: the shop price of a service that has no shop page: the price staff typed, or the words that nothing is typed and the shop
// sells at the cost. Every figure is the server's. There is no form: the price is kept when the shop page is made.
import { FormRow, ReadValue } from '@/components/ui';
import type { Money } from '@/lib/api';
import { money } from '@/lib/format';
import { emptyPriceWords } from '../shop/priceForm';

export interface PriceReadOnlyProps {
  /** The typed shop price of the service record, `null` or left out when nothing is typed. */
  retailPrice?: Money | null;
  /** The cost the server uses for the service, for the words of an empty price. */
  cost?: Money;
}

/** The price with a small italic line saying staff typed it, or the words for an empty price. */
export function PriceReadOnly({ retailPrice, cost }: PriceReadOnlyProps) {
  if (retailPrice == null) {
    return (
      <FormRow label="Shop price">
        <ReadValue muted>{cost === undefined ? 'Empty: sold at the cost' : emptyPriceWords(cost)}</ReadValue>
      </FormRow>
    );
  }
  return (
    <FormRow label="Shop price" hint="It is kept when the service goes on the shop.">
      <ReadValue className="font-medium">{money(retailPrice)}</ReadValue>
      <span className="cell-sub">Typed by staff</span>
    </FormRow>
  );
}
