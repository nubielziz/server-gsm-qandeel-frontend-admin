// What a drop of a picture does: the new order shows at once, ONE call saves it (`POST /admin/home-sections/:id/images/order`, the ids of
// every picture of the section), and the list of sections is read again after the last save. The run of drops, the refusal (`stale`) and
// the way back are `useSavedOrder`'s, the same as the banners' and the sections'.
import { useCallback } from 'react';
import type { HomeSection } from '../types';
import { useHomeSectionsRefresh } from './useHomeSectionMutations';
import { useSavedOrder } from './useSavedOrder';
import { useSavePictureOrder } from './useSectionPictureMutations';

/**
 * `section` is the section as the server holds it. `list` is its pictures to draw (the new order from a drop until the list has been read
 * again), `saving` is true for that long, and `drop` takes the id of a dragged picture and the id of the one it was dropped on.
 */
export function usePictureOrder(section: HomeSection) {
  const { mutateAsync } = useSavePictureOrder();
  const refresh = useHomeSectionsRefresh();
  const sectionId = section.id;
  const save = useCallback(
    (ids: readonly number[]) => mutateAsync({ sectionId, ids }),
    [mutateAsync, sectionId],
  );
  return useSavedOrder(section.images, save, refresh);
}
