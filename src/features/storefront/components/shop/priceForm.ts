// The shop price form of the service editor's Retail Purchase part: its value, where it starts from, and what a save sends. Pure
// reshaping; every rule (the cost limit, the clearance switch, the lock) is the server's. A shop price is only what staff typed: with
// nothing typed the shop sells at the cost (decision 083).
import { money } from '@/lib/format';
import type { Money } from '@/lib/api';
import { isMoneyText, moneyInput, sameMoney, toMoneyText } from '../../lib/money';
import type { ServiceListing } from '../../types';

/** What the price form holds: the typed price (text, as an input gives it); empty when nothing is typed. */
export type PriceFormValues = { retailPrice: string };

/** The form's field names, so a server message about `retailPrice` finds its box. */
export const PRICE_FORM_OPTIONS = { fields: ['retailPrice'] } as const;

/** The price fact of a listing the form starts from. */
export type PriceFacts = { retailPrice: Money | null };

/** The values the form starts from, taken from the listing the server sent. */
export function priceDefaults(facts: PriceFacts): PriceFormValues {
  return { retailPrice: facts.retailPrice ? moneyInput(facts.retailPrice) : '' };
}

/**
 * Hint for the typed price: empty (the typed price is removed and the shop sells at the cost) or a price above zero in money text. The
 * server refuses a price under the cost unless clearance is on.
 */
export function priceProblem(values: PriceFormValues): true | string {
  const text = values.retailPrice.trim();
  return text === '' || (isMoneyText(text) && Number(text) > 0) || 'Enter a price greater than zero.';
}

/** What an empty shop price box says: nothing is typed, so the shop sells at the cost the server uses. */
export function emptyPriceWords(cost: Money): string {
  // Decision 083: with no typed price the shop sells at the cost; a service that costs nothing has no shop price until one is typed.
  if (/^0+(\.0+)?$/.test(cost)) return 'Empty: no cost, so not sold';
  return `Empty: sold at the cost (${money(cost)})`;
}

/** The hint under the typed price: the cost limit, or, while clearance is on, that a price under the cost is allowed. */
export function priceHint(floorPrice: Money, allowBelowCost: boolean): string {
  return allowBelowCost
    ? 'Before VAT. Selling below the cost is allowed for this service (clearance). Customers see this price in their own currency with VAT added.'
    : `Before VAT. A typed price stays until you change it. Any amount from the cost, ${money(floorPrice)}, up; a price under the cost is refused. Customers see this price in their own currency with VAT added.`;
}

/** The request a save may make, as the mutation hook gives it. */
export type PriceAction = (args: { listing: ServiceListing; retailPrice: Money | null }) => Promise<unknown>;

/**
 * Sends the typed price, or `null` for an emptied box (the typed price is removed and the shop sells at the cost, decision 083). A price
 * that is the one already typed, or an empty box when nothing was typed, sends nothing. Answers whether a request was sent.
 */
export async function savePriceForm(
  values: PriceFormValues,
  listing: ServiceListing,
  setPrice: PriceAction,
): Promise<boolean> {
  const text = values.retailPrice.trim();
  if (text === '') {
    if (listing.retailPrice === null) return false;
    await setPrice({ listing, retailPrice: null });
    return true;
  }
  if (listing.retailPrice && sameMoney(text, listing.retailPrice)) return false;
  await setPrice({ listing, retailPrice: toMoneyText(text) });
  return true;
}
