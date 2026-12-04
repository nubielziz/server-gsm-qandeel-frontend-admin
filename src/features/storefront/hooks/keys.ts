// Query keys of the storefront reads that are not Refine resources (decision 005: they start with `['api', <feature>]`), and
// what a change makes stale. React Query matches the keys as prefixes.
import type { QueryKey } from '@tanstack/react-query';
import type { InvalidateTarget } from '@/lib/query';

/** The counts above the tables and on the first tab (a list call with `_start=0&_end=1`, read from the total). */
export const STOREFRONT_COUNTS_KEY = ['api', 'storefront', 'counts'] as const;

/** The reads a change makes stale besides Refine's own: the counts. */
export const STOREFRONT_STALE_KEYS: QueryKey[] = [STOREFRONT_COUNTS_KEY];

/** The Refine targets of a changed resource: every list of it. */
export function staleResource(resource: string): InvalidateTarget[] {
  return [{ resource }];
}

/** The Refine resource of the Home banners tab's list (`home-banners`). */
export const HOME_BANNERS_RESOURCE = 'home-banners';

/** The Refine resource of the Home sections tab's list (`home-sections`). */
export const HOME_SECTIONS_RESOURCE = 'home-sections';

/** How many rows a picker asks for at a time, and how long its answers stay fresh (in ms). The pause before it asks is the kit's `SEARCH_PAUSE_MS`. */
export const PICKER_ROWS = 20;
export const PICKER_STALE_MS = 30_000;

/** A service search of the home section picker, one cache entry per text (`['api', 'storefront', 'section-services', text]`). */
export const sectionServicesKey = (q: string) => ['api', 'storefront', 'section-services', q] as const;

/** A group search of the home section dialog, one cache entry per text. */
export const sectionGroupsKey = (q: string) => ['api', 'storefront', 'section-groups', q] as const;

/** One listing with its Markdown bodies, read when the editor opens (`['api', 'storefront', 'listing', id]`). */
export const listingDetailKey = (id: number) => ['api', 'storefront', 'listing', id] as const;

/** The index status, which a running rebuild refreshes every few seconds. */
export const SEARCH_INDEX_KEY = ['api', 'storefront', 'search-index'] as const;

/** The reads a rebuild request makes stale: the index status, which then shows the running state. */
export const SEARCH_INDEX_STALE_KEYS: QueryKey[] = [SEARCH_INDEX_KEY];

/** How often the index status is read while a rebuild runs. */
export const REBUILD_POLL_MS = 5_000;
