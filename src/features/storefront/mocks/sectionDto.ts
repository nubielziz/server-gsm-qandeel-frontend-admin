// Turns a stored home section into what `GET /admin/home-sections` sends: the picks joined with name, type, group and whether the shop can
// sell them now, and the group's name. Services and groups are read from the services mock and the shop pages from the storefront mock at
// request time, so a service or group deleted since shows as the server shows it (the pick is gone, the group is none).
import { servicesStore } from '@/features/services/mocks/store';
import type { HomeSection, HomeSectionService } from '../types';
import type { SectionWorld } from './sectionRules';
import { storefrontStore } from './store';
import type { MockSection } from './types';

/** What the join knows: the picked services and groups by id, the number of sections, and the existence checks the rules need. */
export type SectionLookup = SectionWorld & {
  service: (id: number) => HomeSectionService | undefined;
  categoryName: (id: number) => string | undefined;
};

/**
 * Reads the services, the groups and the shop pages once for a request. A service is `onSale` when it is switched on and its shop page is
 * on and not locked (the mock's stand-in for "listed, active, priced, its type on show").
 */
export async function sectionLookup(): Promise<SectionLookup> {
  const [catalog, shop] = await Promise.all([servicesStore(), storefrontStore()]);
  const pages = new Map(shop.listings.list().map((page) => [page.serviceId, page]));
  return {
    sectionCount: shop.sections.size,
    hasService: (id) => catalog.services.find(id) !== undefined,
    hasCategory: (id) => catalog.categories.find(id) !== undefined,
    categoryName: (id) => catalog.categories.find(id)?.name,
    service: (id) => {
      const service = catalog.services.find(id);
      if (!service) return undefined;
      const page = pages.get(id);
      return {
        id,
        name: service.name,
        type: service.type,
        categoryName: catalog.categories.find(service.categoryId)?.name ?? '',
        onSale:
          service.status === 'active' && page !== undefined && page.isListed && page.lockedReason === null,
      };
    },
  };
}

/** One section as the API sends it. */
export function toSection(row: MockSection, lookup: SectionLookup): HomeSection {
  const groupName =
    row.source === 'category' && row.categoryId !== null ? lookup.categoryName(row.categoryId) : undefined;
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    source: row.source,
    categoryId: groupName === undefined ? null : row.categoryId,
    categoryName: groupName ?? null,
    serviceLimit: row.serviceLimit,
    isActive: row.isActive,
    sort: row.sort,
    // The picks of a section whose source is not `manual` stay stored, but the row shows none.
    services: row.source === 'manual' ? row.serviceIds.flatMap((id) => lookup.service(id) ?? []) : [],
    images: row.images.map((image) => ({ ...image })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
