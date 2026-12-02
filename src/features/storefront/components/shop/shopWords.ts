// The words of the shop section: why a service is not on the shop. The server decides the reason (a service's `shopBlocked` before the
// shop page exists, and the `reason` of its `publishFailure` after an automatic publish that did not put it there, decision 083); the
// console only says it. A reason this console does not know is shown as the server sent it.

/** The server's reasons as the end of a sentence ("... because the service is switched off"): the blocking reasons and the flags that need a person. */
const REASON_WORDS: Readonly<Record<string, string>> = {
  already_listed: 'it already has a listing',
  service_gone: 'the service was deleted',
  service_disabled: 'the service is switched off',
  category_inactive: 'its category is switched off',
  b2b_only: 'its category is closed to the public',
  not_orderable: 'it cannot be ordered online',
  supplier_unavailable: 'no supplier can fill it now',
  out_of_stock: 'it has no codes in stock and no supplier',
  title_missing: 'it has no title',
  title_too_long: 'the title is over 200 characters',
  price_missing: 'it has no price',
  no_cost: 'its cost is zero and no shop price is typed',
  below_floor: 'the typed price is under the cost',
  slug_taken: 'the address is taken',
  title_long: 'the title is over 100 characters',
  duplicate_name: 'another service has the same supplier name',
  title_taken: 'another listing has this title',
  quantity_text: 'the quantity is inside the name',
  multi_country: 'it names several countries',
  failed: 'an unexpected error stopped it',
  over_limit:
    'one automatic publish takes at most 5,000 services; switch it off and on again to try once more',
};

/**
 * The reason a service cannot go on the shop now, as the end of a sentence ("the service is switched off"). A reason this console
 * does not know is shown as the server sent it.
 */
export function shopBlockedText(reason: string): string {
  return REASON_WORDS[reason] ?? reason;
}

/** The sentence for a refused automatic publish: "It was not put on the shop because its category is switched off." */
export function publishFailureSentence(reason: string): string {
  return `It was not put on the shop because ${shopBlockedText(reason)}.`;
}
