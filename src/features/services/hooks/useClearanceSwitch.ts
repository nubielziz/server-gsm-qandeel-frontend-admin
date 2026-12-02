// The clearance switch of the edit view's Set Pricing part ("Allow selling below the cost"): its value, whether it changed, and its own save.
// It saves apart from the prices, first: once it is on, a price under the cost is accepted, and once it is off the server raises every price
// under the cost to the cost, so the prices that follow in the same Save are judged by the new rule.
import { useState } from 'react';
import { errorText, type FormDialogResult } from '@/components/ui';
import type { Service } from '../types';
import { useSetClearance } from './useServiceMutations';

/**
 * `saved` is the service as the server last sent it and `adopt` takes in the answer of a save. `on` is what the switch shows now;
 * `dirty` says it differs from the saved service; `save` sends it and answers like a form does: `true` when saved, the server's words
 * when it refused (the part shows them in its error slot).
 * Side effects: `PATCH /admin/services/:id` with `allowBelowCost`, a toast, and the refresh of the services reads.
 */
export function useClearanceSwitch(saved: Service, adopt: (updated: Service) => void) {
  const [on, setOn] = useState(saved.allowBelowCost);
  const set = useSetClearance();
  const dirty = on !== saved.allowBelowCost;

  async function save(): Promise<FormDialogResult> {
    try {
      adopt(await set.mutateAsync({ service: saved, on }));
      return true;
    } catch (error) {
      return errorText(error);
    }
  }

  return { on, setOn, dirty, save };
}
