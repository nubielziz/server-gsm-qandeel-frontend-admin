// What a drop of a banner does: the new order shows at once, ONE call saves it (`POST /admin/home-banners/order`, the ids of all banners),
// and the list is read again in the background after the last save. The run of drops, the refusal and the way back are `useSavedOrder`'s;
// this hook only names the banners' save and refresh.
import type { HomeBanner } from '../types';
import { useHomeBannersRefresh, useSaveBannerOrder } from './useHomeBannerMutations';
import { useSavedOrder } from './useSavedOrder';

/**
 * `stored` is the banners as the server holds them. `list` is what to draw (the new order from a drop until the list has been read
 * again), `saving` is true for that long, and `drop` takes the id of a dragged banner and the id of the one it was dropped on.
 */
export function useBannerOrder(stored: readonly HomeBanner[]) {
  const { mutateAsync } = useSaveBannerOrder();
  const refresh = useHomeBannersRefresh();
  return useSavedOrder(stored, mutateAsync, refresh);
}
