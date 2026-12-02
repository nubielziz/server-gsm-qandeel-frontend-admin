// Tests for the Add Services view of the Suppliers page (decision 046), run through the whole app against the feature's mock API: the table of the
// services that use the supplier, the form under it with the supplier fixed, the kind buttons that write kind= in the address, and the table
// reading again after a run. The form itself is tested on its own with the Add-from-supplier tests.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import { mocks, suppliersState } from '../mocks';
import { addButton, chooseWay } from '../test/addFromSupplier';
import { recordRequests } from '../test/requests';
import { openSuppliers } from '../test/suppliersPage';

setupMockApi();
vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => mockServer.use(...mocks.handlers));
afterEach(() => vi.restoreAllMocks());

const NORDIC_GSM = 1;

/** Answers the list of active shop price rules with none, so a run needs no shop choice. */
const noRules = () =>
  mockServer.use(
    http.get('*/admin/retail-price-rules', () =>
      HttpResponse.json([], { headers: { 'x-total-count': '0' } }),
    ),
  );

/** The table of the services that use a supplier, once the detail has loaded. */
async function tableOf(name: string) {
  return within(await screen.findByRole('table', { name: `Services using ${name}` }, { timeout: 10_000 }));
}

/** The four buttons that choose the kind of service the form adds. */
const kinds = () => within(screen.getByRole('group', { name: 'Kind of service' }));

/** The Supplier row of the form (a group named by its label): what sits beside the label. */
const supplierRow = () => within(screen.getByRole('group', { name: 'Supplier' }));

describe('the table', () => {
  it('lists the services that use the supplier with their role, cost and SLA', async () => {
    await openSuppliers('/suppliers?supplier=1&view=services');
    const table = await tableOf('Nordic GSM');
    expect(table.getAllByRole('row')).toHaveLength(15); // the header and 14 services
    const primary = within(table.getByText('AT&T USA Premier Unlock').closest('tr') as HTMLElement);
    expect(primary.getByText('Primary')).toBeInTheDocument();
    expect(primary.getByText('$13.50')).toBeInTheDocument();
    expect(primary.getByText('2d')).toBeInTheDocument();
    const fallback = within(table.getByText('iCloud Clean / Lost Check').closest('tr') as HTMLElement);
    expect(fallback.getByText('Fallback')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Services\s*14$/ })).toBeInTheDocument();
  });

  it('has Publish to the shop… and an Edit links… button for each service', async () => {
    await openSuppliers('/suppliers?supplier=1&view=services');
    const table = await tableOf('Nordic GSM');
    expect(screen.getByRole('button', { name: 'Publish to the shop…' })).toBeEnabled();
    const links = table.getByRole('button', { name: 'Edit links of AT&T USA Premier Unlock' });
    expect(links).toBeEnabled();
    expect(table.getAllByRole('button', { name: /^Edit links of / })).toHaveLength(14);
  });

  it('opens the links of a service in a dialog and keeps the view', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers('/suppliers?supplier=1&view=services');
    const table = await tableOf('Nordic GSM');
    await user.click(table.getByRole('button', { name: 'Edit links of AT&T USA Premier Unlock' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(app.location()).toBe('/suppliers?supplier=1&view=services');
  });

  it('says no service uses a supplier that has none, offers no Publish button, and still shows the form', async () => {
    const state = await suppliersState();
    state.links = state.links.filter(
      (link) => state.catalogue.find(link.supplierServiceId)?.supplierId !== NORDIC_GSM,
    );
    await openSuppliers('/suppliers?supplier=1&view=services');
    expect(await screen.findByText('No services use this supplier')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Services using Nordic GSM' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish to the shop…' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Add services from Nordic GSM' })).toBeInTheDocument();
    expect(await screen.findByRole('table', { name: 'Supplier groups' })).toBeInTheDocument();
  });

  it('shows the server’s error with Retry, keeps the form, and loads the table when Retry works', async () => {
    const user = userEvent.setup();
    let failing = true;
    mockServer.use(
      http.get('*/admin/suppliers/:id', () =>
        failing
          ? problem(403, 'FORBIDDEN', 'No permission', 'The detail is closed for your role.')
          : undefined,
      ),
    );
    await openSuppliers('/suppliers?supplier=1&view=services');
    expect(await screen.findByText('Could not load the services')).toBeInTheDocument();
    expect(screen.getByText('The detail is closed for your role.')).toBeInTheDocument();
    expect(await screen.findByRole('table', { name: 'Supplier groups' })).toBeInTheDocument();
    failing = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await tableOf('Nordic GSM')).toBeDefined();
  });

  it('locks Publish and Edit links for a role without the permission, saying which', async () => {
    await openSuppliers('/suppliers?supplier=1&view=services', { permissions: ['suppliers:read'] });
    const table = await tableOf('Nordic GSM');
    const publish = screen.getByRole('button', { name: 'Publish to the shop…' });
    expect(publish).toBeDisabled();
    expect(publish).toHaveAttribute('title', 'You need the storefront:create permission');
    const links = table.getByRole('button', { name: 'Edit links of AT&T USA Premier Unlock' });
    expect(links).toBeDisabled();
    expect(links).toHaveAttribute('title', 'You need the catalog:update permission');
  });
});

describe('the supplier of the form', () => {
  it('is fixed: its name where the menu was, no menu, and its groups at once', async () => {
    await openSuppliers('/suppliers?supplier=1&view=services');
    expect(await screen.findByRole('table', { name: 'Supplier groups' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Supplier' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Pick a supplier/)).not.toBeInTheDocument();
    expect(supplierRow().getByText('Nordic GSM')).toBeInTheDocument();
  });

  it('follows the strip: the form is for the supplier on it', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=3&view=services');
    expect(await screen.findByRole('heading', { name: 'Add services from Rapid IMEI' })).toBeInTheDocument();
    expect(supplierRow().getByText('Rapid IMEI')).toBeInTheDocument();
    await user.click(
      within(screen.getByRole('navigation', { name: 'Suppliers' })).getByRole('link', {
        name: 'Gulf Server Hub',
      }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Add services from Gulf Server Hub' }),
    ).toBeInTheDocument();
    expect(supplierRow().getByText('Gulf Server Hub')).toBeInTheDocument();
    expect(await tableOf('Gulf Server Hub')).toBeDefined();
  });

  it('says a switched off supplier cannot be added from, and locks Add', async () => {
    const state = await suppliersState();
    const off = state.suppliers.list().find((supplier) => supplier.name === 'Bosphorus Unlock');
    state.suppliers.patch(off?.id as number, { status: 'disabled' });
    await openSuppliers(`/suppliers?supplier=${off?.id}&view=services`);
    expect(await screen.findByText('Bosphorus Unlock (switched off)')).toBeInTheDocument();
    expect(
      await screen.findByText(/Bosphorus Unlock is switched off, so its services cannot be added/),
    ).toBeInTheDocument();
    expect(addButton()).toBeDisabled();
  });
});

describe('the kind buttons', () => {
  it('are four, IMEI pressed on an address with no kind', async () => {
    const app = await openSuppliers('/suppliers?supplier=1&view=services');
    await screen.findByRole('table', { name: 'Supplier groups' });
    const buttons = kinds().getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual([
      'IMEI Service',
      'Server Service',
      'Remote Service',
      'File Service',
    ]);
    expect(kinds().getByRole('button', { name: 'IMEI Service' })).toHaveAttribute('aria-pressed', 'true');
    expect(buttons.filter((button) => button.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
    expect(app.location()).toBe('/suppliers?supplier=1&view=services');
  });

  it('write the kind in the address and show the groups of that kind', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers('/suppliers?supplier=2&view=services');
    await screen.findByRole('heading', { name: 'Add services from Gulf Server Hub' });
    await user.click(kinds().getByRole('button', { name: 'Server Service' }));
    expect(app.location()).toBe('/suppliers?supplier=2&view=services&kind=server');
    expect(kinds().getByRole('button', { name: 'Server Service' })).toHaveAttribute('aria-pressed', 'true');
    expect(kinds().getByRole('button', { name: 'IMEI Service' })).toHaveAttribute('aria-pressed', 'false');
    const groups = within(await screen.findByRole('table', { name: 'Supplier groups' }));
    expect(groups.getByText('Credits')).toBeInTheDocument();

    await user.click(kinds().getByRole('button', { name: 'File Service' }));
    expect(app.location()).toBe('/suppliers?supplier=2&view=services&kind=file');
    expect(await screen.findByText('No File services')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Supplier groups' })).not.toBeInTheDocument();
  });

  it('start on the kind in the address, and an unknown kind is IMEI', async () => {
    await openSuppliers('/suppliers?supplier=2&view=services&kind=server');
    expect(await screen.findByRole('table', { name: 'Supplier groups' })).toBeInTheDocument();
    expect(kinds().getByRole('button', { name: 'Server Service' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('fall back to IMEI for a kind that does not exist', async () => {
    await openSuppliers('/suppliers?supplier=1&view=services&kind=nonsense');
    await screen.findByRole('table', { name: 'Supplier groups' });
    expect(kinds().getByRole('button', { name: 'IMEI Service' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('start the form again, so a pick of one kind does not cross to another', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=1&view=services');
    const groups = within(await screen.findByRole('table', { name: 'Supplier groups' }));
    await user.click(groups.getByRole('checkbox', { name: 'Select USA' }));
    expect(screen.getByText('1 group picked, 1 service to add')).toBeInTheDocument();
    await user.click(kinds().getByRole('button', { name: 'Server Service' }));
    await user.click(kinds().getByRole('button', { name: 'IMEI Service' }));
    expect(await screen.findByText('0 groups picked, 0 services to add')).toBeInTheDocument();
  });
});

describe('adding services', () => {
  it('adds a group of this supplier and reads the table again when the run is done', async () => {
    noRules();
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=1&view=services');
    const before = await tableOf('Nordic GSM');
    expect(before.queryByText('Sprint USA Premium Unlock')).not.toBeInTheDocument();
    const groups = within(await screen.findByRole('table', { name: 'Supplier groups' }));
    await user.click(groups.getByRole('checkbox', { name: 'Select USA' }));
    const requests = recordRequests();
    await user.click(addButton());

    const progress = within(await screen.findByRole('region', { name: 'Progress' }, { timeout: 15_000 }));
    expect(await progress.findByText('1 service added', {}, { timeout: 15_000 })).toBeInTheDocument();
    // The run went to this supplier, with the group that was ticked.
    const start = requests
      .sent()
      .find(
        (request) =>
          request.method === 'POST' && request.url.pathname.endsWith('/admin/suppliers/1/quick-add'),
      );
    expect(start?.body).toEqual({ scope: 'groups', groups: [{ type: 'imei', remoteGroup: 'USA' }] });
    // The table has the new service and counts it, with no reload of the page.
    const after = await tableOf('Nordic GSM');
    expect(await after.findByText('Sprint USA Premium Unlock')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Services\s*15$/ })).toBeInTheDocument();
    expect(
      requests
        .sent()
        .filter((request) => request.method === 'GET' && request.url.pathname.endsWith('/admin/suppliers/1'))
        .length,
    ).toBeGreaterThan(0);
  });

  it('adds single services of this supplier and reads the table again', async () => {
    noRules();
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=1&view=services');
    await tableOf('Nordic GSM');
    await screen.findByRole('table', { name: 'Supplier groups' });
    await chooseWay(user, 'services');
    const picker = within(
      await screen.findByRole('table', { name: 'Supplier services' }, { timeout: 10_000 }),
    );
    await user.click(
      within(picker.getByText('Telstra Australia Unlock').closest('tr') as HTMLElement).getByRole('checkbox'),
    );
    await user.click(addButton());
    const result = within(await screen.findByRole('region', { name: 'Result' }, { timeout: 15_000 }));
    expect(await result.findByText('1 service added')).toBeInTheDocument();
    const after = await tableOf('Nordic GSM');
    expect(await after.findByText('Telstra Australia Unlock')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Services\s*15$/ })).toBeInTheDocument();
  });

  it('is locked for a role without catalog:create, saying which permission', async () => {
    await openSuppliers('/suppliers?supplier=1&view=services', {
      permissions: ['suppliers:read', 'catalog:read'],
    });
    const groups = within(await screen.findByRole('table', { name: 'Supplier groups' }));
    await waitFor(() => expect(groups.getByRole('checkbox', { name: 'Select USA' })).toBeInTheDocument());
    expect(addButton()).toBeDisabled();
    expect(addButton()).toHaveAttribute('title', 'You need the catalog:create permission');
  });
});
