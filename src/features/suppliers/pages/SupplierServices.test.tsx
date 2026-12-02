// Tests for the Add Services view of the Suppliers page, run through the whole app against the feature's mock API: the Services table (its
// rows, its empty and failed states), "Edit links…" (move, remove and add suppliers in a service's chain), "Publish to the shop…", and the
// kind of service and the fixed supplier of the form under the table.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import { recordRequests } from '../test/requests';
import { mocks, suppliersState } from '../mocks';
import { openSuppliers, toasts } from '../test/suppliersPage';

setupMockApi();
vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => mockServer.use(...mocks.handlers));
afterEach(() => vi.restoreAllMocks());

type User = ReturnType<typeof userEvent.setup>;

/** The Add Services view of a supplier: the page's section of that name (the supplier block, the table and the form). */
async function servicesView() {
  return within(await screen.findByRole('region', { name: 'Add Services' }, { timeout: 10_000 }));
}

/** The row of the Services table that holds a service name. */
async function serviceRow(view: ReturnType<typeof within>, supplier: string, name: string) {
  const table = within(await view.findByRole('table', { name: `Services using ${supplier}` }));
  return within(table.getByText(name).closest('tr') as HTMLElement);
}

async function openLinks(user: User, view: ReturnType<typeof within>, supplier: string, service: string) {
  await user.click(
    (await serviceRow(view, supplier, service)).getByRole('button', { name: `Edit links of ${service}` }),
  );
  return within(await screen.findByRole('dialog', { name: `Supplier links for ${service}` }));
}

describe('edit links', () => {
  it('shows the chain of the service, and moving the fallback up makes it the primary', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=3&view=services');
    const view = await servicesView();
    expect(
      (await serviceRow(view, 'Rapid IMEI', 'iCloud Clean / Lost Check')).getByText('Primary'),
    ).toBeInTheDocument();

    const dialog = await openLinks(user, view, 'Rapid IMEI', 'iCloud Clean / Lost Check');
    const chain = within(dialog.getByRole('list', { name: 'Suppliers in order' }));
    const items = chain.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('PrimaryRapid IMEIiCloud Clean / Lost Check');
    expect(items[1]).toHaveTextContent('FallbackNordic GSM');
    expect(chain.getByRole('button', { name: 'Move Rapid IMEI up' })).toBeDisabled();
    expect(chain.getByRole('button', { name: 'Move Nordic GSM down' })).toBeDisabled();

    await user.click(chain.getByRole('button', { name: 'Move Nordic GSM up' }));
    expect(chain.getAllByRole('listitem')[0]).toHaveTextContent('PrimaryNordic GSM');
    await user.click(dialog.getByRole('button', { name: 'Save links' }));

    expect(await toasts().findByText('Supplier links updated')).toBeInTheDocument();
    expect(
      toasts().getByText('iCloud Clean / Lost Check now uses 2 suppliers, in order.'),
    ).toBeInTheDocument();
    // Rapid IMEI is the fallback of that service now.
    await waitFor(async () =>
      expect(
        (await serviceRow(view, 'Rapid IMEI', 'iCloud Clean / Lost Check')).getByText('Fallback'),
      ).toBeInTheDocument(),
    );
  });

  it('removes a supplier, adds another one with the service picked at it, and sends the chain in order', async () => {
    const user = userEvent.setup();
    let sent: unknown;
    mockServer.use(
      // A clone, so the body is still there for the mock route this handler passes the request on to.
      http.put('*/admin/services/:id/supplier-links', async ({ request }) => {
        sent = await request.clone().json();
        return undefined;
      }),
    );
    await openSuppliers('/suppliers?supplier=3&view=services');
    const view = await servicesView();
    const dialog = await openLinks(user, view, 'Rapid IMEI', 'iCloud Clean / Lost Check');

    await user.click(dialog.getByRole('button', { name: 'Remove Nordic GSM' }));
    expect(
      within(dialog.getByRole('list', { name: 'Suppliers in order' })).queryByText('Nordic GSM'),
    ).not.toBeInTheDocument();
    // A supplier already in the chain is not offered again; a new one needs its service picked.
    const add = dialog.getByLabelText('Add a supplier');
    expect(within(add).queryByRole('option', { name: 'Rapid IMEI' })).not.toBeInTheDocument();
    await user.selectOptions(add, 'Gulf Server Hub');
    await user.click(dialog.getByRole('button', { name: 'Save links' }));
    expect(
      await dialog.findByText('Choose the service at Gulf Server Hub for the supplier you added.'),
    ).toBeInTheDocument();

    const picker = await dialog.findByLabelText('Service at Gulf Server Hub');
    await waitFor(() => expect(within(picker).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(picker, within(picker).getByRole('option', { name: /^Octoplus Credits x25/ }));
    expect(dialog.getAllByRole('listitem')[1]).toHaveTextContent(
      'FallbackGulf Server HubOctoplus Credits x25',
    );
    await user.click(dialog.getByRole('button', { name: 'Save links' }));

    expect(await toasts().findByText('Supplier links updated')).toBeInTheDocument();
    expect(sent).toMatchObject({ links: [{ priority: 1 }, { priority: 2 }] });
    const state = await suppliersState();
    const chain = state.links.filter((link) => link.serviceId === 1);
    expect(chain.map((link) => state.catalogue.find(link.supplierServiceId)?.supplierId)).toEqual([3, 2]);
  });

  it('says nothing changed when the chain is the same, and unlinks a service when every supplier is removed', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=3&view=services');
    const view = await servicesView();
    const dialog = await openLinks(user, view, 'Rapid IMEI', 'Blacklist Status (GSMA)');
    await user.click(dialog.getByRole('button', { name: 'Save links' }));
    expect(await toasts().findByText('Nothing changed')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /Supplier links for/ })).not.toBeInTheDocument(),
    );

    const again = await openLinks(user, view, 'Rapid IMEI', 'Blacklist Status (GSMA)');
    await user.click(again.getByRole('button', { name: 'Remove Rapid IMEI' }));
    await user.click(again.getByRole('button', { name: 'Remove Nordic GSM' }));
    expect(
      again.getByText(/No supplier is linked\. Orders for this service wait for manual dispatch\./),
    ).toBeInTheDocument();
    await user.click(again.getByRole('button', { name: 'Save links' }));
    expect(
      await toasts().findByText(/has no supplier now\. Its orders wait for manual dispatch\./),
    ).toBeInTheDocument();
    await waitFor(async () =>
      expect(
        within(await view.findByRole('table', { name: 'Services using Rapid IMEI' })).queryByText(
          'Blacklist Status (GSMA)',
        ),
      ).not.toBeInTheDocument(),
    );
  });

  it('shows the server’s refusal inside the dialog and keeps it open', async () => {
    const user = userEvent.setup();
    mockServer.use(
      http.put('*/admin/services/:id/supplier-links', () =>
        problem(
          409,
          'LINK_CONFLICT',
          'Cannot change the links',
          'Rapid IMEI still has orders on this service.',
        ),
      ),
    );
    await openSuppliers('/suppliers?supplier=3&view=services');
    const view = await servicesView();
    const dialog = await openLinks(user, view, 'Rapid IMEI', 'iCloud Clean / Lost Check');
    await user.click(dialog.getByRole('button', { name: 'Move Nordic GSM up' }));
    await user.click(dialog.getByRole('button', { name: 'Save links' }));
    expect(await dialog.findByText('Rapid IMEI still has orders on this service.')).toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: 'Supplier links for iCloud Clean / Lost Check' }),
    ).toBeInTheDocument();
  });
});

describe('the services table', () => {
  it('lists the services that use the supplier with their role, cost and SLA', async () => {
    await openSuppliers('/suppliers?supplier=1&view=services');
    const view = await servicesView();
    const table = within(await view.findByRole('table', { name: 'Services using Nordic GSM' }));
    expect(table.getAllByRole('row')).toHaveLength(15); // the header and 14 services
    const primary = within(table.getByText('AT&T USA Premier Unlock').closest('tr') as HTMLElement);
    expect(primary.getByText('Primary')).toBeInTheDocument();
    expect(primary.getByText('$13.50')).toBeInTheDocument();
    expect(primary.getByText('2d')).toBeInTheDocument();
    const fallback = within(table.getByText('iCloud Clean / Lost Check').closest('tr') as HTMLElement);
    expect(fallback.getByText('Fallback')).toBeInTheDocument();
    expect(view.getByRole('heading', { name: /^Services\s*14$/ })).toBeInTheDocument();
  });

  it('says no service uses a supplier that feeds none, and offers no Publish', async () => {
    const state = await suppliersState();
    state.links = state.links.filter(
      (link) => state.catalogue.find(link.supplierServiceId)?.supplierId !== 1,
    );
    await openSuppliers('/suppliers?supplier=1&view=services');
    const view = await servicesView();
    expect(await view.findByText('No services use this supplier')).toBeInTheDocument();
    expect(view.queryByRole('table', { name: 'Services using Nordic GSM' })).not.toBeInTheDocument();
    expect(view.queryByRole('button', { name: 'Publish to the shop…' })).not.toBeInTheDocument();
    // The form that adds its services is right under the empty table.
    expect(view.getByRole('heading', { name: 'Add services from Nordic GSM' })).toBeInTheDocument();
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
    const view = await servicesView();
    expect(await view.findByText('Could not load the services')).toBeInTheDocument();
    expect(view.getByText('The detail is closed for your role.')).toBeInTheDocument();
    expect(view.getByRole('heading', { name: 'Add services from Nordic GSM' })).toBeInTheDocument();

    failing = false;
    await user.click(view.getByRole('button', { name: 'Retry' }));
    expect(await view.findByRole('table', { name: 'Services using Nordic GSM' })).toBeInTheDocument();
  });

  it('locks Edit links… with the permission it needs', async () => {
    await openSuppliers('/suppliers?supplier=1&view=services', { permissions: ['suppliers:read'] });
    const view = await servicesView();
    const links = await view.findByRole('button', { name: 'Edit links of AT&T USA Premier Unlock' });
    expect(links).toBeDisabled();
    expect(links).toHaveAttribute('title', 'You need the catalog:update permission');
  });
});

describe('the form under the table', () => {
  it('names the supplier of the strip, with no menu to change it', async () => {
    await openSuppliers('/suppliers?supplier=3&view=services');
    const view = await servicesView();
    expect(await view.findByRole('heading', { name: 'Add services from Rapid IMEI' })).toBeInTheDocument();
    expect(view.getByText('Rapid IMEI', { selector: 'p' })).toBeInTheDocument();
    expect(view.queryByRole('combobox', { name: 'Supplier' })).not.toBeInTheDocument();
  });

  it('starts on IMEI, and a kind of service goes into the address', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers('/suppliers?supplier=3&view=services');
    const view = await servicesView();
    const kinds = within(await view.findByRole('group', { name: 'Kind of service' }));
    expect(kinds.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'IMEI Service',
      'Server Service',
      'Remote Service',
      'File Service',
    ]);
    expect(kinds.getByRole('button', { name: 'IMEI Service' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(kinds.getByRole('button', { name: 'Server Service' }));
    await waitFor(() => expect(app.location()).toBe('/suppliers?supplier=3&view=services&kind=server'));
    // The form is mounted again for the other kind (its heading and kinds with it), so look the group up again.
    const next = within(await view.findByRole('group', { name: 'Kind of service' }));
    await waitFor(() =>
      expect(next.getByRole('button', { name: 'Server Service' })).toHaveAttribute('aria-pressed', 'true'),
    );
    expect(next.getByRole('button', { name: 'IMEI Service' })).toHaveAttribute('aria-pressed', 'false');
    expect(view.getByRole('heading', { name: 'Add services from Rapid IMEI' })).toBeInTheDocument();
    expect(view.getByRole('table', { name: 'Services using Rapid IMEI' })).toBeInTheDocument();
  });

  it('opens on the kind the address names', async () => {
    await openSuppliers('/suppliers?supplier=3&view=services&kind=file');
    const view = await servicesView();
    const kinds = within(await view.findByRole('group', { name: 'Kind of service' }));
    expect(kinds.getByRole('button', { name: 'File Service' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('falls back to IMEI for a kind that does not exist', async () => {
    await openSuppliers('/suppliers?supplier=3&view=services&kind=sms');
    const view = await servicesView();
    const kinds = within(await view.findByRole('group', { name: 'Kind of service' }));
    expect(kinds.getByRole('button', { name: 'IMEI Service' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('publish to the shop', () => {
  it('starts a preview of the supplier’s services and opens it in the publish view', async () => {
    const user = userEvent.setup();
    const requests = recordRequests();
    const app = await openSuppliers('/suppliers?supplier=3&view=services');
    const view = await servicesView();
    await view.findByRole('table', { name: 'Services using Rapid IMEI' });
    await user.click(view.getByRole('button', { name: 'Publish to the shop…' }));
    await waitFor(() => expect(app.location()).toBe('/products?view=publish&run=8'), { timeout: 10_000 });
    const created = requests
      .sent()
      .find((sent) => sent.method === 'POST' && sent.url.pathname === '/admin/publish-runs')!;
    expect(created.body).toEqual({ scope: { kind: 'supplier', supplierId: 3 } });
    // The Shop Publish view that draws the run ("Preparing the preview of N services…") is built apart from this test; it proves that line.
  });

  it('needs storefront:create, and says so', async () => {
    await openSuppliers('/suppliers?supplier=3&view=services', {
      permissions: ['suppliers:read', 'catalog:create'],
    });
    const view = await servicesView();
    await view.findByRole('table', { name: 'Services using Rapid IMEI' });
    const publish = view.getByRole('button', { name: 'Publish to the shop…' });
    expect(publish).toBeDisabled();
    expect(publish).toHaveAttribute('title', 'You need the storefront:create permission');
  });

  it('shows the server’s refusal as a toast and stays on the Suppliers page', async () => {
    const user = userEvent.setup();
    mockServer.use(
      http.post('*/admin/publish-runs', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          {
            field: 'scope',
            message: 'Nothing to publish: every service of this choice is already on the shop.',
          },
        ]),
      ),
    );
    const app = await openSuppliers('/suppliers?supplier=3&view=services');
    const view = await servicesView();
    await user.click(await view.findByRole('button', { name: 'Publish to the shop…' }));
    expect(await toasts().findByText('Could not prepare the preview')).toBeInTheDocument();
    expect(
      toasts().getByText('Nothing to publish: every service of this choice is already on the shop.'),
    ).toBeInTheDocument();
    expect(app.location()).toBe('/suppliers?supplier=3&view=services');
  });
});
