// Money text for the price form. It only reshapes text: an amount from the API goes into an input, and what was typed goes
// back as the API's money text. The one sum is the clearance warning's loss (`lossWords`), a hint; the server owns every price.
import type { Money } from '@/lib/api';
import { money } from '@/lib/format';

const MONEY_TEXT = /^\d+(\.\d{1,4})?$/;

/** An API amount for an input: at least two decimals and no trailing zeros beyond them (`"3.9900"` shows `3.99`). */
export function moneyInput(value: Money): string {
  const [whole, fraction = ''] = value.trim().split('.');
  return `${whole}.${fraction.replace(/0+$/, '').padEnd(2, '0')}`;
}

/** True for a plain amount of up to four decimals: `12`, `12.5`, `0.0125`. A hint for the form; the server decides. */
export function isMoneyText(text: string): boolean {
  return MONEY_TEXT.test(text.trim());
}

/** A typed amount as the API's four-decimal text: `"12.5"` becomes `"12.5000"`. Pads text; it does no arithmetic. */
export function toMoneyText(text: string): Money {
  const [whole, fraction = ''] = text.trim().split('.');
  return `${whole}.${fraction.padEnd(4, '0')}`;
}

/** Whether two amounts are the same number written two ways (`"3.99"` and `"3.9900"`). */
export function sameMoney(a: string, b: string): boolean {
  return toMoneyText(a) === toMoneyText(b);
}

/** An amount of up to four decimals as a whole number of ten-thousandths, or `null` when the text is not one. */
function tenThousandths(text: string): number | null {
  const value = text.trim();
  if (!MONEY_TEXT.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const units = Number(whole) * 10_000 + Number(fraction.padEnd(4, '0'));
  return Number.isSafeInteger(units) ? units : null;
}

/**
 * The red line under a price box while "Allow selling below the cost (clearance)" is on: `"Loss of $1.50 per order"` when the typed
 * `price` is under the `cost`, else `null` (nothing typed, not an amount, or not under the cost). It is a hint about what was typed,
 * worked out in whole ten-thousandths so no float is involved; the server still decides every price (decision 083, point 3).
 */
export function lossWords(price: string, cost: string): string | null {
  const typed = tenThousandths(price);
  const used = tenThousandths(cost);
  if (typed === null || used === null || typed >= used) return null;
  const loss = used - typed;
  const text = `${Math.floor(loss / 10_000)}.${String(loss % 10_000).padStart(4, '0')}`;
  return `Loss of ${money(text, loss < 100 ? 4 : 2)} per order`;
}
