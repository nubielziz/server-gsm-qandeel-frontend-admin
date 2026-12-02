// The single-services path of the Add flow: when a refused list cannot be sent again. Pure, so the form only shows what it returns.
// The shop preview each batch used to ask for is gone (decision 047): the server puts the active services an import made on the shop by itself.
import { isApiError } from '@/lib/api';
import { BatchStopped } from './batches';

/**
 * Whether the server refused the list itself (400 or 422, for example a service of a type it cannot import): the same list sent
 * again gets the same refusal, so "Continue" cannot help; the person must untick what it names. Other failures (a timeout, a 409 that
 * says "sync first") may pass on the next try.
 */
export function isRefusal(failure: unknown): boolean {
  const reason = failure instanceof BatchStopped ? failure.reason : failure;
  return isApiError(reason) && (reason.status === 400 || reason.status === 422);
}
