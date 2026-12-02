// Tests for the shop price form's pure parts: where it starts from, the hint on a typed price, the words of an empty box and of the
// clearance switch, and what a save sends. There is no shop price rule any more: a price is typed, or nothing (decision 083).
import { describe, expect, it, vi } from 'vitest';
import type { ServiceListing } from '../../types';
import { emptyPriceWords, priceDefaults, priceHint, priceProblem, savePriceForm } from './priceForm';

const listing: ServiceListing = {
  id: 5,
  serviceId: 5,
  slug: 'att-unlock',
  publicTitle: 'AT&T Unlock',
  summary: '',
  etaText: '',
  brand: 'Apple',
  carrier: '',
  country: '',
  sort: 2,
  seoTitle: '',
  seoDescription: '',
  isListed: true,
  isFeatured: false,
  listedAt: '2026-10-01T09:00:00.000Z',
  updatedAt: '2026-10-01T09:00:00.000Z',
  imageUrl: null,
  service: { id: 5, name: 'AT&T', code: 'IMEI-ATT', basePrice: '17.2800', cost: '13.5000' },
  retailPrice: '25.9900',
  retailPriceSource: 'manual',
  floorPrice: '19.0100',
  marginPct: '48.0569',
  orders30d: 0,
  revenue30d: '0.0000',
  locked: false,
  lockedReason: null,
};
const priced = (patch: Partial<ServiceListing>): ServiceListing => ({ ...listing, ...patch });

describe('priceDefaults', () => {
  it('starts with the typed price as the input shows it', () => {
    expect(priceDefaults(listing)).toEqual({ retailPrice: '25.99' });
  });

  it('starts with an empty box when nothing is typed', () => {
    expect(priceDefaults(priced({ retailPrice: null, retailPriceSource: null }))).toEqual({
      retailPrice: '',
    });
  });
});

describe('priceProblem', () => {
  it('accepts a price above zero', () => {
    expect(priceProblem({ retailPrice: '12.5' })).toBe(true);
    expect(priceProblem({ retailPrice: '0.0125' })).toBe(true);
  });

  it('accepts an empty box: it removes the typed price, so the shop sells at the cost', () => {
    expect(priceProblem({ retailPrice: '' })).toBe(true);
    expect(priceProblem({ retailPrice: '  ' })).toBe(true);
  });

  it('asks for a price above zero for zero and words', () => {
    for (const text of ['0', '0.00', 'abc', '1,5']) {
      expect(priceProblem({ retailPrice: text })).toBe('Enter a price greater than zero.');
    }
  });
});

describe('the words of the box', () => {
  it('says an empty box sells at the cost', () => {
    expect(emptyPriceWords('13.5000')).toBe('Empty: sold at the cost ($13.50)');
    expect(emptyPriceWords('0.0001')).toBe('Empty: sold at the cost ($0.00)');
  });

  it('names the cost as the lowest price, and says clearance allows a price under it', () => {
    expect(priceHint('19.0100', false)).toContain(
      'Any amount from the cost, $19.01, up; a price under the cost is refused.',
    );
    expect(priceHint('0.0001', true)).toContain('Selling below the cost is allowed');
    expect(priceHint('0.0001', true)).not.toContain('refused');
  });
});

describe('savePriceForm', () => {
  it('sends a typed price as the API’s money text', async () => {
    const setPrice = vi.fn().mockResolvedValue({});
    const sent = await savePriceForm({ retailPrice: '30' }, listing, setPrice);
    expect(sent).toBe(true);
    expect(setPrice).toHaveBeenCalledWith({ listing, retailPrice: '30.0000' });
  });

  it('sends the first price of a listing that had none', async () => {
    const setPrice = vi.fn().mockResolvedValue({});
    const bare = priced({ retailPrice: null, retailPriceSource: null });
    expect(await savePriceForm({ retailPrice: '9.5' }, bare, setPrice)).toBe(true);
    expect(setPrice).toHaveBeenCalledWith({ listing: bare, retailPrice: '9.5000' });
  });

  it('sends null for an emptied box, so the shop sells at the cost again', async () => {
    const setPrice = vi.fn().mockResolvedValue({});
    expect(await savePriceForm({ retailPrice: '' }, listing, setPrice)).toBe(true);
    expect(setPrice).toHaveBeenCalledWith({ listing, retailPrice: null });
  });

  it('sends nothing for an empty box when no price is typed', async () => {
    const setPrice = vi.fn().mockResolvedValue({});
    const bare = priced({ retailPrice: null, retailPriceSource: null });
    expect(await savePriceForm({ retailPrice: '' }, bare, setPrice)).toBe(false);
    expect(setPrice).not.toHaveBeenCalled();
  });

  it('says a service that costs nothing is not sold while the box is empty', () => {
    expect(emptyPriceWords('0.0000')).toBe('Empty: no cost, so not sold');
  });

  it('sends nothing for the price that is already typed', async () => {
    const setPrice = vi.fn().mockResolvedValue({});
    const sent = await savePriceForm({ retailPrice: '25.99' }, listing, setPrice);
    expect(sent).toBe(false);
    expect(setPrice).not.toHaveBeenCalled();
  });

  it('lets a refusal of the server reach the caller', async () => {
    const setPrice = vi
      .fn()
      .mockRejectedValue(new Error('Below the cost of $13.50. Enter the cost or more.'));
    await expect(savePriceForm({ retailPrice: '1' }, listing, setPrice)).rejects.toThrow(
      'Below the cost of $13.50. Enter the cost or more.',
    );
  });
});
