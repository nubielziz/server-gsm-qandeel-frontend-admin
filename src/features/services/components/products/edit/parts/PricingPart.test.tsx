// Tests for the Set Pricing part of the edit view, opened through the whole page against the dev mock API: the credit and Your cost with
// the cost used and margin the server worked out, its refusal of a price under the cost (shown under the box), what a save sends (only
// what changed, the price before the rank prices), the fixed price of each rank with what it pays now, the retail price the form loaded
// (`retailPriceSeen`, always sent back so the server keeps a retail price that moved after the part opened), the clearance switch ("Allow selling
// below the cost", an Owner's alone, saved before the prices) with the red loss line, and what a role may change.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from 'msw';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import { getService } from '../../../../api';
import { servicesStore } from '../../../../mocks/store';
import { groupHandlers } from '../../../../mocks/testGroups';
import { openProducts, viewLinks } from '../../../../test/productsPage';
import { recordRequests } from '../../../../test/requests';

setupMockApi();
vi.setConfig({ testTimeout: 20_000 });
// The accounts feature serves the rank list; these tests bring their own copy of it.
beforeEach(() => mockServer.use(...groupHandlers));
afterEach(() => vi.restoreAllMocks());

type User = ReturnType<typeof userEvent.setup>;

const AT_T = 5; // IMEI-ATT-USA, "AT&T USA Premier Unlock": cost 13.50, base 17.28, VIP fixed at 15.90
const CHIMERA = 17; // SRV-CHM-1M, "Chimera Tool 1 Month": the supplier moved its cost from 17.00 to 19.80
const RETAIL = 9;

/** Clears a box and types into it. */
async function retype(user: User, box: HTMLElement, text: string) {
  await user.clear(box);
  await user.type(box, text);
}

/** The Set Pricing part once it is drawn: its form and the pinned bar. */
async function openedPart() {
  const form = await screen.findByRole('form', { name: 'Set Pricing' }, { timeout: 10_000 });
  // The pinned bar with Save sits beside the form (its button names the form), in the same frame.
  const part = form.closest<HTMLElement>('.view-frame');
  if (!part) throw new Error('The Set Pricing form is not inside its frame.');
  return within(part);
}

/** Opens the part for a service, signed in as the Owner (or with these permissions), and returns the part: its form and the pinned bar. */
async function openPricing(id = AT_T, type = 'imei', options: { permissions?: string[] } = {}) {
  await openProducts(`/products?view=edit&type=${type}&id=${id}&part=pricing`, options);
  return openedPart();
}

describe('Set Pricing: the price', () => {
  it('shows the credit, Your cost, and the cost used and margin the server worked out: no minimum profit, no floor row', async () => {
    const form = await openPricing();
    expect(form.getByRole('textbox', { name: 'Credit' })).toHaveValue('17.28');
    expect(form.queryByRole('textbox', { name: 'Minimum profit' })).not.toBeInTheDocument();
    expect(form.queryByText(/minimum profit/i)).not.toBeInTheDocument();
    expect(form.queryByText('Floor')).not.toBeInTheDocument();
    expect(form.getByText('Cost used')).toBeInTheDocument();
    expect(form.queryByText('Supplier cost')).not.toBeInTheDocument();
    expect(form.getByText('$13.50')).toBeInTheDocument();
    expect(form.getByText('21.9%')).toBeInTheDocument();
  });

  it('starts Your cost at the supplier’s cost for a service the supplier import made', async () => {
    const form = await openPricing();
    expect(form.getByRole('textbox', { name: 'Your cost' })).toHaveValue('13.50');
    expect(form.getByText('$13.50')).toBeInTheDocument();
  });

  it('says what the cost used is, and puts Your cost in a box with its hint, 0.00 when none is set', async () => {
    // A service of the owner's own (no figure typed): the mock seed gives every demo service its supplier's cost, so this one is cleared.
    (await servicesStore()).services.patch(AT_T, { ownCost: 0 });
    const form = await openPricing();
    const own = form.getByRole('textbox', { name: 'Your cost' });
    expect(own).toHaveValue('0.00');
    expect(own).toHaveAccessibleDescription(
      "What one unit costs you. The cost used is the larger of this and the supplier's.",
    );
    expect(
      form.getByText(
        "The larger of your cost and the supplier's cost. The shop sells at it unless you type a shop price, and no price can go under it unless clearance is on.",
      ),
    ).toBeInTheDocument();
  });

  it('saves Your cost alone, and the cost used becomes the larger of the two', async () => {
    const user = userEvent.setup();
    const requests = recordRequests();
    const form = await openPricing();
    await retype(user, form.getByRole('textbox', { name: 'Your cost' }), '20');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Cost updated')).toBeInTheDocument();
    expect(
      screen.getByText(
        /now uses a cost of \$20\.00\. Margin .*\. It is still under the cost, so orders are charged the cost\./,
      ),
    ).toBeInTheDocument();
    const patches = requests.sent().filter((one) => one.method === 'PATCH');
    expect(patches.map((one) => one.body)).toEqual([{ ownCost: '20.0000' }]);
    expect(await getService(AT_T)).toMatchObject({
      ownCost: '20.0000',
      cost: '20.0000',
      floorPrice: '20.0000',
    });
    expect(await form.findByText('$20.00')).toBeInTheDocument();
    expect(form.getByText('Under the cost: orders are charged the cost.')).toBeInTheDocument();
    expect(form.getByRole('textbox', { name: 'Your cost' })).toHaveValue('20.00');
    expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('keeps the supplier’s cost as the cost used while Your cost is the smaller one', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    await retype(user, form.getByRole('textbox', { name: 'Your cost' }), '5');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Cost updated')).toBeInTheDocument();
    expect(await getService(AT_T)).toMatchObject({ ownCost: '5.0000', cost: '13.5000' });
    expect(form.getByText('$13.50')).toBeInTheDocument();
  });

  it('sends Your cost with the price in one call when both change, and an emptied box as 0', async () => {
    const user = userEvent.setup();
    const requests = recordRequests();
    const form = await openPricing();
    await retype(user, form.getByRole('textbox', { name: 'Your cost' }), '6');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Cost updated')).toBeInTheDocument();
    await user.clear(form.getByRole('textbox', { name: 'Your cost' }));
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '16');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Price updated')).toBeInTheDocument();
    const bodies = requests
      .sent()
      .filter((one) => one.method === 'PATCH')
      .map((one) => one.body);
    expect(bodies).toEqual([{ ownCost: '6.0000' }, { basePrice: '16.0000', ownCost: '0.0000' }]);
    expect(await getService(AT_T)).toMatchObject({ basePrice: '16.0000', ownCost: '0.0000' });
  });

  it('asks for an amount in Your cost under the box and sends nothing while it is wrong', async () => {
    const user = userEvent.setup();
    const requests = recordRequests();
    const form = await openPricing();
    const own = form.getByRole('textbox', { name: 'Your cost' });
    await retype(user, own, 'abc');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('Enter an amount, 0 or more.')).toBeInTheDocument();
    expect(own).toHaveAttribute('aria-invalid', 'true');
    expect(requests.sent().filter((one) => one.method === 'PATCH')).toHaveLength(0);
  });

  it('shows what the supplier changed the cost from', async () => {
    const form = await openPricing(CHIMERA, 'server');
    expect(form.getByText('(was $17.00)')).toBeInTheDocument();
    expect(form.getByText('$19.80')).toBeInTheDocument();
  });

  it('keeps Save off until something changes, and off again when the change is typed back', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    const save = form.getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    const credit = form.getByRole('textbox', { name: 'Credit' });
    await retype(user, credit, '16');
    expect(save).toBeEnabled();
    await retype(user, credit, '17.28');
    expect(save).toBeDisabled();
  });

  it('saves a new credit, says so, and reads the margin from the server again', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '15');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Price updated')).toBeInTheDocument();
    expect(
      screen.getByText('AT&T USA Premier Unlock is now $15.00. Margin 10%. New orders use it.'),
    ).toBeInTheDocument();
    expect((await getService(AT_T)).basePrice).toBe('15.0000');
    expect(await form.findByText('Saved')).toBeInTheDocument();
    expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('shows the server’s refusal of a credit under the cost under the box and keeps the edit', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    const credit = form.getByRole('textbox', { name: 'Credit' });
    await retype(user, credit, '13.49');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('Below the cost of $13.50. Enter the cost or more.')).toBeInTheDocument();
    expect(credit).toHaveAttribute('aria-invalid', 'true');
    expect(credit).toHaveValue('13.49');
    expect(form.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect((await getService(AT_T)).basePrice).toBe('17.2800');
  });

  it('keeps a typed mistake in the browser and asks for a price', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), 'abc');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('Enter a price greater than zero.')).toBeInTheDocument();
    expect((await getService(AT_T)).basePrice).toBe('17.2800');
  });

  it('accepts a credit equal to the cost and sends only what changed, never a minimum profit', async () => {
    const user = userEvent.setup();
    const requests = recordRequests();
    const form = await openPricing();
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '13.5');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Price updated')).toBeInTheDocument();
    expect(screen.queryByText(/It is still under the cost/)).not.toBeInTheDocument();
    expect(await getService(AT_T)).toMatchObject({
      basePrice: '13.5000',
      minProfit: '0.0000',
      belowFloor: false,
    });
    const patches = requests.sent().filter((one) => one.method === 'PATCH');
    expect(patches.map((one) => one.body)).toEqual([{ basePrice: '13.5000' }]);
  });
});

describe('Set Pricing: the rank prices', () => {
  it('lists the ranks with their fixed prices and what each pays now', async () => {
    const form = await openPricing();
    expect(await form.findByRole('textbox', { name: 'Fixed price for VIP' })).toHaveValue('15.90');
    expect(form.getByRole('textbox', { name: 'Fixed price for Standard' })).toHaveValue('');
    expect(form.getByRole('textbox', { name: 'Fixed price for Wholesale' })).toHaveValue('');
    // VIP pays its fixed price; Wholesale follows the base price less its 4%; Standard has no discount.
    expect(form.getByText('$15.90')).toBeInTheDocument();
    expect(form.getByText('Base price less 4%')).toBeInTheDocument();
    expect(form.getByText('Base price')).toBeInTheDocument();
  });

  it('saves a rank price and shows it as what the rank pays now', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    await user.type(await form.findByRole('textbox', { name: 'Fixed price for Wholesale' }), '16.25');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Group prices saved')).toBeInTheDocument();
    expect((await getService(AT_T)).groupPrices).toEqual([
      { groupId: 2, price: '16.2500' },
      { groupId: 3, price: '15.9000' },
    ]);
    expect(await form.findByText('$16.25')).toBeInTheDocument();
    expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('removes a rank price when its box is emptied', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    await user.clear(await form.findByRole('textbox', { name: 'Fixed price for VIP' }));
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Group prices saved')).toBeInTheDocument();
    expect((await getService(AT_T)).groupPrices).toEqual([]);
  });

  it('asks for a price above zero under the box', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    await user.type(await form.findByRole('textbox', { name: 'Fixed price for Standard' }), '0');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('Enter a price greater than zero.')).toBeInTheDocument();
    expect(form.getByRole('textbox', { name: 'Fixed price for Standard' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect((await getService(AT_T)).groupPrices).toHaveLength(1);
  });
});

/** Adds the storefront's retail group to the mock groups and sets what the service has saved for it (`null`: nothing). */
async function withRetailGroup(price: string | null) {
  const stores = await servicesStore();
  stores.groups.push({ id: RETAIL, name: 'Storefront retail', kind: 'b2c_retail', discountPercent: 0 });
  if (price !== null) stores.services.find(String(AT_T))?.groupPrices.push({ groupId: RETAIL, price });
}

/** Moves the stored retail price the way a follow pass or a publish does, behind the open part's back. */
async function moveRetailTo(price: string) {
  const service = (await servicesStore()).services.find(String(AT_T));
  if (!service) throw new Error('No service 5.');
  service.groupPrices = [
    ...service.groupPrices.filter((row) => row.groupId !== RETAIL),
    { groupId: RETAIL, price },
  ];
}

/** The body of the group prices save the part sent. */
function savedBody(requests: ReturnType<typeof recordRequests>) {
  const puts = requests
    .sent()
    .filter((one) => one.method === 'PUT' && one.url.pathname.endsWith('/group-prices'));
  expect(puts).toHaveLength(1);
  return puts[0]?.body;
}

describe('Set Pricing: the retail price the part loaded', () => {
  it('has no box for the retail group: its price lives in Retail Purchase', async () => {
    await withRetailGroup('19.9900');
    const form = await openPricing();
    expect(await form.findByRole('textbox', { name: 'Fixed price for VIP' })).toBeInTheDocument();
    expect(form.queryByRole('textbox', { name: /Storefront retail/ })).not.toBeInTheDocument();
  });

  it('sends the retail figure it loaded back, and the server keeps a price that moved since', async () => {
    await withRetailGroup('19.9900');
    const user = userEvent.setup();
    const form = await openPricing();
    await form.findByRole('textbox', { name: 'Fixed price for VIP' });
    await moveRetailTo('20.4900');
    const requests = recordRequests();
    await user.type(form.getByRole('textbox', { name: 'Fixed price for Wholesale' }), '16.25');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Group prices saved')).toBeInTheDocument();
    expect(savedBody(requests)).toEqual({
      prices: [
        { groupId: 2, price: '16.2500' },
        { groupId: 3, price: '15.9000' },
        { groupId: RETAIL, price: '19.9900' },
      ],
      retailPriceSeen: '19.9900',
    });
    expect((await getService(AT_T)).groupPrices).toEqual([
      { groupId: 2, price: '16.2500' },
      { groupId: 3, price: '15.9000' },
      { groupId: RETAIL, price: '20.4900' },
    ]);
  });

  it('sends null when the service had no retail price, and the server keeps one that was set since', async () => {
    await withRetailGroup(null);
    const user = userEvent.setup();
    const form = await openPricing();
    await form.findByRole('textbox', { name: 'Fixed price for VIP' });
    await moveRetailTo('18.0000');
    const requests = recordRequests();
    await user.type(form.getByRole('textbox', { name: 'Fixed price for Wholesale' }), '16.25');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Group prices saved')).toBeInTheDocument();
    expect(savedBody(requests)).toEqual({
      prices: [
        { groupId: 2, price: '16.2500' },
        { groupId: 3, price: '15.9000' },
      ],
      retailPriceSeen: null,
    });
    expect((await getService(AT_T)).groupPrices).toContainEqual({ groupId: RETAIL, price: '18.0000' });
  });

  it('sends the key even when the menu lists no retail group', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    await form.findByRole('textbox', { name: 'Fixed price for VIP' });
    const requests = recordRequests();
    await user.type(form.getByRole('textbox', { name: 'Fixed price for Wholesale' }), '16.25');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Group prices saved')).toBeInTheDocument();
    expect(savedBody(requests)).toEqual({
      prices: [
        { groupId: 2, price: '16.2500' },
        { groupId: 3, price: '15.9000' },
      ],
      retailPriceSeen: null,
    });
  });
});

describe('Set Pricing: one Save for the whole part', () => {
  it('saves the credit first and then the rank prices, each through its own route', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    await form.findByRole('textbox', { name: 'Fixed price for VIP' });
    const requests = recordRequests();
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '16');
    await user.type(form.getByRole('textbox', { name: 'Fixed price for Wholesale' }), '16.25');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Price updated')).toBeInTheDocument();
    expect(await screen.findByText('Group prices saved')).toBeInTheDocument();
    const writes = requests
      .sent()
      .filter((one) => one.method !== 'GET')
      .map((one) => `${one.method} ${one.url.pathname}`);
    expect(writes).toEqual([`PATCH /admin/services/${AT_T}`, `PUT /admin/services/${AT_T}/group-prices`]);
    expect(await getService(AT_T)).toMatchObject({ basePrice: '16.0000' });
  });

  it('stops at a refused credit: the rank prices are not sent and the typed price stays', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    await form.findByRole('textbox', { name: 'Fixed price for VIP' });
    const requests = recordRequests();
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '13');
    const wholesale = form.getByRole('textbox', { name: 'Fixed price for Wholesale' });
    await user.type(wholesale, '16.25');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText('Below the cost of $13.50. Enter the cost or more.')).toBeInTheDocument();
    expect(requests.sent().filter((one) => one.method === 'PUT')).toHaveLength(0);
    expect(wholesale).toHaveValue('16.25');
    expect((await getService(AT_T)).groupPrices).toHaveLength(1);
  });
});

describe('Set Pricing: a record that moved while the editor was away', () => {
  it('opens on the fresh record, so a rank price saved elsewhere survives a later save', async () => {
    const user = userEvent.setup();
    // The editor reads the service once; the record stays in the cache when the editor is left for the Pricing view.
    const first = await openPricing();
    await first.findByRole('textbox', { name: 'Fixed price for VIP' });
    await user.click((await viewLinks()).getByRole('link', { name: 'Pricing' }));
    const toEditor = () =>
      screen
        .queryAllByRole('link')
        .find(
          (link) => link.getAttribute('href') === `/products?view=edit&type=imei&id=${AT_T}&part=pricing`,
        );
    await waitFor(() => expect(toEditor()).toBeDefined(), { timeout: 10_000 });

    // Another staff member saves the Wholesale price of the service, so the cached record is old now.
    (await servicesStore()).services.find(String(AT_T))?.groupPrices.push({ groupId: 2, price: '16.2500' });

    // The editor opens again from the grid: it must not draw the part from the cached copy.
    await user.click(toEditor() as HTMLElement);
    const form = await openedPart();
    expect(await form.findByRole('textbox', { name: 'Fixed price for Wholesale' })).toHaveValue('16.25');

    const requests = recordRequests();
    await user.type(form.getByRole('textbox', { name: 'Fixed price for Standard' }), '15');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Group prices saved')).toBeInTheDocument();
    const prices = [
      { groupId: 1, price: '15.0000' },
      { groupId: 2, price: '16.2500' },
      { groupId: 3, price: '15.9000' },
    ];
    expect(savedBody(requests)).toEqual({ prices, retailPriceSeen: null });
    expect((await getService(AT_T)).groupPrices).toEqual(prices);
  });
});

describe('Set Pricing: what a role may change', () => {
  it('shows every box off with the missing permission named for a role that may only read', async () => {
    const form = await openPricing(AT_T, 'imei', {
      permissions: ['catalog:read', 'pricing:read', 'groups:read'],
    });
    const credit = form.getByRole('textbox', { name: 'Credit' });
    expect(credit).toBeDisabled();
    expect(credit).toHaveAttribute('title', 'You need the catalog:update and pricing:update permission');
    const own = form.getByRole('textbox', { name: 'Your cost' });
    expect(own).toBeDisabled();
    expect(own).toHaveAttribute('title', 'You need the catalog:update and pricing:update permission');
    const vip = await form.findByRole('textbox', { name: 'Fixed price for VIP' });
    expect(vip).toBeDisabled();
    expect(vip).toHaveAttribute('title', 'You need the pricing:update permission');
    expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('lets a role with pricing:update change the rank prices but not the credit', async () => {
    const user = userEvent.setup();
    const form = await openPricing(AT_T, 'imei', {
      permissions: ['catalog:read', 'pricing:read', 'pricing:update', 'groups:read'],
    });
    const credit = form.getByRole('textbox', { name: 'Credit' });
    expect(credit).toBeDisabled();
    expect(credit).toHaveAttribute('title', 'You need the catalog:update permission');
    await user.type(await form.findByRole('textbox', { name: 'Fixed price for Wholesale' }), '16.25');
    expect(form.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('says what is missing instead of the table for a role without groups:read, and still edits the credit', async () => {
    const user = userEvent.setup();
    const form = await openPricing(AT_T, 'imei', {
      permissions: ['catalog:read', 'catalog:update', 'pricing:read', 'pricing:update'],
    });
    expect(
      await form.findByText('You need the groups:read permission to see the merchant ranks.'),
    ).toBeInTheDocument();
    expect(form.queryByRole('table', { name: 'Fixed prices per rank' })).not.toBeInTheDocument();
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '16');
    expect(form.getByRole('button', { name: 'Save' })).toBeEnabled();
  });
});

describe('Set Pricing: the clearance switch', () => {
  const SWITCH = { name: 'Allow selling below the cost (clearance)' };
  const patchBodies = (requests: ReturnType<typeof recordRequests>) =>
    requests
      .sent()
      .filter((one) => one.method === 'PATCH')
      .map((one) => one.body);

  it('starts off, says it is an Owner’s switch, and the credit hint names the cost as the lowest price', async () => {
    const form = await openPricing();
    expect(form.getByRole('switch', SWITCH)).toHaveAttribute('aria-checked', 'false');
    expect(
      form.getByText(/^Only an Owner can change this\. While it is on, any price above zero can be saved/),
    ).toBeInTheDocument();
    expect(form.getByText(/any amount from \$13\.50 up \(the cost used\)/)).toBeInTheDocument();
    expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('turns on with a save of its own: only allowBelowCost is sent, and the floor becomes 0.0001', async () => {
    const user = userEvent.setup();
    const requests = recordRequests();
    const form = await openPricing();
    await user.click(form.getByRole('switch', SWITCH));
    expect(form.getByRole('switch', SWITCH)).toHaveAttribute('aria-checked', 'true');
    expect(form.getByRole('button', { name: 'Save' })).toBeEnabled();
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Selling below the cost allowed')).toBeInTheDocument();
    expect(patchBodies(requests)).toEqual([{ allowBelowCost: true }]);
    expect(await getService(AT_T)).toMatchObject({ allowBelowCost: true, floorPrice: '0.0001' });
    await waitFor(() => expect(form.getByRole('button', { name: 'Save' })).toBeDisabled());
    expect(form.getByText(/any amount from \$0\.0001 up \(clearance is on\)/)).toBeInTheDocument();
  });

  it('shows the red loss under a credit and a rank price that are under the cost while it is on', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    await form.findByRole('textbox', { name: 'Fixed price for VIP' });
    expect(form.queryByText(/Loss of/)).not.toBeInTheDocument();
    await user.click(form.getByRole('switch', SWITCH));
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '10');
    expect(await form.findByText('Loss of $3.50 per order')).toBeInTheDocument();
    await retype(user, form.getByRole('textbox', { name: 'Fixed price for VIP' }), '12.5');
    expect(await form.findByText('Loss of $1.00 per order')).toBeInTheDocument();
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '13.5');
    expect(form.queryByText('Loss of $3.50 per order')).not.toBeInTheDocument();
  });

  it('shows no loss line while it is off: the server refuses a price under the cost instead', async () => {
    const user = userEvent.setup();
    const form = await openPricing();
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '10');
    expect(form.queryByText(/Loss of/)).not.toBeInTheDocument();
  });

  it('saves the switch first and then the price, so a credit under the cost is taken in the same Save', async () => {
    const user = userEvent.setup();
    const requests = recordRequests();
    const form = await openPricing();
    await user.click(form.getByRole('switch', SWITCH));
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '10');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Price updated')).toBeInTheDocument();
    expect(patchBodies(requests)).toEqual([{ allowBelowCost: true }, { basePrice: '10.0000' }]);
    expect(await getService(AT_T)).toMatchObject({
      allowBelowCost: true,
      basePrice: '10.0000',
      belowFloor: false,
    });
    expect(screen.queryByText(/It is still under the cost/)).not.toBeInTheDocument();
  });

  it('turns off with a save, and the server raises the credit that was under the cost to the cost', async () => {
    const user = userEvent.setup();
    (await servicesStore()).services.patch(AT_T, { allowBelowCost: true, price: 5 });
    const form = await openPricing();
    expect(form.getByRole('switch', SWITCH)).toHaveAttribute('aria-checked', 'true');
    expect(form.getByRole('textbox', { name: 'Credit' })).toHaveValue('5.00');
    await user.click(form.getByRole('switch', SWITCH));
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Selling below the cost stopped')).toBeInTheDocument();
    expect(await getService(AT_T)).toMatchObject({ allowBelowCost: false, basePrice: '13.5000' });
    await waitFor(() => expect(form.getByRole('textbox', { name: 'Credit' })).toHaveValue('13.50'));
    expect(form.queryByText(/Loss of/)).not.toBeInTheDocument();
  });

  it('asks to save the switch on its own when it is turned off together with a price change, and sends nothing', async () => {
    const user = userEvent.setup();
    const requests = recordRequests();
    (await servicesStore()).services.patch(AT_T, { allowBelowCost: true });
    const form = await openPricing();
    await user.click(form.getByRole('switch', SWITCH));
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '20');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(
      await form.findByText(/Save the switch on its own first, then change the prices\./),
    ).toBeInTheDocument();
    expect(patchBodies(requests)).toEqual([]);
    expect((await getService(AT_T)).allowBelowCost).toBe(true);
  });

  it('shows the rank prices the server raised once the switch is turned off, so a later save sends them', async () => {
    const user = userEvent.setup();
    const store = await servicesStore();
    const row = store.services.find(String(AT_T))!;
    store.services.patch(AT_T, {
      allowBelowCost: true,
      groupPrices: row.groupPrices.map((entry) => ({ ...entry, price: '12.0000' })),
    });
    const form = await openPricing();
    expect(await form.findByRole('textbox', { name: 'Fixed price for VIP' })).toHaveValue('12.00');
    await user.click(form.getByRole('switch', SWITCH));
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Selling below the cost stopped')).toBeInTheDocument();
    await waitFor(() =>
      expect(form.getByRole('textbox', { name: 'Fixed price for VIP' })).toHaveValue('13.50'),
    );
  });

  it('is off for a role that is not the Owner, with the title "Only an Owner can change this", and the prices still save', async () => {
    const user = userEvent.setup();
    const form = await openPricing(AT_T, 'imei', {
      permissions: ['catalog:read', 'catalog:update', 'pricing:read', 'pricing:update', 'groups:read'],
    });
    const toggle = form.getByRole('switch', SWITCH);
    expect(toggle).toBeDisabled();
    expect(toggle).toHaveAttribute('title', 'Only an Owner can change this');
    await retype(user, form.getByRole('textbox', { name: 'Credit' }), '16');
    expect(form.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('is off for a role that holds every permission but not the exact *, which is the Owner', async () => {
    const form = await openPricing(AT_T, 'imei', { permissions: ['*:*'] });
    expect(form.getByRole('switch', SWITCH)).toBeDisabled();
  });

  it('shows the server’s refusal in the part and keeps the switch as it was chosen when the server says no', async () => {
    const user = userEvent.setup();
    mockServer.use(
      http.patch('*/admin/services/:id', () =>
        problem(403, 'FORBIDDEN', 'Forbidden', 'Only an Owner can allow selling below the cost.'),
      ),
    );
    const form = await openPricing();
    await user.click(form.getByRole('switch', SWITCH));
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(await form.findByText(/Only an Owner can allow selling below the cost\./)).toBeInTheDocument();
    expect(form.getByRole('switch', SWITCH)).toHaveAttribute('aria-checked', 'true');
    expect((await getService(AT_T)).allowBelowCost).toBe(false);
  });
});
