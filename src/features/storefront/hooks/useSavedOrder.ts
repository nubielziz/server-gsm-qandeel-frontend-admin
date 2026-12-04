// What a drop does on a list that staff put in order (home banners, home sections): the new order shows at once, ONE call saves it (the ids
// of every item), and the list is read again after the last save. Saves go out in order; a refused save puts the stored order back, drops
// made after it are not sent, and the mutation's toast says the server's words. Same shape as the Group view's order (decision 042).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dropIndexes, holdOver, moveWithin } from '../lib/homeBanners';

/**
 * `stored` is the items as the server holds them. `save` takes the ids in the wanted order (a mutation's `mutateAsync` that toasts its
 * own refusal) and `refresh` reads the list again. The answer is `list`, what to draw (the new order from a drop until the list has been
 * read again), `saving`, true for that long, and `drop`, which takes the id of a dragged item and the id of the one it was dropped on.
 */
export function useSavedOrder<T extends { id: number }>(
  stored: readonly T[],
  save: (ids: readonly number[]) => Promise<unknown>,
  refresh: () => Promise<unknown>,
) {
  const [held, setHeld] = useState<readonly T[] | null>(null);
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
          await save(next.map((item) => item.id));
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
    [save, refresh],
  );

  return { list, saving: held !== null, drop };
}
