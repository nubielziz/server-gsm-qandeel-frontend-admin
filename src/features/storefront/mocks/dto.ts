// Turns a stored listing into what `GET /admin/service-listings` sends: the service join and the figures a real server works out
// (the floor: the cost, the margin, the 30-day orders). The mock plays the server here and does not re-implement more than the demo did.
import { toMoney } from '@/mocks/seed';
import type { ServiceListing, ServiceListingDetail } from '../types';
import type { MockListing, MockService, Stores } from './types';

/** The least amount a price can be: what the server allows while the clearance switch is on (decision 083, point 3). */
export const CLEARANCE_FLOOR = 0.0001;

/**
 * The lowest storefront price: the service's cost, or 0.0001 for a service with no cost (decision 081); while the service's clearance
 * switch is on (`clearance`), 0.0001 whatever the cost.
 */
export function floorOf(service: { cost: number }, clearance = false): number {
  return !clearance && service.cost > 0 ? service.cost : CLEARANCE_FLOOR;
}

/**
 * The service a listing joins: the demo's own, or a stand-in for one made after the seed (the mock has no figures for it, and a listing is
 * read together with its service). The services mock owns the real record.
 */
export function serviceOf(stores: Stores, serviceId: number): MockService {
  return (
    stores.services.get(serviceId) ?? {
      id: serviceId,
      name: `Service #${serviceId}`,
      code: '',
      status: 'active',
      basePrice: 0,
      cost: 0,
    }
  );
}

/** The server's refusal of a price under the cost. */
export function belowCostMessage(service: { cost: number }): string {
  const floor = floorOf(service);
  return `Below the cost of $${floor < 0.01 ? floor.toFixed(4) : floor.toFixed(2)}. Enter the cost or more.`;
}

/** One listing as the list sends it: without the two Markdown bodies. */
export function toListing(stores: Stores, row: MockListing): ServiceListing {
  const service = serviceOf(stores, row.serviceId);
  const retail = stores.retail.get(row.serviceId) ?? null;
  const sales = stores.sales.get(row.serviceId);
  return {
    id: row.id,
    serviceId: row.serviceId,
    slug: row.slug,
    publicTitle: row.publicTitle,
    summary: row.summary,
    etaText: row.etaText,
    brand: row.brand,
    carrier: row.carrier,
    country: row.country,
    sort: row.sort,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    isListed: row.isListed,
    isFeatured: row.isFeatured,
    listedAt: row.listedAt,
    updatedAt: row.updatedAt,
    imageUrl: row.imageUrl,
    service: {
      id: service.id,
      name: service.name,
      code: service.code,
      basePrice: toMoney(service.basePrice),
      cost: toMoney(service.cost),
    },
    // A shop price is only what staff typed (decision 083): `manual`, or nothing.
    retailPrice: retail === null ? null : toMoney(retail),
    retailPriceSource: retail === null ? null : 'manual',
    floorPrice: toMoney(floorOf(service, stores.clearance.has(row.serviceId))),
    marginPct: retail === null ? null : (((retail - service.cost) / retail) * 100).toFixed(4),
    orders30d: sales?.orders ?? 0,
    revenue30d: toMoney(sales?.revenue ?? 0),
    locked: row.lockedReason !== null,
    lockedReason: row.lockedReason,
  };
}

/** One listing as show, create, change and the picture upload send it: the row plus its two Markdown bodies. */
export function toListingDetail(stores: Stores, row: MockListing): ServiceListingDetail {
  return { ...toListing(stores, row), descriptionMd: row.descriptionMd, requirementsMd: row.requirementsMd };
}
