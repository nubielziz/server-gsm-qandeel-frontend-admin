// Tests for the two things the services mock does for the shop (backend decision 083): the clearance switch (`allowBelowCost`: an Owner's alone,
// it lowers the floor to 0.0001 and, turned off, raises every price under the cost to the cost) and the automatic publish (a service switched
// on goes on the shop, as the server does). They run through the API functions against the whole mock server, as the screens do.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getListing, updateListing } from '@/features/storefront';
import { storefrontStore } from '@/features/storefront/mocks/store';
import { ApiError } from '@/lib/api';
import { roleStore } from '@/mocks/roles';
import { setupMockApi, signInAs } from '@/test/mockApi';
import {
  createService,
  getService,
  listPriceGrid,
  listServices,
  replaceServiceGroupPrices,
  updateService,
} from '../api';

setupMockApi();
beforeEach(async () => {
  await signInAs();
});
afterEach(() => vi.restoreAllMocks());

// Records of the mock seed: service 5 (AT&T) costs 13.50, is priced 17.28 and is on the shop at 25.99; 14 is switched off with a shop page that is off; 16 has
// no shop page.
const ATT = 5;
const SWITCHED_OFF = 14;
const NO_PAGE = 16;

const refusal = async (work: Promise<unknown>) => (await work.catch((e: unknown) => e)) as ApiError;

describe('the clearance switch', () => {
  it('is off on every service, and the floor is the cost', async () => {
    const rows = (await listServices({ end: 100 })).data;
    expect(rows.every((row) => row.allowBelowCost === false)).toBe(true);
    expect(await getService(ATT)).toMatchObject({ allowBelowCost: false, floorPrice: '13.5000' });
  });

  it('lowers the floor to 0.0001 and takes a base price under the cost, which the server refuses without it', async () => {
    expect((await refusal(updateService(ATT, { basePrice: '5.0000' }))).status).toBe(422);
    const on = await updateService(ATT, { allowBelowCost: true });
    expect(on).toMatchObject({ allowBelowCost: true, floorPrice: '0.0001', belowFloor: false });
    const saved = await updateService(ATT, { basePrice: '5.0000' });
    expect(saved).toMatchObject({ basePrice: '5.0000', belowFloor: false, allowBelowCost: true });
    expect((await getService(ATT)).attention).not.toContain('below_floor');
  });

  it('is on the price grid row too, with the same floor', async () => {
    await updateService(ATT, { allowBelowCost: true });
    const row = (await listPriceGrid({ q: 'AT&T USA Premier' })).data[0];
    expect(row).toMatchObject({ id: ATT, allowBelowCost: true, floorPrice: '0.0001', belowFloor: false });
  });

  it('takes a group price under the cost while it is on', async () => {
    await updateService(ATT, { allowBelowCost: true });
    const prices = [{ groupId: 2, price: '2.0000' }];
    expect(await replaceServiceGroupPrices(ATT, { prices, retailPriceSeen: null })).toEqual(prices);
  });

  it('is refused for anyone but an Owner, before anything else is read', async () => {
    roleStore().patch(1, { permissions: ['catalog:*', 'pricing:*'] });
    const refused = await refusal(updateService(ATT, { allowBelowCost: true }));
    expect(refused).toBeInstanceOf(ApiError);
    expect(refused).toMatchObject({ status: 403, code: 'FORBIDDEN' });
    expect(refused.detail).toBe('Only an Owner can allow selling below the cost.');
    expect((await getService(ATT)).allowBelowCost).toBe(false);
    // A save that does not name the switch is not refused.
    expect((await updateService(ATT, { name: 'AT&T USA Premier Unlock' })).allowBelowCost).toBe(false);
  });

  it('is refused for a role that lists every permission: only the exact * is the Owner', async () => {
    roleStore().patch(1, { permissions: ['*:*'] });
    expect((await refusal(updateService(ATT, { allowBelowCost: false }))).status).toBe(403);
  });

  it('turned off raises the base price, the group prices and the typed shop price that are under the cost to the cost', async () => {
    await updateService(ATT, { allowBelowCost: true });
    await updateService(ATT, { basePrice: '5.0000' });
    await replaceServiceGroupPrices(ATT, {
      prices: [
        { groupId: 2, price: '2.0000' },
        { groupId: 1, price: '20.0000' },
      ],
      retailPriceSeen: null,
    });
    await updateListing(ATT, { retailPrice: '3.0000' });

    const off = await updateService(ATT, { allowBelowCost: false });
    expect(off).toMatchObject({ allowBelowCost: false, basePrice: '13.5000', floorPrice: '13.5000' });
    // A price already over the cost is kept; the one under it is the cost now.
    expect((await getService(ATT)).groupPrices).toEqual([
      { groupId: 2, price: '13.5000' },
      { groupId: 1, price: '20.0000' },
    ]);
    expect((await getListing(ATT)).retailPrice).toBe('13.5000');
  });

  it('lets the shop price go under the cost while it is on, and refuses it again once it is off', async () => {
    await updateService(ATT, { allowBelowCost: true });
    expect(await updateListing(ATT, { retailPrice: '4.0000' })).toMatchObject({
      retailPrice: '4.0000',
      floorPrice: '0.0001',
    });
    await updateService(ATT, { allowBelowCost: false });
    expect((await refusal(updateListing(ATT, { retailPrice: '4.0000' }))).status).toBe(422);
  });
});

describe('the automatic publish', () => {
  it('puts a service switched on on the shop, switching its page on', async () => {
    expect((await getService(SWITCHED_OFF)).isListed).toBe(false);
    await updateService(SWITCHED_OFF, { status: 'active' });
    expect(await getService(SWITCHED_OFF)).toMatchObject({ status: 'active', isListed: true });
  });

  it('makes the shop page of a service that has none, with no shop price typed', async () => {
    expect((await getService(NO_PAGE)).listingId).toBeNull();
    await updateService(NO_PAGE, { status: 'disabled' });
    await updateService(NO_PAGE, { status: 'active' });
    const row = await getService(NO_PAGE);
    expect(row).toMatchObject({ isListed: true, retailPrice: null, retailPriceSource: null });
    expect(row.listingId).toEqual(expect.any(Number));
    expect(row.publishFailure).toBeNull();
  });

  it('does not put a service on the shop for any other change, or when it is made', async () => {
    await updateService(NO_PAGE, { name: 'Renamed' });
    expect((await getService(NO_PAGE)).listingId).toBeNull();
    const made = await createService({
      name: 'Plain check',
      code: 'IMEI-PLAIN-2',
      categoryId: 1,
      type: 'imei',
      slaMinutes: 5,
      basePrice: '1.5000',
    });
    expect((await getService(made.id)).listingId).toBeNull();
  });

  it('leaves a locked shop page alone: the server keeps a service the shop refuses off the shop', async () => {
    // Service 11 is closed to shop buyers; its page is locked.
    await updateService(11, { status: 'disabled' });
    await updateService(11, { status: 'active' });
    expect(await getService(11)).toMatchObject({ isListed: false, shopBlocked: 'b2b_only' });
  });

  it('makes no page for a service with no cost and no shop price, and says why', async () => {
    (await storefrontStore()).services.get(NO_PAGE)!.cost = 0;
    await updateService(NO_PAGE, { status: 'disabled' });
    await updateService(NO_PAGE, { status: 'active' });
    const row = await getService(NO_PAGE);
    expect(row).toMatchObject({ listingId: null, isListed: false });
    expect(row.attention).toContain('publish_failed');
    expect(row.publishFailure).toMatchObject({ reason: 'no_cost' });
  });
});
