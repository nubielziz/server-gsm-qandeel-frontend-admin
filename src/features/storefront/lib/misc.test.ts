// Tests for the small helpers: money text for the price form, the clearance loss line, the storefront link from the Vite env and the
// address of the Shop content page.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isMoneyText, lossWords, moneyInput, sameMoney, toMoneyText } from './money';
import { storefrontListPath } from './paths';
import { storefrontUrl } from './url';

afterEach(() => vi.unstubAllEnvs());

describe('money text', () => {
  it('shows an API amount with two decimals and no trailing zeros beyond them', () => {
    expect(moneyInput('3.9900')).toBe('3.99');
    expect(moneyInput('0.1250')).toBe('0.125');
    expect(moneyInput('12')).toBe('12.00');
  });

  it('sends a typed amount as four-decimal text and compares two spellings of one amount', () => {
    expect(toMoneyText('4.5')).toBe('4.5000');
    expect(sameMoney('3.99', '3.9900')).toBe(true);
    expect(sameMoney('3.99', '4')).toBe(false);
    expect(isMoneyText('12.5')).toBe(true);
    expect(isMoneyText('12.12345')).toBe(false);
    expect(isMoneyText('-1')).toBe(false);
  });
});

describe('lossWords', () => {
  it('names the loss per order of a price under the cost, in whole ten-thousandths', () => {
    expect(lossWords('3.50', '5.00')).toBe('Loss of $1.50 per order');
    expect(lossWords('4.9', '5.0000')).toBe('Loss of $0.10 per order');
    expect(lossWords('0.1', '0.3')).toBe('Loss of $0.20 per order');
    expect(lossWords('1234', '2000.5')).toBe('Loss of $766.50 per order');
  });

  it('shows four decimals for a loss under a cent', () => {
    expect(lossWords('4.9999', '5')).toBe('Loss of $0.0001 per order');
  });

  it('says nothing for a price at or over the cost, an empty box or text that is not an amount', () => {
    expect(lossWords('5', '5.0000')).toBeNull();
    expect(lossWords('6', '5')).toBeNull();
    expect(lossWords('', '5')).toBeNull();
    expect(lossWords('abc', '5')).toBeNull();
    expect(lossWords('1', 'x')).toBeNull();
    expect(lossWords('-1', '5')).toBeNull();
  });
});

describe('storefrontUrl', () => {
  it('is undefined without the env variable and drops a trailing slash with it', () => {
    vi.stubEnv('VITE_STOREFRONT_URL', '');
    expect(storefrontUrl()).toBeUndefined();
    vi.stubEnv('VITE_STOREFRONT_URL', ' https://shop.example.com/ ');
    expect(storefrontUrl()).toBe('https://shop.example.com');
  });
});

describe('storefrontListPath', () => {
  it('is the bare page with no state, and writes the tab and the search otherwise', () => {
    expect(storefrontListPath()).toBe('/storefront');
    expect(storefrontListPath({ tab: 'content' })).toBe('/storefront?tab=content');
    expect(storefrontListPath({ tab: 'help', q: 'refund' })).toBe('/storefront?tab=help&q=refund');
  });

  it('names the default tab explicitly when a search comes without a tab', () => {
    expect(storefrontListPath({ q: 'refund' })).toBe('/storefront?tab=content&q=refund');
  });
});
