// The two server searches behind the home section dialog: the services of the hand-picked list and the groups of "One group". Both take the
// text after the typing has paused (`useDebouncedCommit`); each text has its own cache entry, so an older answer never replaces a newer
// one. Both need `catalog:read`, as the services feature's own lists do.
import { searchSectionGroups, searchSectionServices } from '../api';
import { useApiQuery } from '@/lib/query';
import { searchText } from '../lib/homeSections';
import { PICKER_ROWS, PICKER_STALE_MS, sectionGroupsKey, sectionServicesKey } from './keys';

/**
 * Searches the services for `text`, once it holds at least 2 letters; with fewer nothing is asked and `query.data` stays empty.
 * The matches come by name, `PICKER_ROWS` at a time, with the total in the answer.
 */
export function useSectionServiceSearch(text: string) {
  const q = searchText(text);
  return useApiQuery({
    queryKey: sectionServicesKey(q ?? ''),
    queryFn: ({ signal }) =>
      searchSectionServices(
        { start: 0, end: PICKER_ROWS, sort: ['name'], order: ['asc'], q: q ?? undefined },
        { signal },
      ),
    enabled: q !== null,
    staleTime: PICKER_STALE_MS,
    // A failed search shows its error with a Retry button at once instead of waiting for a silent second try.
    retry: false,
  });
}

/**
 * Searches the groups for `text`; an empty text asks for the first groups by name, so a staff member who does not know the name can
 * browse. `enabled: false` (the list is closed) sends nothing.
 */
export function useSectionGroupSearch(text: string, enabled: boolean) {
  const q = text.trim();
  return useApiQuery({
    queryKey: sectionGroupsKey(q),
    queryFn: ({ signal }) =>
      searchSectionGroups(
        { start: 0, end: PICKER_ROWS, sort: ['name'], order: ['asc'], q: q || undefined },
        { signal },
      ),
    enabled,
    staleTime: PICKER_STALE_MS,
    retry: false,
  });
}
