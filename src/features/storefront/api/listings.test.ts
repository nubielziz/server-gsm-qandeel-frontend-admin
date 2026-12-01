// Tests for the listing API functions, run against the dev mock API: each one reaches its route with the body of its assumed
// contract and reads the answer the way the Services on sale tab does. The mock plays the server, so a change can be checked by
// reading the record again.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { setupMockApi, signInAs } from '@/test/mockApi';
import { storefrontStore } from '../mocks/store';
import { recordRequests } from '../test/requests';
import {
  createListing,
  deleteRetailPriceRule,
  getListing,
  listListings,
  removeListingImage,
  updateListing,
  uploadListingImage,
} from '.';

setupMockApi();
beforeEach(async () => {
  await signInAs();
});
afterEach(() => vi.restoreAllMocks());

// Records of the mock seed (taken from the demo; see mocks/seed.ts).
const ICLOUD = 1; // iCloud Clean / Lost Check: listed, retail 3.99
const MDM = 11; // MDM Removal: locked to B2B
const Z3X = 15; // Z3X Credits x10: a server service, active, with no listing yet
const TOTAL = 14;

describe('listListings', () => {
  it('sends the range, sort, search and filters and reads the total from the header', async () => {
    const requests = recordRequests();
    const page = await listListings({
      start: 0,
      end: 5,
      sort: ['publicTitle'],
      order: ['desc'],
      q: 'unlock',
      filters: { isListed: true },
    });
    const { method, url } = requests.last();
    expect(method).toBe('GET');
    expect(url.pathname).toBe('/admin/service-listings');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      _start: '0',
      _end: '5',
      _sort: 'publicTitle',
      _order: 'desc',
      q: 'unlock',
      isListed: 'true',
    });
    expect(page.data.length).toBeGreaterThan(0);
    expect(page.total).toBeGreaterThanOrEqual(page.data.length);
  });

  it('gives the service join and the figures the server worked out', async () => {
    const listing = await getListing(ICLOUD);
    expect(listing).toMatchObject({
      id: ICLOUD,
      isListed: true,
      locked: false,
      lockedReason: null,
      retailPrice: '3.9900',
      service: { code: 'IMEI-ICL-CHK', name: 'iCloud Clean / Lost Check' },
    });
    // The lowest price is the cost (decision 081), not the base price plus 10%.
    expect(listing.floorPrice).toBe(listing.service.cost);
    expect(listing.marginPct).not.toBeNull();
  });

  it('counts with a one-row range and the locked filter', async () => {
    const all = await listListings({ start: 0, end: 1 });
    const locked = await listListings({ start: 0, end: 1, filters: { locked: true } });
    expect(all.total).toBe(TOTAL);
    expect(locked.total).toBe(3);
  });
});

describe('getListing', () => {
  it('reads one listing and fails with the server’s 404 for an unknown id', async () => {
    expect((await getListing(MDM)).lockedReason).toContain('High risk');
    await expect(getListing(999)).rejects.toBeInstanceOf(ApiError);
  });
});

describe('updateListing', () => {
  it('switches a listing off and sends only isListed', async () => {
    const requests = recordRequests();
    const updated = await updateListing(ICLOUD, { isListed: false });
    expect(requests.last()).toMatchObject({ method: 'PATCH', body: { isListed: false } });
    expect(requests.last().url.pathname).toBe(`/admin/service-listings/${ICLOUD}`);
    expect(updated.isListed).toBe(false);
  });

  it('saves a retail price and reads the new one back', async () => {
    const updated = await updateListing(ICLOUD, { retailPrice: '4.5000' });
    expect(updated.retailPrice).toBe('4.5000');
    expect((await getListing(ICLOUD)).retailPrice).toBe('4.5000');
  });

  it('refuses a price under the cost with the server’s words under the field', async () => {
    const error = await updateListing(ICLOUD, { retailPrice: '0.0100' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(422);
    expect((error as ApiError).fieldErrors.retailPrice?.[0]).toBe(
      'Below the cost of $0.08. Enter the cost or more.',
    );
  });

  it('refuses to list a locked service', async () => {
    const error = await updateListing(MDM, { isListed: true }).catch((e: unknown) => e);
    expect((error as ApiError).status).toBe(409);
    expect((error as ApiError).detail).toContain('cannot be listed publicly');
  });
});

describe('who wrote the price, and retailPricing', () => {
  it('always sends the three keys: the source, the rule and whether a change waits', async () => {
    expect(await getListing(ICLOUD)).toMatchObject({
      retailPriceSource: 'rule',
      retailPriceRule: { id: 2, label: 'IMEI +30%' },
      retailPriceWaiting: false,
    });
    expect(await getListing(5)).toMatchObject({
      retailPriceSource: 'manual',
      retailPriceRule: null,
      retailPriceWaiting: false,
    });
    expect(await getListing(6)).toMatchObject({ retailPriceSource: 'rule', retailPriceWaiting: true });
  });

  it('writes the rule’s price when asked to follow the rule, and a typed price turns following off', async () => {
    const requests = recordRequests();
    const followed = await updateListing(13, { retailPricing: 'rule' });
    expect(requests.last()).toMatchObject({ method: 'PATCH', body: { retailPricing: 'rule' } });
    expect(followed).toMatchObject({
      retailPrice: '15.5000',
      retailPriceSource: 'rule',
      retailPriceRule: { id: 2 },
    });
    const typed = await updateListing(13, { retailPrice: '16.9900' });
    expect(typed).toMatchObject({
      retailPrice: '16.9900',
      retailPriceSource: 'manual',
      retailPriceRule: null,
    });
  });

  it('refuses retailPricing with a price, a service with no cost and a service no rule covers, on retailPricing', async () => {
    const both = (await updateListing(13, { retailPricing: 'rule', retailPrice: '16.9900' }).catch(
      (e: unknown) => e,
    )) as ApiError;
    expect(both.status).toBe(422);
    expect(both.fieldErrors.retailPricing?.[0]).toBe('Send either a price or the pricing rule, not both.');
    (await storefrontStore()).services.get(13)!.cost = 0;
    const free = (await updateListing(13, { retailPricing: 'rule' }).catch((e: unknown) => e)) as ApiError;
    expect(free.fieldErrors.retailPricing?.[0]).toBe('This service has no cost, so a rule cannot price it.');
    for (const id of [1, 2, 3, 4]) await deleteRetailPriceRule(id);
    (await storefrontStore()).services.get(13)!.cost = 7.5;
    const bare = (await updateListing(13, { retailPricing: 'rule' }).catch((e: unknown) => e)) as ApiError;
    expect(bare.fieldErrors.retailPricing?.[0]).toBe('No pricing rule covers this service.');
  });

  it('keeps the lock of a locked listing', async () => {
    const error = (await updateListing(MDM, { retailPricing: 'rule' }).catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(409);
  });
});

describe('createListing', () => {
  it('adds a listing for a service that has none, not yet on the site, with a slug made from the title', async () => {
    const requests = recordRequests();
    const created = await createListing({ serviceId: Z3X, publicTitle: 'Z3X Credits Pack' });
    expect(requests.last()).toMatchObject({
      method: 'POST',
      body: { serviceId: Z3X, publicTitle: 'Z3X Credits Pack' },
    });
    expect(requests.last().body).not.toHaveProperty('locale');
    expect(created).toMatchObject({ serviceId: Z3X, isListed: false, slug: 'z3x-credits-pack' });
    expect(created).not.toHaveProperty('locale');
  });

  it('refuses a second listing of the same service', async () => {
    const error = await createListing({ serviceId: 2, publicTitle: 'Again' }).catch((e: unknown) => e);
    expect((error as ApiError).status).toBe(409);
    expect((error as ApiError).fieldErrors.serviceId?.[0]).toContain('already has a listing');
  });
});

describe('updateListing content', () => {
  it('sends the content fields and answers the detail with the two Markdown bodies', async () => {
    const requests = recordRequests();
    const updated = await updateListing(ICLOUD, {
      publicTitle: 'iCloud Check',
      summary: 'Is the phone locked?',
      descriptionMd: '# About\n\nWe look it up.',
      requirementsMd: 'The IMEI.',
      etaText: 'Within an hour',
      seoTitle: 'iCloud check',
      seoDescription: 'Check the iCloud lock.',
      brand: 'Apple',
      carrier: 'Any',
      country: 'gb',
      isFeatured: true,
      sort: 7,
    });
    expect(requests.last()).toMatchObject({ method: 'PATCH', body: { country: 'gb', sort: 7 } });
    expect(updated).toMatchObject({
      publicTitle: 'iCloud Check',
      descriptionMd: '# About\n\nWe look it up.',
      requirementsMd: 'The IMEI.',
      country: 'GB',
      isFeatured: true,
      sort: 7,
    });
    expect(await getListing(ICLOUD)).toMatchObject({
      summary: 'Is the phone locked?',
      etaText: 'Within an hour',
    });
    // The list leaves the bodies out.
    const row = (await listListings({ filters: {} })).data.find((l) => l.id === ICLOUD);
    expect(row).toBeDefined();
    expect(row).not.toHaveProperty('descriptionMd');
  });

  it('sets listedAt the first time a listing goes on the site and never resets it', async () => {
    const created = await createListing({ serviceId: Z3X, publicTitle: 'Z3X Credits Pack' });
    expect(created.listedAt).toBeNull();
    const on = await updateListing(created.id, { isListed: true });
    expect(on.listedAt).not.toBeNull();
    const off = await updateListing(created.id, { isListed: false });
    expect(off.listedAt).toBe(on.listedAt);
  });

  it('refuses a slug of the wrong form with 422 and one that is in use with 409, both on slug', async () => {
    const bad = await updateListing(ICLOUD, { slug: 'Not A Slug' }).catch((e: unknown) => e);
    expect((bad as ApiError).status).toBe(422);
    expect((bad as ApiError).fieldErrors.slug).toBeDefined();
    const other = (await listListings({ start: 0, end: 5 })).data.find((l) => l.id !== ICLOUD)!;
    const taken = await updateListing(ICLOUD, { slug: other.slug }).catch((e: unknown) => e);
    expect((taken as ApiError).status).toBe(409);
    expect((taken as ApiError).code).toBe('LISTING_EXISTS');
    expect((taken as ApiError).fieldErrors.slug).toBeDefined();
  });

  it('refuses a text over its limit with the field named', async () => {
    const error = await updateListing(ICLOUD, { summary: 'x'.repeat(301) }).catch((e: unknown) => e);
    expect((error as ApiError).status).toBe(422);
    expect((error as ApiError).fieldErrors.summary?.[0]).toContain('300');
  });
});

describe('uploadListingImage and removeListingImage', () => {
  const picture = () => new File([new Uint8Array([1, 2, 3])], 'phone.png', { type: 'image/png' });

  it('posts the file as the part named file and answers the detail with the picture address', async () => {
    const requests = recordRequests();
    const updated = await uploadListingImage(ICLOUD, picture());
    const sent = requests.last();
    expect(sent.method).toBe('POST');
    expect(sent.url.pathname).toBe(`/admin/service-listings/${ICLOUD}/image`);
    expect(sent.form?.get('file')).toBeInstanceOf(Blob);
    expect(updated.imageUrl).toEqual(expect.any(String));
    expect((await getListing(ICLOUD)).imageUrl).toBe(updated.imageUrl);
  });

  it('removes the picture with a DELETE that answers 204', async () => {
    await uploadListingImage(ICLOUD, picture());
    const requests = recordRequests();
    await expect(removeListingImage(ICLOUD)).resolves.toBeUndefined();
    expect(requests.last()).toMatchObject({ method: 'DELETE' });
    expect(requests.last().url.pathname).toBe(`/admin/service-listings/${ICLOUD}/image`);
    expect((await getListing(ICLOUD)).imageUrl).toBeNull();
  });

  it('shows the server’s refusal of a type it does not read under file', async () => {
    const gif = new File([new Uint8Array([1])], 'a.gif', { type: 'image/gif' });
    const error = await uploadListingImage(ICLOUD, gif).catch((e: unknown) => e);
    expect((error as ApiError).status).toBe(422);
    expect((error as ApiError).fieldErrors.file?.[0]).toContain('JPEG, PNG or WebP');
  });
});
