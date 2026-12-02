// Tests for the single-services path's pure part: telling a refusal of the list from a failure that may pass.
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api';
import { BatchStopped } from './batches';
import { isRefusal } from './singlesFlow';

describe('a stopped import', () => {
  const stopped = (reason: unknown) => new BatchStopped(500, 1_200, reason);
  const refusal = new ApiError({
    status: 422,
    title: 'Cannot import',
    detail: 'Bulk 0555 cannot be imported.',
  });

  it('tells a refusal of the list (400 or 422) from a failure that may pass', () => {
    expect(isRefusal(stopped(refusal))).toBe(true);
    expect(isRefusal(stopped(new ApiError({ status: 400 })))).toBe(true);
    expect(isRefusal(refusal)).toBe(true);
    expect(isRefusal(stopped(new ApiError({ status: 409, code: 'SYNC_NEEDED' })))).toBe(false);
    expect(isRefusal(stopped(new ApiError({ status: 503 })))).toBe(false);
    expect(isRefusal(stopped(new Error('offline')))).toBe(false);
  });
});
