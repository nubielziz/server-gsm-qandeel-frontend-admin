// What a drop of a banner does: the new order shows at once, ONE call saves it (`POST /admin/home-banners/order`, the ids of all banners),
// and the list is read again in the background after the last save. Saves go out one after the other, in the order of the drops. When
// the server refuses a save (or the call fails) the list goes back to the stored order, the drops made after it are dropped unsent
// (they were worked out on an order that was never saved), the list is read again at once, and the mutation's toast says the server's
// words. The same shape as the Group view's order (decision 042), with no position numbers to work out.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dropIndexes, holdOver, moveWithin } from '../lib/homeBanners';
import type { HomeBanner } from '../types';
import { useHomeBannersRefresh, useSaveBannerOrder } from './useHomeBannerMutations';

/**
 * `stored` is the banners as the server holds them. `list` is what to draw (the new order from a drop until the list has been read
 * again), `saving` is true for that long, and `drop` takes the id of a dragged banner and the id of the one it was dropped on.
 */
export function useBannerOrder(stored: readonly HomeBanner[]) {
  const { mutateAsync } = useSaveBannerOrder();
  const refresh = useHomeBannersRefresh();
  const [held, setHeld] = useState<readonly HomeBanner[] | null>(null);
  const list = useMemo(() => holdOver(stored, held), [stored, held]);
  // The list the next drop is worked out on (written at once by a drop, so a drop made before the next render builds on the one before)
  // and the stored one to go back to; the saves of a run of drops wait in `queue`; `failed` counts the refused saves.
  const state = useRef({ latest: list, stored, queue: Promise.resolve(), waiting: 0, failed: 0 });
  useEffect(() => {
    state.current.latest = list;
    state.current.stored = stored;
  }, [list, stored]);

  const drop = useCallback(
    (activeId: number, overId: number) => {
      const run = state.current;
      const at = dropIndexes(run.latest, activeId, overId);
      if (!at) return;
      const next = moveWithin(run.latest, at.from, at.to);
      run.latest = next;
      setHeld(next);
      run.waiting += 1;
      const failedBefore = run.failed;
      run.queue = run.queue.then(async () => {
        // A save before this one failed: this drop was worked out on an order the server never took, so it is not sent.
        if (run.failed !== failedBefore) {
          run.waiting -= 1;
          return;
        }
        try {
          await mutateAsync(next.map((banner) => banner.id));
        } catch {
          // The mutation showed the server's words. Back to the stored order, read again at once.
          run.failed += 1;
          run.waiting -= 1;
          run.latest = run.stored;
          setHeld(null);
          await refresh().catch(() => undefined);
          return;
        }
        run.waiting -= 1;
        if (run.waiting > 0) return;
        await refresh().catch(() => undefined);
        // A drop made while the list was read again holds its own order and lets it go when it is saved.
        if (run.waiting === 0) setHeld(null);
      });
    },
    [mutateAsync, refresh],
  );

  return { list, saving: held !== null, drop };
}
