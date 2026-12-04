// What a drop of a section does: the new order shows at once, ONE call saves it (`POST /admin/home-sections/order`, the ids of all
// sections), and the list is read again in the background after the last save. The run of drops, the refusal and the way back are
// `useSavedOrder`'s, the same as the banners'.
import type { HomeSection } from '../types';
import { useHomeSectionsRefresh, useSaveSectionOrder } from './useHomeSectionMutations';
import { useSavedOrder } from './useSavedOrder';

/**
 * `stored` is the sections as the server holds them. `list` is what to draw (the new order from a drop until the list has been read
 * again), `saving` is true for that long, and `drop` takes the id of a dragged section and the id of the one it was dropped on.
 */
export function useSectionOrder(stored: readonly HomeSection[]) {
  const { mutateAsync } = useSaveSectionOrder();
  const refresh = useHomeSectionsRefresh();
  return useSavedOrder(stored, mutateAsync, refresh);
}
