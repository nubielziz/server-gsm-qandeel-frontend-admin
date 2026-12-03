// Tests for the two add views of the Suppliers page (decisions 046 and 047), run through the whole app against the feature's mock API: +Add Services
// (single services) and +Add Group (whole groups), each with its heading, the supplier and the way fixed, the kind buttons that write kind= in the address,
// the toasts of a run, the services the mock puts on the shop by itself, and what is gone (the table of the services the supplier feeds, its Publish and
// Edit links buttons). The form itself is tested on its own with the Add-from-supplier tests.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { setupMockApi } from '@/test/renderApp';
import { mocks, suppliersState } from '../mocks';
import { addButton } from '../test/addFromSupplier';
import { recordRequests } from '../test/requests';
import { openSuppliers, toasts } from '../test/suppliersPage';

setupMockApi();
vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => mockServer.use(...mocks.handlers));
afterEach(() => vi.restoreAllMocks());

/** The two views: the address, the words of the heading and the table that holds what the way picks from. */
const VIEWS = [
  { view: 'services', link: 'Add Services', heading: 'Add services from', table: 'Supplier services' },
  { view: 'groups', link: 'Add Group', heading: 'Add groups from', table: 'Supplier groups' },
] as const;

/** The four buttons that choose the kind of service the form adds. */
const kinds = () => within(screen.getByRole('group', { name: 'Kind of service' }));

/** The Supplier row of the form (a group named by its label): what sits beside the label. */
const supplierRow = () => within(screen.getByRole('group', { name: 'Supplier' }));

describe.each(VIEWS)('the $link view', ({ view, heading, table }) => {
  const at = (id: number, extra = '') => `/suppliers?supplier=${id}&view=${view}${extra}`;

  it('has the heading, the supplier fixed on the form, no Add switch and its own table', async () => {
    await openSuppliers(at(1));
    expect(await screen.findByRole('heading', { name: `${heading} Nordic GSM` })).toBeInTheDocument();
    expect(await screen.findByRole('table', { name: table }, { timeout: 10_000 })).toBeInTheDocument();
    // The supplier is fixed: its name where the menu was; the way is fixed too: the Add: Whole groups | Single services row is not drawn.
    expect(screen.queryByRole('combobox', { name: 'Supplier' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Pick a supplier/)).not.toBeInTheDocument();
    expect(supplierRow().getByText('Nordic GSM')).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Add' })).not.toBeInTheDocument();
    // The other way's table is not there.
    const other = VIEWS.find((candidate) => candidate.view !== view)!;
    expect(screen.queryByRole('table', { name: other.table })).not.toBeInTheDocument();
  });

  it('has no table of the services the supplier feeds, no Publish button and no Edit links buttons', async () => {
    const requests = recordRequests();
    await openSuppliers(at(1));
    await screen.findByRole('table', { name: table }, { timeout: 10_000 });
    expect(screen.queryByRole('table', { name: 'Services using Nordic GSM' })).not.toBeInTheDocument();
    expect(screen.queryByText('No services use this supplier')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish to the shop…' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit links of / })).not.toBeInTheDocument();
    expect(requests.sent().filter((request) => request.url.pathname.endsWith('/admin/publish-runs'))).toEqual(
      [],
    );
  });

  it('follows the strip: the form is for the supplier on it', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers(at(3));
    expect(await screen.findByRole('heading', { name: `${heading} Rapid IMEI` })).toBeInTheDocument();
    expect(supplierRow().getByText('Rapid IMEI')).toBeInTheDocument();
    await user.click(
      within(screen.getByRole('navigation', { name: 'Suppliers' })).getByRole('link', {
        name: 'Gulf Server Hub',
      }),
    );
    expect(await screen.findByRole('heading', { name: `${heading} Gulf Server Hub` })).toBeInTheDocument();
    expect(supplierRow().getByText('Gulf Server Hub')).toBeInTheDocument();
    // The strip keeps the view it was on.
    expect(app.location()).toBe(at(2));
  });

  it('says a switched off supplier cannot be added from, and locks Add', async () => {
    const state = await suppliersState();
    const off = state.suppliers.list().find((supplier) => supplier.name === 'Bosphorus Unlock');
    state.suppliers.patch(off?.id as number, { status: 'disabled' });
    await openSuppliers(at(off?.id as number));
    expect(await screen.findByText('Bosphorus Unlock (switched off)')).toBeInTheDocument();
    expect(
      await screen.findByText(/Bosphorus Unlock is switched off, so its services cannot be added/),
    ).toBeInTheDocument();
    expect(addButton()).toBeDisabled();
  });

  it('is locked for a role without catalog:create, saying which permission', async () => {
    await openSuppliers(at(1), { permissions: ['suppliers:read', 'catalog:read'] });
    await screen.findByRole('table', { name: table }, { timeout: 10_000 });
    expect(addButton()).toBeDisabled();
    expect(addButton()).toHaveAttribute('title', 'You need the catalog:create permission');
  });
});

describe.each(VIEWS)('the kind buttons of the $link view', ({ view, table }) => {
  const at = (id: number, extra = '') => `/suppliers?supplier=${id}&view=${view}${extra}`;

  it('are four, IMEI pressed on an address with no kind', async () => {
    const app = await openSuppliers(at(1));
    await screen.findByRole('table', { name: table }, { timeout: 10_000 });
    const buttons = kinds().getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual([
      'IMEI Service',
      'Server Service',
      'Remote Service',
      'File Service',
    ]);
    expect(kinds().getByRole('button', { name: 'IMEI Service' })).toHaveAttribute('aria-pressed', 'true');
    expect(buttons.filter((button) => button.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
    expect(app.location()).toBe(at(1));
  });

  it('write the kind in the address, keep the view, and show what is of that kind', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers(at(2));
    // Gulf Server Hub lists no IMEI service: its page opens on the empty state of the kind, and the Server kind has the table.
    expect(await screen.findByText('No IMEI services')).toBeInTheDocument();
    await user.click(kinds().getByRole('button', { name: 'Server Service' }));
    expect(app.location()).toBe(at(2, '&kind=server'));
    expect(kinds().getByRole('button', { name: 'Server Service' })).toHaveAttribute('aria-pressed', 'true');
    expect(kinds().getByRole('button', { name: 'IMEI Service' })).toHaveAttribute('aria-pressed', 'false');
    expect(await screen.findByRole('table', { name: table }, { timeout: 10_000 })).toBeInTheDocument();

    await user.click(kinds().getByRole('button', { name: 'File Service' }));
    expect(app.location()).toBe(at(2, '&kind=file'));
    expect(await screen.findByText('No File services')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: table })).not.toBeInTheDocument();
  });

  it('start on the kind in the address, and an unknown kind is IMEI', async () => {
    await openSuppliers(at(2, '&kind=server'));
    expect(await screen.findByRole('table', { name: table }, { timeout: 10_000 })).toBeInTheDocument();
    expect(kinds().getByRole('button', { name: 'Server Service' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('fall back to IMEI for a kind that does not exist', async () => {
    await openSuppliers(at(1, '&kind=nonsense'));
    await screen.findByRole('table', { name: table }, { timeout: 10_000 });
    expect(kinds().getByRole('button', { name: 'IMEI Service' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('fall back to IMEI for rent, which a supplier has no kind of, and never offer a Rent button', async () => {
    await openSuppliers(at(1, '&kind=rent'));
    await screen.findByRole('table', { name: table }, { timeout: 10_000 });
    expect(kinds().getByRole('button', { name: 'IMEI Service' })).toHaveAttribute('aria-pressed', 'true');
    expect(kinds().queryByRole('button', { name: 'Rent Service' })).not.toBeInTheDocument();
  });

  it('leave out the kinds staff hid on Settings > Shop', async () => {
    mockServer.use(
      http.get('*/admin/settings', () => HttpResponse.json({ hiddenServiceTypes: ['remote', 'rent'] })),
    );
    await openSuppliers(at(1));
    await screen.findByRole('table', { name: table }, { timeout: 10_000 });
    await waitFor(() =>
      expect(
        kinds()
          .getAllByRole('button')
          .map((button) => button.textContent),
      ).toEqual(['IMEI Service', 'Server Service', 'File Service']),
    );
  });
});

describe('adding groups', () => {
  it('starts a run for the picked group and says so in toasts', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=1&view=groups');
    const groups = within(await screen.findByRole('table', { name: 'Supplier groups' }, { timeout: 10_000 }));
    await user.click(groups.getByRole('checkbox', { name: 'Select USA' }));
    expect(screen.getByText('1 group picked, 1 service to add')).toBeInTheDocument();
    const requests = recordRequests();
    await user.click(addButton());

    expect(await toasts().findByText('Adding 1 service in the background')).toBeInTheDocument();
    expect(await toasts().findByText('1 service added', {}, { timeout: 15_000 })).toBeInTheDocument();
    const start = requests
      .sent()
      .find(
        (request) =>
          request.method === 'POST' && request.url.pathname.endsWith('/admin/suppliers/1/quick-add'),
      );
    // The run went to this supplier, with the group that was ticked and no publish key.
    expect(start?.body).toEqual({ scope: 'groups', groups: [{ type: 'imei', remoteGroup: 'USA' }] });
    // No Progress section: the toasts say it.
    expect(screen.queryByRole('region', { name: 'Progress' })).not.toBeInTheDocument();
  });
});

describe('adding single services', () => {
  it('adds the picked service and says so in a toast', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=1&view=services');
    const picker = within(
      await screen.findByRole('table', { name: 'Supplier services' }, { timeout: 10_000 }),
    );
    await user.click(
      within(picker.getByText('Telstra Australia Unlock').closest('tr') as HTMLElement).getByRole('checkbox'),
    );
    await user.click(addButton());
    expect(await toasts().findByText('1 service imported', {}, { timeout: 15_000 })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Result' })).not.toBeInTheDocument();
  });
});
