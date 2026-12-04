// useHomeSections: the sections of the Home sections tab, the whole list in the order the shop shows them. There are at most 12, so one
// request holds all of them and no paging is needed.
import type { HomeSection } from '../types';
import { HOME_SECTIONS_RESOURCE } from './keys';
import { useStorefrontList } from './useStorefrontList';
import { WHOLE_LIST_CAP } from '../lib/views';

/** The sections (empty while loading or when the read fails) with the server's count and the query for the loading and error states. */
export function useHomeSections(enabled: boolean) {
  const list = useStorefrontList<HomeSection>(HOME_SECTIONS_RESOURCE, {
    filters: [],
    page: 1,
    pageSize: WHOLE_LIST_CAP,
    sort: { field: 'sort', order: 'asc' },
    enabled,
  });
  return { sections: list.rows, total: list.total ?? list.rows.length, query: list.query };
}
