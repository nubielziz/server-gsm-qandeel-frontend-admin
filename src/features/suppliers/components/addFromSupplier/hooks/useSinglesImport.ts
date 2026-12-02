// The import of the single-services path: the picked list goes 500 at a time with the status and group the person chose. Every batch's
// answer is kept, also when a later batch fails, and the run goes on where it stopped when the same list is sent again. The server puts the
// active services the import made on the shop by itself (decision 047), so there is nothing to ask for here. One toast ends a run; a
// failed call shows as the form's error line, so nothing here toasts an error.
import type { Id } from '@/lib/api';
import { importServices } from '../../../api';
import { useBatchedMutation } from '../../../hooks/useBatchedMutation';
import { NO_ERROR_TOAST, useImportRefresh } from '../../../hooks/useImportServices';
import { importToast, mergeResults } from '../../../lib/importPlan';
import type { ImportResult } from '../../../types';
import { importBody, type ImportChoice } from '../lib/addRules';

/**
 * Imports the services, 500 at a time. `choice` is read when a batch goes out; the form keeps it fixed while a run waits to be continued.
 * `answers` holds the result of every batch the server answered for the current list, so a failed batch loses nothing of the ones before
 * it; `reset()` forgets them (another supplier was chosen). One toast counts what the server did over all calls; the services lists and
 * this supplier's lists are made stale after the last call, or after a call that failed once some had gone through.
 */
export function useSinglesImport(supplierId: Id, choice: ImportChoice) {
  const refresh = useImportRefresh(supplierId);
  return useBatchedMutation<Id, ImportResult, ImportResult>({
    send: (batch) => importServices(supplierId, importBody(batch, choice)),
    merge: mergeResults,
    ...refresh,
    successNotification: importToast,
    errorNotification: NO_ERROR_TOAST,
  });
}
