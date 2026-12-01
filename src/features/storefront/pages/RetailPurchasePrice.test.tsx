// Tests for the Retail Purchase part's "Shop price" section: the price form of a shop page (follow the rule as a Yes | No switch, or type a price;
// the cost as the lowest price and refusals; saved in place), the read-only price of a service with no shop page, the waiting price change with Apply and
// Keep, what a write makes stale and the permission of each control. A host stands in for the edit view. They run against the dev mock API.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setupMockApi } from '@/test/renderApp';
import { openRetail, proposalReads, sentTo, type Requests } from '../test/retailPurchase';

setupMockApi();
vi.setConfig({ testTimeout: 30_000 });
afterEach(() => vi.restoreAllMocks());

// The seed: service 5 (AT&T) has a typed price of $25.99; service 6 follows a rule and has a proposal that waits ($19.99 to $24.99);
// service 8 has a proposal with no new price (its cost is gone). A service and its shop page have the same id.
const ATT = 5;
const RULE_PRICED = 6;
const NO_COST = 8;
const PRICE = { name: 'Shop price (USD)' };
const FOLLOW = { name: 'Follow the pricing rule' };
const SAVE = { name: 'Save shop price' };
const PROPOSAL = { name: 'Waiting price change' };

type User = ReturnType<typeof userEvent.setup>;

const priceField = () => screen.findByRole('textbox', PRICE);

async function typePrice(user: User, text: string) {
  const field = await priceField();
  await user.clear(field);
  await user.type(field, text);
  return field;
}

describe('a service with no shop page, or a role that cannot read the shop', () => {
  it('says None for a service with no shop page and no shop price, and has no form', async () => {
    const requests = await openRetail({ serviceId: 16, listingId: null });
    expect(await screen.findByText('None')).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(sentTo(requests, 'GET', '/admin/service-listings/16')).toHaveLength(0);
    // With pricing:read the part still looks for a proposal of the service, and finds none.
    await waitFor(() => expect(proposalReads(requests, 16)).toHaveLength(1));
    expect(screen.queryByRole('group', PROPOSAL)).not.toBeInTheDocument();
  });

  it('shows the price the record carries, read-only, with how it was set and that it is kept for the shop', async () => {
    await openRetail({ serviceId: 16, listingId: null, retailPrice: '25.9900', retailPriceSource: 'manual' });
    expect(await screen.findByText('$25.99')).toBeInTheDocument();
    expect(screen.getByText('Typed by staff')).toBeInTheDocument();
    expect(screen.getByText('It is kept when the service goes on the shop.')).toBeInTheDocument();
    expect(screen.queryByText('None')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('says Set by a pricing rule for a price a rule wrote', async () => {
    await openRetail({ serviceId: 16, listingId: null, retailPrice: '19.9900', retailPriceSource: 'rule' });
    expect(await screen.findByText('$19.99')).toBeInTheDocument();
    expect(screen.getByText('Set by a pricing rule')).toBeInTheDocument();
    expect(screen.queryByText('Typed by staff')).not.toBeInTheDocument();
  });

  it('shows the waiting proposal of a service that has no shop page', async () => {
    await openRetail({ serviceId: RULE_PRICED, listingId: null });
    const proposal = within(await screen.findByRole('group', PROPOSAL));
    expect(proposal.getByText('$24.99')).toBeInTheDocument();
    expect(screen.getByText('None')).toBeInTheDocument();
  });
});

describe('the price form', () => {
  it('shows a typed price with the cost as the limit, the figures and no cursor in the field', async () => {
    await openRetail();
    const field = await priceField();
    expect(field).toHaveValue('25.99');
    expect(field).not.toHaveFocus();
    expect(screen.getByRole('switch', FOLLOW)).toHaveAttribute('aria-checked', 'false');
    expect(
      screen.getByText(
        /^Before VAT\. Any amount from the cost, \$13\.50, up; a price under the cost is refused\./,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('B2B base price')).toBeInTheDocument();
    expect(screen.getByText('Supplier cost')).toBeInTheDocument();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    expect(screen.getByText('No unsaved changes')).toBeInTheDocument();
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
    await user.click(screen.getByRole('button', SAVE));
    expect(await screen.findByText('Enter a price greater than zero.')).toBeInTheDocument();
    expect(sentTo(requests, 'PATCH', '/admin/service-listings/5')).toHaveLength(0);
  });

  it('follows the rule by sending the rule and no price, and the price now shows in place of the box', async () => {
    const user = userEvent.setup();
    const requests = await openRetail();
    await user.click(await screen.findByRole('switch', FOLLOW));
    expect(screen.getByRole('switch', FOLLOW)).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByRole('textbox', PRICE)).not.toBeInTheDocument();
    expect(screen.getByText('Shop price now')).toBeInTheDocument();
    expect(await screen.findByText('Unsaved changes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', SAVE));
    expect(await screen.findByText('Price follows the rule')).toBeInTheDocument();
    expect(sentTo(requests, 'PATCH', '/admin/service-listings/5').map((sent) => sent.body)).toEqual([
      { retailPricing: 'rule' },
    ]);
  });

  it('goes back to the stored mode, with nothing to save, when the switch is flipped twice', async () => {
    const user = userEvent.setup();
    await openRetail();
    const toggle = await screen.findByRole('switch', FOLLOW);
    await user.click(toggle);
    await user.click(toggle);
    expect(await priceField()).toHaveValue('25.99');
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    expect(await screen.findByText('No unsaved changes')).toBeInTheDocument();
  });

  it('keeps the controls off without storefront:update and pricing:update, naming what is missing', async () => {
    await openRetail({}, ['storefront:read']);
    expect(await priceField()).toBeDisabled();
    expect(screen.getByRole('switch', FOLLOW)).toBeDisabled();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    expect(
      screen.getAllByTitle('You need the storefront:update and pricing:update permission').length,
    ).toBeGreaterThan(0);
  });

  it('keeps the controls off for a locked shop page, and says why in the first section', async () => {
    await openRetail({ serviceId: 11, listingId: 11 });
    expect(await screen.findByRole('switch', FOLLOW)).toBeDisabled();
    expect(screen.getByRole('button', SAVE)).toBeDisabled();
    expect(screen.getAllByText(/^High risk: removal services attract stolen devices/).length).toBeGreaterThan(
      0,
    );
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

  it('reads the service record again after the price is set to follow the rule', async () => {
    const user = userEvent.setup();
    const requests = await openRetail({ withRecord: true });
    await screen.findByText(/^Record of /);
    await user.click(await screen.findByRole('switch', FOLLOW));
    await user.click(screen.getByRole('button', SAVE));
    expect(await screen.findByText('Price follows the rule')).toBeInTheDocument();
    await waitFor(() => expect(recordReads(requests, ATT)).toBeGreaterThan(1));
  });

  it('reads the service record again after a proposal is decided, and never sends the service with the decision', async () => {
    const user = userEvent.setup();
    const requests = await openRetail({ serviceId: RULE_PRICED, listingId: RULE_PRICED, withRecord: true });
    await screen.findByText(/^Record of /);
    expect(recordReads(requests, RULE_PRICED)).toBe(1);
    const proposal = within(await screen.findByRole('group', PROPOSAL));
    await user.click(proposal.getByRole('button', { name: 'Keep the current price' }));
    await waitFor(() => expect(recordReads(requests, RULE_PRICED)).toBeGreaterThan(1));
    expect(sentTo(requests, 'POST', '/admin/retail-price-changes/resolve').map((sent) => sent.body)).toEqual([
      { action: 'keep', ids: [7] },
    ]);
  });
});

describe('the waiting price change', () => {
  it('shows the server’s figures and words for a proposal that waits, in a section of its own', async () => {
    await openRetail({ serviceId: RULE_PRICED, listingId: RULE_PRICED });
    const proposal = within(await screen.findByRole('group', PROPOSAL));
    expect(screen.getByRole('heading', { name: 'Waiting price change' })).toBeInTheDocument();
    expect(proposal.getByText('Waiting for approval')).toBeInTheDocument();
    expect(proposal.getByRole('img', { name: 'Waiting for approval' })).toBeInTheDocument();
    expect(proposal.getByText('$19.99')).toBeInTheDocument();
    expect(proposal.getByText('$24.99')).toBeInTheDocument();
    expect(proposal.getByText('$9.80 to $15.10')).toBeInTheDocument();
    expect(proposal.getByText('Carrier unlock +20% +$0.50, up to 5 cents')).toBeInTheDocument();
    expect(proposal.getByText('The cost moved more than the rule allows by itself.')).toBeInTheDocument();
    expect(proposal.getByRole('button', { name: 'Apply the new price' })).toBeEnabled();
    expect(proposal.getByRole('button', { name: 'Keep the current price' })).toBeEnabled();
  });

  it('asks the server only for the waiting proposals of this service', async () => {
    const requests = await openRetail({ serviceId: RULE_PRICED, listingId: RULE_PRICED });
    await screen.findByRole('group', PROPOSAL);
    const [read] = proposalReads(requests, RULE_PRICED);
    expect(read?.url.searchParams.get('waiting')).toBe('true');
  });

  it('applies the new price with what staff saw, and the proposal and the price move on', async () => {
    const user = userEvent.setup();
    const requests = await openRetail({ serviceId: RULE_PRICED, listingId: RULE_PRICED });
    const proposal = within(await screen.findByRole('group', PROPOSAL));
    await user.click(proposal.getByRole('button', { name: 'Apply the new price' }));
    expect(await screen.findByText('Price changes resolved')).toBeInTheDocument();
    expect(sentTo(requests, 'POST', '/admin/retail-price-changes/resolve').map((sent) => sent.body)).toEqual([
      { action: 'apply', ids: [7], seen: [{ id: 7, newPrice: '24.9900' }] },
    ]);
    await waitFor(() => expect(screen.queryByRole('group', PROPOSAL)).not.toBeInTheDocument());
    // The shop page is read again, so the form shows what the server now holds.
    await waitFor(() =>
      expect(sentTo(requests, 'GET', '/admin/service-listings/6').length).toBeGreaterThan(1),
    );
  });

  it('keeps the current price as a typed price, and the form follows', async () => {
    const user = userEvent.setup();
    const requests = await openRetail({ serviceId: RULE_PRICED, listingId: RULE_PRICED });
    const proposal = within(await screen.findByRole('group', PROPOSAL));
    expect(await screen.findByRole('switch', FOLLOW)).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByRole('textbox', PRICE)).not.toBeInTheDocument();
    await user.click(proposal.getByRole('button', { name: 'Keep the current price' }));
    await waitFor(() => expect(screen.queryByRole('group', PROPOSAL)).not.toBeInTheDocument());
    expect(sentTo(requests, 'POST', '/admin/retail-price-changes/resolve').map((sent) => sent.body)).toEqual([
      { action: 'keep', ids: [7] },
    ]);
    expect(await priceField()).toHaveValue('19.99');
    expect(screen.getByRole('switch', FOLLOW)).toHaveAttribute('aria-checked', 'false');
  });

  it('cannot apply a proposal that has no new price, and can keep the price', async () => {
    await openRetail({ serviceId: NO_COST, listingId: NO_COST });
    const proposal = within(await screen.findByRole('group', PROPOSAL));
    expect(proposal.getByText('None')).toBeInTheDocument();
    expect(proposal.getByText('The service has no cost now.')).toBeInTheDocument();
    expect(proposal.getByRole('button', { name: 'Apply the new price' })).toBeDisabled();
    expect(proposal.getByRole('button', { name: 'Keep the current price' })).toBeEnabled();
    expect(screen.getByTitle('There is no new price to apply')).toBeInTheDocument();
  });

  it('keeps Apply and Keep off without pricing:update, naming the permission', async () => {
    await openRetail({ serviceId: RULE_PRICED, listingId: RULE_PRICED }, [
      'storefront:read',
      'storefront:update',
      'pricing:read',
    ]);
    const proposal = within(await screen.findByRole('group', PROPOSAL));
    expect(proposal.getByRole('button', { name: 'Apply the new price' })).toBeDisabled();
    expect(proposal.getByRole('button', { name: 'Keep the current price' })).toBeDisabled();
    expect(screen.getAllByTitle('You need the pricing:update permission').length).toBeGreaterThan(1);
  });

  it('is not shown, and not asked for, without pricing:read', async () => {
    const requests = await openRetail({ serviceId: RULE_PRICED, listingId: RULE_PRICED }, [
      'storefront:read',
      'storefront:update',
      'pricing:update',
    ]);
    expect(await screen.findByRole('switch', FOLLOW)).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByRole('group', PROPOSAL)).not.toBeInTheDocument();
    expect(proposalReads(requests, RULE_PRICED)).toHaveLength(0);
  });
});
