// ShopPriceSection: the "Shop price" section of the Retail Purchase part: the price form when the service has a shop page, the price
// read-only when it has none.
import { SectionHeading, type ReportSection } from '@/components/ui';
import type { StorefrontGrants } from '../../hooks/useStorefrontGrants';
import type { ServiceListingDetail } from '../../types';
import { PriceForm } from './PriceForm';
import { PriceReadOnly } from './PriceReadOnly';
import type { RetailPurchasePartProps } from './types';

export interface ShopPriceSectionProps {
  listingId: RetailPurchasePartProps['listingId'];
  /** The listing once it is read. */
  listing?: ServiceListingDetail;
  grants: StorefrontGrants;
  retailPrice?: RetailPurchasePartProps['retailPrice'];
  cost?: RetailPurchasePartProps['cost'];
  allowBelowCost?: boolean;
  report: ReportSection;
}

/**
 * Without a shop page the record's own price is shown read-only (it is not hidden from any reader of the catalog); with one, the form.
 */
export function ShopPriceSection({
  listingId,
  listing,
  grants,
  retailPrice,
  cost,
  allowBelowCost,
  report,
}: ShopPriceSectionProps) {
  let price;
  if (listingId === null) {
    price = <PriceReadOnly retailPrice={retailPrice} cost={cost} />;
  } else if (listing && grants.ready) {
    price = (
      <PriceForm
        key={listing.id}
        listing={listing}
        grants={grants}
        report={report}
        allowBelowCost={allowBelowCost}
      />
    );
  } else {
    price = <p className="hint">Loading the shop price…</p>;
  }
  return (
    <>
      <SectionHeading>Shop price</SectionHeading>
      {price}
    </>
  );
}
