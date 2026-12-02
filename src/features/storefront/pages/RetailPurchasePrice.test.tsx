// Tests for the Retail Purchase part's "Shop price" section: the price form of a shop page (a typed price, the cost as the lowest price and
// the server's refusals, saved in place; an empty box means the shop sells at the cost), the red loss line while clearance is on, the read-only
// price of a service with no shop page, what a write makes stale and the permission of each control. There is no rule switch and no waiting
// price change any more (decision 047). A host stands in for the edit view. They run against the dev mock API.
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setupMockApi } from '@/test/renderApp';
import { setClearance } from '../mocks/handOver';
import { storefrontStore } from '../mocks/store';
import { openRetail, sentTo, type Requests } from '../test/retailPurchase';

setupMockApi();
vi.setConfig({ testTimeout: 30_000 });
afterEach(() => vi.restoreAllMocks());

// The seed: service 5 (AT&T) has a typed price of $25.99 and a cost of $13.50. A service and its shop page have the same id.
const ATT = 5;
const PRICE = { name: 'Shop price (USD)' };
const SAVE = { name: 'Save shop price' };

type User = ReturnType<typeof userEvent.setup>;

const priceField = () => screen.findByRole('textbox', PRICE);

async function typePrice(user: User, text: string) {
  const field = await priceField();
  await user.clear(field);
  await user.type(field, text);
  return field;
}

describe('a service with no shop page, or a role that cannot read the shop', () => {
  it('says an empty shop price sells at the cost, for a service with no shop page, and has no form', async () => {
    const requests = await openRetail({ serviceId: 16, listingId: null, cost: '13.5000' });
    expect(await screen.findByText('Empty: sold at the cost ($13.50)')).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(sentTo(requests, 'GET', '/admin/service-listings/16')).toHaveLength(0);
    expect(sentTo(requests, 'GET', '/admin/retail-price-changes')).toHaveLength(0);
  });

  it('shows the price the record carries, read-only, as typed by staff and kept for the shop', async () => {
    await openRetail({ serviceId: 16, listingId: null, retailPrice: '25.9900', retailPriceSource: 'manual' });
    expect(await screen.findByText('$25.99')).toBeInTheDocument();
    expect(screen.getByText('Typed by staff')).toBeInTheDocument();
    expect(screen.getByText('It is kept when the service goes on the shop.')).toBeInTheDocument();
    expect(screen.queryByText(/sold at the cost/)).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });
});

describe('the price form', () => {
  it('shows a typed price with the cost as the limit, the figures and no cursor in the field', async () => {
    await openRetail();
    const field = await priceField();
    expect(field).toHaveValue('25.99');
    expect(field).not.toHaveFocus();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.queryByText('Follow the pricing rule')).not.toBeInTheDocument();
    expect(
      screen.getByText(
        /^Before VAT\. A typed price stays until you change it\. Any amount from the cost, \$13\.50, up; a price under the cost is refused\./,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('B2B base price')).toBeInTheDocument();
    expect(screen.getByText('Supplier cost')).toBeInTheDocument();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    expect(screen.getByText('No unsaved changes')).toBeInTheDocument();
  });

  it('says in the empty box that the shop then sells at the cost', async () => {
    (await storefrontStore()).retail.delete(ATT);
    await openRetail();
    const field = await priceField();
    expect(field).toHaveValue('');
    expect(field).toHaveAttribute('placeholder', 'Empty: sold at the cost ($13.50)');
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
  });

  it('keeps each section to itself: the price form has its own button, apart from the shop page’s', async () => {
    await openRetail();
    await priceField();
    expect(screen.getByRole('button', SAVE).closest('form')).not.toBe(
      screen.getByRole('button', { name: 'Save shop page' }).closest('form'),
    );
  });

  it('reports unsaved changes, sends only the typed price and shows the stored price afterwards', async () => {
    const user = userEvent.setup();
    const requests = await openRetail();
    const field = await typePrice(user, '30');
    expect(await screen.findByText('Unsaved changes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', SAVE));
    expect(await screen.findByText('Price saved')).toBeInTheDocument();
    expect(await screen.findByText('Shop price saved')).toBeInTheDocument();
    expect(sentTo(requests, 'PATCH', '/admin/service-listings/5').map((sent) => sent.body)).toEqual([
      { retailPrice: '30.0000' },
    ]);
    await waitFor(() => expect(field).toHaveValue('30.00'));
    expect(await screen.findByText('No unsaved changes')).toBeInTheDocument();
  });

  it('shows the server’s refusal under the price and sends nothing more', async () => {
    const user = userEvent.setup();
    await openRetail();
    const field = await typePrice(user, '1');
    await user.click(screen.getByRole('button', SAVE));
    expect(await screen.findByText('Below the cost of $13.50. Enter the cost or more.')).toBeInTheDocument();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('Shop price saved')).not.toBeInTheDocument();
  });

  it('says nothing was saved when the typed price is the stored one, and shows the stored text again', async () => {
    const user = userEvent.setup();
    const requests = await openRetail();
    const field = await typePrice(user, '25.990');
    expect(await screen.findByText('Unsaved changes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', SAVE));
    expect(await screen.findByText('Nothing changed')).toBeInTheDocument();
    expect(sentTo(requests, 'PATCH', '/admin/service-listings/5')).toHaveLength(0);
    // No "Saved", and the form is clean again: the editor would not ask about it when another part opens.
    expect(screen.queryByText('Shop price saved')).not.toBeInTheDocument();
    await waitFor(() => expect(field).toHaveValue('25.99'));
    expect(await screen.findByText('No unsaved changes')).toBeInTheDocument();
  });

  it('asks for a price above zero before it sends anything', async () => {
    const user = userEvent.setup();
    const requests = await openRetail();
    const field = await priceField();
    await user.clear(field);
    await user.type(field, '0');
    await user.click(screen.getByRole('button', SAVE));
    expect(await screen.findByText('Enter a price greater than zero.')).toBeInTheDocument();
    expect(sentTo(requests, 'PATCH', '/admin/service-listings/5')).toHaveLength(0);
  });

  it('removes the typed price when the box is emptied: null is sent and the shop sells at the cost again', async () => {
    const user = userEvent.setup();
    const requests = await openRetail();
    const field = await priceField();
    await user.clear(field);
    await user.click(screen.getByRole('button', SAVE));
    expect(await screen.findByText(/is now sold at the cost on the storefront\./)).toBeInTheDocument();
    expect(sentTo(requests, 'PATCH', '/admin/service-listings/5')[0]?.body).toEqual({ retailPrice: null });
  });

  it('keeps the controls off without storefront:update and pricing:update, naming what is missing', async () => {
    await openRetail({}, ['storefront:read']);
    expect(await priceField()).toBeDisabled();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    expect(
      screen.getAllByTitle('You need the storefront:update and pricing:update permission').length,
    ).toBeGreaterThan(0);
  });

  it('keeps the controls off for a locked shop page, and says why in the first section', async () => {
    await openRetail({ serviceId: 11, listingId: 11 });
    expect(await priceField()).toBeDisabled();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    expect(screen.getAllByText(/^High risk: removal services attract stolen devices/).length).toBeGreaterThan(
      0,
    );
  });
});

describe('clearance: selling below the cost', () => {
  it('shows a red loss line for a price under the cost while the service allows it, and the hint says so', async () => {
    const user = userEvent.setup();
    await openRetail({ allowBelowCost: true, cost: '13.5000' });
    await typePrice(user, '10');
    expect(await screen.findByText('Loss of $3.50 per order')).toBeInTheDocument();
    expect(screen.getByText(/Selling below the cost is allowed for this service/)).toBeInTheDocument();
    expect(screen.queryByText(/a price under the cost is refused/)).not.toBeInTheDocument();
  });

  it('shows no loss line at the cost, over it, or while the box is empty', async () => {
    const user = userEvent.setup();
    await openRetail({ allowBelowCost: true });
    const field = await typePrice(user, '13.50');
    expect(screen.queryByText(/Loss of/)).not.toBeInTheDocument();
    await user.clear(field);
    expect(screen.queryByText(/Loss of/)).not.toBeInTheDocument();
  });

  it('shows no loss line while clearance is off: the server refuses the price instead', async () => {
    const user = userEvent.setup();
    await openRetail();
    await typePrice(user, '10');
    expect(screen.queryByText(/Loss of/)).not.toBeInTheDocument();
  });

  it('saves a price under the cost when the server allows it', async () => {
    const user = userEvent.setup();
    await setClearance(ATT, true);
    const requests = await openRetail({ allowBelowCost: true });
    await typePrice(user, '10');
    await user.click(screen.getByRole('button', SAVE));
    expect(await screen.findByText('Price saved')).toBeInTheDocument();
    expect(sentTo(requests, 'PATCH', '/admin/service-listings/5').map((sent) => sent.body)).toEqual([
      { retailPrice: '10.0000' },
    ]);
  });
});

describe('what a write makes stale', () => {
  /** How many times the service's own record was read. */
  const recordReads = (requests: Requests, serviceId: number) =>
    sentTo(requests, 'GET', `/admin/services/${serviceId}`).length;

  it('reads the service record again after a typed shop price, so the editor does not show the old group prices', async () => {
    const user = userEvent.setup();
    const requests = await openRetail({ withRecord: true });
    await screen.findByText(/^Record of /);
    expect(recordReads(requests, ATT)).toBe(1);
    await typePrice(user, '30');
    await user.click(screen.getByRole('button', SAVE));
    expect(await screen.findByText('Price saved')).toBeInTheDocument();
    await waitFor(() => expect(recordReads(requests, ATT)).toBeGreaterThan(1));
  });
});
