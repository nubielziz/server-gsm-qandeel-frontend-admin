// The two reads behind the section dialog's pickers: a search over the services and one over the groups. The services feature owns both
// routes and tags them; a feature never imports another, so this one asks the same routes and types only the fields it shows.
// No route tag on purpose: a second tag on a route would count it twice in the route check and the backend's contract extract.
import { apiList, type ApiInit, type ListQuery, type ListResult } from '@/lib/api';
import type { SectionGroup, SectionServiceHit } from '../types';

/**
 * Searches the services by text (`q` matches the name, the code and the group) and pages the answer with `start` and `end`; the total is
 * in `x-total-count`. It reads `GET /admin/services` and needs `catalog:read`. Pass `sort: ['name']` for a stable order.
 */
export function searchSectionServices(
  query: ListQuery = {},
  init?: ApiInit,
): Promise<ListResult<SectionServiceHit>> {
  return apiList<SectionServiceHit>('/admin/services', query, undefined, init);
}

/**
 * Searches the groups by name (`q`) and pages the answer; the total is in `x-total-count`. It reads `GET /admin/service-categories` and
 * needs `catalog:read`. There can be hundreds of groups, so the field asks for the matches only and never loads them all.
 */
export function searchSectionGroups(
  query: ListQuery = {},
  init?: ApiInit,
): Promise<ListResult<SectionGroup>> {
  return apiList<SectionGroup>('/admin/service-categories', query, undefined, init);
}
