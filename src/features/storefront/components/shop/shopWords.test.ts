// Tests for the words of the shop section: why a service cannot go on the shop, and the sentence for an automatic publish that did not put it
// there.
import { describe, expect, it } from 'vitest';
import { publishFailureSentence, shopBlockedText } from './shopWords';

describe('shopBlockedText', () => {
  it.each([
    ['service_disabled', 'the service is switched off'],
    ['category_inactive', 'its category is switched off'],
    ['b2b_only', 'its category is closed to the public'],
    ['not_orderable', 'it cannot be ordered online'],
    ['no_cost', 'its cost is zero and no shop price is typed'],
    ['price_missing', 'it has no price'],
  ])('says %s in words', (reason, words) => {
    expect(shopBlockedText(reason)).toBe(words);
  });

  it('shows a reason this console does not know as the server sent it', () => {
    expect(shopBlockedText('something_new')).toBe('something_new');
  });
});

describe('publishFailureSentence', () => {
  it('says why the service was not put on the shop', () => {
    expect(publishFailureSentence('b2b_only')).toBe(
      'It was not put on the shop because its category is closed to the public.',
    );
  });

  it('keeps a reason it does not know as the server sent it', () => {
    expect(publishFailureSentence('something_new')).toBe('It was not put on the shop because something_new.');
  });
});
