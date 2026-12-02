// RetailPurchasePart: the "Retail Purchase" part of the edit view (whether the service is on the shop and why not, its typed shop price and the
// shop page). The part itself belongs to the storefront feature; this is the thin adapter that reads the shop facts from the service record.
// There is no shop switch here: the service goes on the shop by itself when it is switched on (decision 047), so the Overview's Status is
// the one switch.
import { RetailPurchasePart as ShopPart } from '@/features/storefront';
import type { ServicePartProps } from '../../types';

/**
 * The shop keys of the record are left out for a role without storefront:read, which the part reads as "not allowed" (one line, nothing
 * read); its registry row already asks for that permission. The cost and the clearance switch go along so the part can say what an empty
 * shop price sells at and show the loss of a price under the cost.
 */
export function RetailPurchasePart({ service, onDirtyChange }: ServicePartProps) {
  return (
    <ShopPart
      serviceId={service.id}
      serviceName={service.name}
      listingId={service.listingId}
      isListed={service.isListed}
      shopBlocked={service.shopBlocked}
      retailPrice={service.retailPrice}
      retailPriceSource={service.retailPriceSource}
      cost={service.cost}
      allowBelowCost={service.allowBelowCost}
      publishFailure={service.publishFailure}
      onDirtyChange={onDirtyChange}
    />
  );
}
