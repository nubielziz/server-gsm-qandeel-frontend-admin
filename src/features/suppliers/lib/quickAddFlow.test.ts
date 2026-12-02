// Tests for the words of a refused Quick add start in the whole-groups path of the Add services flow. A pure function; the form has its own test.
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api';
import { refusalText } from './quickAddFlow';

describe('what a refused start says', () => {
  it('is the first field message of the server, else the text of the error', () => {
    const field = new ApiError({ status: 422, fieldErrors: { scope: ['Nothing to add.'] } });
    expect(refusalText(field)).toBe('Nothing to add.');
    expect(refusalText(new ApiError({ status: 409, detail: 'A quick add is already running.' }))).toBe(
      'A quick add is already running.',
    );
    expect(refusalText(new Error('Boom'))).toBe('Boom');
  });

  it("is the server's words for a refusal on any field, the old publish key included", () => {
    const publish = new ApiError({
      status: 422,
      fieldErrors: { publish: ['Set a retail pricing rule first.'] },
    });
    expect(refusalText(publish)).toBe('Set a retail pricing rule first.');
  });
});
