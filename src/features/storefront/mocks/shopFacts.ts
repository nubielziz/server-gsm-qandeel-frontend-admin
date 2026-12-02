// A read-only view of what the storefront mock knows about one service, for the Catalog join of the services mock (`GET /admin/services`):
// its shop page, the shop price staff typed and the automatic publish that did not put it on the shop. It changes no store and never reads
// the services or suppliers mocks.
import type { Id, Money } from '@/lib/api';
import { toMoney } from '@/mocks/seed';
import type { RetailPriceSource } from '../types';
import { storefrontStore } from './store';
import type { MockPublishFailure } from './types';

export type { MockPublishFailure };

/** What the storefront mock says about one service. */
export type ShopFacts = {
  /** The shop page's id, or `null` when the service has none. */
  listingId: Id | null;
  /** The shop page exists and is switched on. */
  isListed: boolean;
  /** The shop page says the service can never go on the public site: the mock's stand-in for "the category is not open to shop buyers". */
  locked: boolean;
  /** The shop price staff typed, `null` when nothing is typed (the shop then sells at the cost). */
  retailPrice: Money | null;
  retailPriceSource: RetailPriceSource | null;
  /** The latest automatic publish that did not put the service on the shop; `null` once it has a shop page. */
  publishFailure: MockPublishFailure | null;
};

/**
 * The storefront facts of any service by id, read from the stores as they are when this is called (so a switch, a price or an automatic
 * publish made a moment ago shows). Call it once per request and use the function for every row.
 */
export async function shopFactsReader(): Promise<(serviceId: number) => ShopFacts> {
  const stores = await storefrontStore();
  const listings = new Map(stores.listings.list().map((row) => [row.serviceId, row]));
  return (serviceId) => {
    const listing = listings.get(serviceId);
    const retail = stores.retail.get(serviceId) ?? null;
    return {
      listingId: listing?.id ?? null,
      isListed: listing?.isListed ?? false,
      locked: listing !== undefined && listing.lockedReason !== null,
      retailPrice: retail === null ? null : toMoney(retail),
      retailPriceSource: retail === null ? null : 'manual',
      // A failure clears by itself once the service has a shop page (the server reads it the same way).
      publishFailure: listing === undefined ? (stores.failures.get(serviceId) ?? null) : null,
    };
  };
}
