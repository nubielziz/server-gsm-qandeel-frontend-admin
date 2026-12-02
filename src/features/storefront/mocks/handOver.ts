// What other mocks tell the storefront mock, because the mock cannot read their tables (the same hand-over the real server does inside one
// database). `autoPublish` is the automatic publish of decision 083: a Quick add run, an import or a service switched on puts the active
// services on the shop. `setClearance` is the service's "Allow selling below the cost" switch, which the shop price depends on. The
// suppliers and services mocks call these; this feature's own code never does.
import { floorOf, serviceOf } from './dto';
import { slugOf } from './http';
import { storefrontStore } from './store';
import type { MockListing } from './types';

/**
 * Puts the given active services on the shop, as the server's automatic runs do. A service with a shop page that is off and not locked
 * gets it switched on (a page locked only because the service was switched off is unlocked first); one with none gets a page made (switched
 * on, with its first-listed time); any other locked page stays as it is. The
 * services the mock knows (the demo's) that have no cost and no typed shop price are not sellable: nothing is made and the service gets
 * a `publishFailure` saying `no_cost`. A publish writes no shop price, and it clears an earlier failure of a service it listed. The
 * caller passes services that are active.
 */
export async function autoPublish(serviceIds: readonly number[]): Promise<void> {
  const stores = await storefrontStore();
  const at = new Date().toISOString();
  for (const id of new Set(serviceIds)) {
    const page = stores.listings.list().find((row) => row.serviceId === id);
    const known = stores.services.get(id);
    // A page locked only because its service was switched off (the demo's "Service disabled") is open again now the service is on.
    const lockedBy = known?.status === 'disabled' ? page?.lockedReason : null;
    if (known) known.status = 'active';
    if (page) {
      const open = page.lockedReason === null || lockedBy === page.lockedReason;
      if (open && !page.isListed) {
        stores.listings.patch(page.id, {
          isListed: true,
          listedAt: page.listedAt ?? at,
          updatedAt: at,
          lockedReason: null,
        });
      }
      stores.failures.delete(id);
      continue;
    }
    if (known && known.cost <= 0 && !stores.retail.has(id)) {
      stores.failures.set(id, { runId: stores.failures.size + 1, reason: 'no_cost', detail: null, at });
      continue;
    }
    const title = serviceOf(stores, id).name;
    const rows = stores.listings.list();
    const wanted = slugOf(title);
    const slug = rows.some((row) => row.slug === wanted) ? `${wanted}-${id}` : wanted;
    stores.listings.insert({
      serviceId: id,
      slug,
      publicTitle: title,
      summary: '',
      descriptionMd: '',
      requirementsMd: '',
      etaText: '',
      seoTitle: '',
      seoDescription: '',
      brand: '',
      carrier: '',
      country: '',
      sort: rows.reduce((top, row) => Math.max(top, row.sort), 0) + 1,
      isListed: true,
      isFeatured: false,
      listedAt: at,
      updatedAt: at,
      imageUrl: null,
      lockedReason: null,
    } satisfies Omit<MockListing, 'id'>);
    stores.failures.delete(id);
  }
}

/**
 * Tells the shop that a service's clearance switch is on or off. Switching it off raises a typed shop price that is under the cost to the
 * cost, as the server does in the same step (decision 083, point 3).
 */
export async function setClearance(serviceId: number, on: boolean): Promise<void> {
  const stores = await storefrontStore();
  if (on) {
    stores.clearance.add(serviceId);
    return;
  }
  stores.clearance.delete(serviceId);
  const price = stores.retail.get(serviceId);
  const floor = floorOf(serviceOf(stores, serviceId));
  if (price !== undefined && price < floor) stores.retail.set(serviceId, floor);
}
