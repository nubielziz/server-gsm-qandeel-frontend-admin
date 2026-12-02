// The words of a refused Quick add start, for the whole-groups path of the Add services flow. Pure, so the hook only shows what it returns.
// The server decides what is added and at what price; nothing here works out a figure.
import { errorText } from '@/components/ui';
import { isApiError } from '@/lib/api';

/** What a refused start says: the first field message the server gave (the `scope` one for nothing to add), else its text. */
export function refusalText(failure: unknown): string {
  if (isApiError(failure)) {
    const message = Object.values(failure.fieldErrors).flat()[0];
    if (message) return message;
  }
  return errorText(failure);
}
