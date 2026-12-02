// Tests for the actions on one supplier, run through the whole app against the feature's mock API: the Add Supplier view (its checks, the new
// supplier opening on its health with a toast that offers the test), Test connection, Sync now and the server's refusal, Disable and Enable,
// the Connection view's form (what it saves, locks and keeps), deleting, and the items of the "⋯" menu.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi, signInAs } from '@/test/renderApp';
import { createSupplier } from '../api';
import { mocks, suppliersState } from '../mocks';
import { recordRequests } from '../test/requests';
import { openSuppliers, toasts } from '../test/suppliersPage';

setupMockApi();
vi.setConfig({ testTimeout: 20_000 });
beforeEach(() => mockServer.use(...mocks.handlers));
// The request recorder spies on fetch: end it after each test so the next one starts with an empty record.
afterEach(() => vi.restoreAllMocks());

type User = ReturnType<typeof userEvent.setup>;

const NEW_SUPPLIER = {
  name: 'Atlas IMEI',
  driver: 'dhru',
  baseUrl: 'https://api.atlasimei.example',
  username: 'gsm-supply',
  apiKey: 'sk_atlas_secret',
  currency: 'USD',
};

/** The block every view about one supplier starts with, found by the supplier's name. */
async function topOf(name: string) {
  return within(await screen.findByRole('region', { name }, { timeout: 10_000 }));
}

/** The Health & API Log view of a supplier. */
async function healthOf(name: string) {
  return within(
    await screen.findByRole('region', { name: `Health and API log of ${name}` }, { timeout: 10_000 }),
  );
}

/** A form of the page (Add Supplier, or the Connection of a supplier), by its name. */
async function formOf(name: string) {
  return within(await screen.findByRole('form', { name }, { timeout: 10_000 }));
}

/** The strip of suppliers. */
async function stripOf() {
  return within(await screen.findByRole('navigation', { name: 'Suppliers' }, { timeout: 10_000 }));
}

async function openMenu(user: User, name: string) {
  await user.click(await screen.findByRole('button', { name: `More actions for ${name}` }));
  return within(await screen.findByRole('menu', { name: `Actions for ${name}` }));
}

/** Types each value into the field with that label, replacing what the field held. */
async function fill(user: User, form: ReturnType<typeof within>, values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) {
    await user.clear(form.getByLabelText(label));
    await user.type(form.getByLabelText(label), value);
  }
}

/** The button of the pinned bar (it sits outside the form, which it submits). */
const bar = (name: 'Connect' | 'Save changes') => screen.getByRole('button', { name });

/** Opens the Add Supplier view by its address. */
async function openAdd(user: User) {
  const app = await openSuppliers('/suppliers?view=add');
  return { app, form: await formOf('Add Supplier'), user };
}

describe('add supplier', () => {
  it('is opened from its link, and keeps Connect locked until a field changes', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers();
    await topOf('Nordic GSM');
    await user.click(
      within(await screen.findByRole('navigation', { name: 'Views' })).getByRole('link', {
        name: 'Add Supplier',
      }),
    );
    const form = await formOf('Add Supplier');
    expect(app.location()).toBe('/suppliers?supplier=1&view=add');
    expect(screen.getByRole('heading', { name: 'Add Supplier' })).toBeInTheDocument();
    expect(bar('Connect')).toBeDisabled();
    await user.type(form.getByLabelText('Name'), 'A');
    expect(bar('Connect')).toBeEnabled();
    await user.clear(form.getByLabelText('Name'));
    expect(bar('Connect')).toBeDisabled();
  });

  it('checks the form first, then connects the supplier, opens its health and offers to test the connection', async () => {
    const user = userEvent.setup();
    const { app, form } = await openAdd(user);

    await user.type(form.getByLabelText('Username'), 'gsm-supply');
    await user.click(bar('Connect'));
    expect(await form.findByText('Enter a supplier name.')).toBeInTheDocument();
    expect(form.getByText('Enter a valid URL, like https://api.example.com.')).toBeInTheDocument();
    expect(form.getByText('Enter the API key.')).toBeInTheDocument();

    await fill(user, form, {
      Name: 'Atlas IMEI',
      'Base URL': 'https://api.atlasimei.example',
      Username: 'gsm-supply',
      'API key': 'sk_atlas_secret',
    });
    await user.click(bar('Connect'));

    expect(await screen.findByText('Atlas IMEI connected')).toBeInTheDocument();
    await waitFor(() => expect(app.location()).toBe('/suppliers?supplier=7&view=health'));
    expect(await topOf('Atlas IMEI')).toBeDefined();
    const strip = await stripOf();
    expect(strip.getByRole('link', { name: 'Atlas IMEI' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('form', { name: 'Add Supplier' })).not.toBeInTheDocument();
    // A supplier with no hourly history gets no charts.
    const health = await healthOf('Atlas IMEI');
    expect(health.queryByRole('img', { name: /^Line chart/ })).not.toBeInTheDocument();

    // The toast's own button tests the new connection.
    await user.click(toasts().getByRole('button', { name: 'Test connection' }));
    expect(await toasts().findByText('Atlas IMEI is reachable')).toBeInTheDocument();
    expect(toasts().getByText(/Authenticated as IMEI-HUB\./)).toBeInTheDocument();

    // It lists no service yet, so the add view has nothing to pick, and its key shows as a hint only.
    await user.click(
      within(await screen.findByRole('navigation', { name: 'Views' })).getByRole('link', {
        name: 'Add Services',
      }),
    );
    expect(await screen.findByRole('heading', { name: 'Add services from Atlas IMEI' })).toBeInTheDocument();
    expect(await screen.findByText('No IMEI services')).toBeInTheDocument();
    await user.click(
      within(await screen.findByRole('navigation', { name: 'Views' })).getByRole('link', {
        name: 'Connection',
      }),
    );
    expect((await formOf('Connection of Atlas IMEI')).getByText('sk_at••••••••')).toBeInTheDocument();
  });

  it('puts the server’s complaint under the field it names and keeps the form', async () => {
    const user = userEvent.setup();
    const { app, form } = await openAdd(user);
    await fill(user, form, {
      Name: 'nordic gsm',
      'Base URL': 'https://api.other.example',
      'API key': 'sk_other',
    });
    await user.click(bar('Connect'));
    expect(await form.findByText('A supplier with this name already exists.')).toBeInTheDocument();
    expect(form.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('form', { name: 'Add Supplier' })).toBeInTheDocument();
    expect(app.location()).toBe('/suppliers?view=add');
    expect(screen.queryByText('nordic gsm connected')).not.toBeInTheDocument();
  });
});

describe('add supplier: fewer inputs (decision 035)', () => {
  it('asks for the name, base URL, username and API key; the API type and the currency are gone and the limits are folded', async () => {
    const user = userEvent.setup();
    const { form } = await openAdd(user);
    for (const label of ['Name', 'Base URL', 'Username', 'API key']) {
      expect(form.getByLabelText(label)).toBeVisible();
    }
    expect(form.queryByLabelText('API type')).not.toBeInTheDocument();
    expect(form.queryByLabelText('Currency')).not.toBeInTheDocument();
    // The four inputs of the fold are in the page but hidden until it is opened.
    const fold = form.getByRole('button', { name: 'More options' });
    expect(fold).toHaveAttribute('aria-expanded', 'false');
    for (const label of ['Alert below (prepaid)', 'At a time', 'Per minute', 'Timeout (ms)']) {
      expect(form.getByLabelText(label)).not.toBeVisible();
    }
    await user.click(fold);
    for (const label of ['Alert below (prepaid)', 'At a time', 'Per minute', 'Timeout (ms)']) {
      expect(form.getByLabelText(label)).toBeVisible();
      expect(form.getByLabelText(label)).toHaveValue('');
    }
  });

  it('sends what the form sent before for a form left at its defaults: the Dhru driver, USD and no limits', async () => {
    const user = userEvent.setup();
    const { form } = await openAdd(user);
    const requests = recordRequests();
    await fill(user, form, {
      Name: 'Atlas IMEI',
      'Base URL': 'https://api.atlasimei.example/',
      Username: 'gsm-supply',
      'API key': 'sk_atlas_secret',
    });
    await user.click(bar('Connect'));
    expect(await screen.findByText('Atlas IMEI connected')).toBeInTheDocument();
    const posts = requests
      .sent()
      .filter((request) => request.method === 'POST' && request.url.pathname.endsWith('/admin/suppliers'));
    expect(posts).toHaveLength(1);
    expect(posts[0]?.body).toEqual({
      name: 'Atlas IMEI',
      driver: 'dhru',
      baseUrl: 'https://api.atlasimei.example',
      username: 'gsm-supply',
      apiKey: 'sk_atlas_secret',
      currency: 'USD',
    });
  });

  it('still sends a limit typed inside the fold', async () => {
    const user = userEvent.setup();
    const { form } = await openAdd(user);
    const requests = recordRequests();
    await fill(user, form, {
      Name: 'Atlas IMEI',
      'Base URL': 'https://api.atlasimei.example',
      'API key': 'sk_atlas_secret',
    });
    await user.click(form.getByRole('button', { name: 'More options' }));
    await user.type(form.getByLabelText('Timeout (ms)'), '20000');
    await user.click(bar('Connect'));
    expect(await screen.findByText('Atlas IMEI connected')).toBeInTheDocument();
    const post = requests
      .sent()
      .find((request) => request.method === 'POST' && request.url.pathname.endsWith('/admin/suppliers'));
    expect(post?.body).toMatchObject({ driver: 'dhru', currency: 'USD', timeoutMs: 20000 });
  });

  it('opens the fold and keeps it open while a folded input holds a message', async () => {
    const user = userEvent.setup();
    const { form } = await openAdd(user);
    mockServer.use(
      http.post('*/admin/suppliers', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'timeoutMs', message: 'The timeout is too long.' },
        ]),
      ),
    );
    await fill(user, form, {
      Name: 'Atlas IMEI',
      'Base URL': 'https://api.atlasimei.example',
      'API key': 'sk_atlas_secret',
    });
    expect(form.getByRole('button', { name: 'More options' })).toHaveAttribute('aria-expanded', 'false');
    await user.click(bar('Connect'));
    expect(await form.findByText('The timeout is too long.')).toBeVisible();
    const fold = form.getByRole('button', { name: 'Hide more options' });
    await user.click(fold);
    expect(form.getByLabelText('Timeout (ms)')).toBeVisible();
    expect(form.getByLabelText('Timeout (ms)')).toHaveAttribute('aria-invalid', 'true');
  });

  it('opens the fold for a client check that fails in it', async () => {
    const user = userEvent.setup();
    const { form } = await openAdd(user);
    await fill(user, form, {
      Name: 'Atlas IMEI',
      'Base URL': 'https://api.atlasimei.example',
      'API key': 'sk_atlas_secret',
    });
    await user.click(form.getByRole('button', { name: 'More options' }));
    await user.type(form.getByLabelText('At a time'), 'many');
    await user.click(form.getByRole('button', { name: 'Hide more options' }));
    await user.click(bar('Connect'));
    expect(await form.findByText('Use a whole number, 1 or more.')).toBeVisible();
    expect(form.getByRole('button', { name: 'Hide more options' })).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('test connection', () => {
  it('says who the supplier authenticated and how fast it answered', async () => {
    const user = userEvent.setup();
    await openSuppliers();
    const top = await topOf('Nordic GSM');
    await user.click(top.getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText('Nordic GSM is reachable')).toBeInTheDocument();
    expect(
      screen.getByText('Authenticated as IMEI-HUB. Balance $1,850.00. Answered in 310 ms.'),
    ).toBeInTheDocument();
  });

  it('shows the failure text of a supplier that does not answer, and the call appears in the API log', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=3');
    const top = await topOf('Rapid IMEI');
    const health = await healthOf('Rapid IMEI');
    const log = within(await health.findByRole('table', { name: 'Recent API calls' }));
    const before = log.getAllByRole('row').length;
    await user.click(top.getByRole('button', { name: 'Test connection' }));
    expect(await toasts().findByText('Rapid IMEI failed the connection test')).toBeInTheDocument();
    expect(
      toasts().getByText(
        /accountinfo returned 504 \(gateway timeout\)\. Orders sent now may stop for review\./,
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(log.getAllByRole('row').length).toBe(Math.min(before + 1, 26)));
    expect(within(log.getAllByRole('row')[1]).getByText('504')).toBeInTheDocument();
  });

  it('shows an error response from the test as the server worded it', async () => {
    const user = userEvent.setup();
    mockServer.use(
      http.post('*/admin/suppliers/:id/test', () =>
        problem(
          502,
          'SUPPLIER_UNREACHABLE',
          'Supplier unreachable',
          'Nordic GSM did not answer within 15 s.',
        ),
      ),
    );
    await openSuppliers();
    await user.click((await topOf('Nordic GSM')).getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText('Supplier unreachable')).toBeInTheDocument();
    expect(screen.getByText(/Nordic GSM did not answer within 15 s\./)).toBeInTheDocument();
  });

  it('is on the Connection view too, so a changed key can be tested where it was typed', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=1&view=connection');
    await user.click((await topOf('Nordic GSM')).getByRole('button', { name: 'Test connection' }));
    expect(await screen.findByText('Nordic GSM is reachable')).toBeInTheDocument();
  });
});

describe('sync now', () => {
  it('syncs the services and the balance, and the last sync reads "just now"', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=1&view=connection');
    const top = await topOf('Nordic GSM');
    const connection = await formOf('Connection of Nordic GSM');
    expect(connection.getByText('4m ago')).toBeInTheDocument();
    await user.click(top.getByRole('button', { name: 'Sync now' }));
    expect(await screen.findByText('17 services checked')).toBeInTheDocument();
    expect(screen.getByText('1 with a changed cost. Balance $1,850.00.')).toBeInTheDocument();
    expect(await connection.findByText('just now')).toBeInTheDocument();
  });

  it('shows the server’s refusal when the supplier is disabled', async () => {
    const user = userEvent.setup();
    (await suppliersState()).suppliers.patch(1, { status: 'disabled' });
    await openSuppliers();
    await user.click((await topOf('Nordic GSM')).getByRole('button', { name: 'Sync now' }));
    expect(await screen.findByText('Nordic GSM is disabled')).toBeInTheDocument();
    expect(screen.getByText(/Enable the supplier before syncing it\./)).toBeInTheDocument();
  });

  it('shows the server’s refusal when the supplier is down', async () => {
    const user = userEvent.setup();
    (await suppliersState()).suppliers.patch(3, { health: 'down' });
    await openSuppliers('/suppliers?supplier=3');
    await user.click((await topOf('Rapid IMEI')).getByRole('button', { name: 'Sync now' }));
    expect(await screen.findByText('Can’t sync while Rapid IMEI is down')).toBeInTheDocument();
    expect(screen.getByText(/Try again once it recovers\./)).toBeInTheDocument();
  });
});

describe('disable and enable', () => {
  it('reviews what disabling does, then disables the supplier, and enables it again', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=2');
    const top = await topOf('Gulf Server Hub');
    await user.click(
      (await openMenu(user, 'Gulf Server Hub')).getByRole('menuitem', { name: 'Disable supplier…' }),
    );

    const dialog = within(await screen.findByRole('dialog', { name: 'Disable Gulf Server Hub?' }));
    expect(
      dialog.getByText(/New orders for its 5 services go to their fallback supplier\./),
    ).toBeInTheDocument();
    expect(dialog.getByText('5 of them have no fallback')).toHaveClass('text-crit-fg');
    expect(dialog.getByText(/Open orders keep their current supplier\./)).toBeInTheDocument();

    // Cancel changes nothing.
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(top.getByText('Healthy')).toBeInTheDocument();

    await user.click(
      (await openMenu(user, 'Gulf Server Hub')).getByRole('menuitem', { name: 'Disable supplier…' }),
    );
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Disable Gulf Server Hub?' })).getByRole('button', {
        name: 'Disable supplier',
      }),
    );
    expect(await screen.findByText('Gulf Server Hub disabled')).toBeInTheDocument();
    expect(screen.getByText('No new orders will be sent to it.')).toBeInTheDocument();
    expect(await top.findByText('Disabled')).toBeInTheDocument();
    // The supplier stays on the strip and on the page.
    expect((await stripOf()).getByRole('link', { name: 'Gulf Server Hub' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await user.click(
      (await openMenu(user, 'Gulf Server Hub')).getByRole('menuitem', { name: 'Enable supplier' }),
    );
    expect(await screen.findByText('Gulf Server Hub enabled')).toBeInTheDocument();
    expect(await top.findByText('Healthy')).toBeInTheDocument();
  });

  it('shows the server’s refusal inside the dialog and keeps it open', async () => {
    const user = userEvent.setup();
    mockServer.use(
      http.patch('*/admin/suppliers/:id', () =>
        problem(
          409,
          'LAST_SUPPLIER',
          'Cannot disable',
          'It is the only supplier of 5 services without a fallback.',
        ),
      ),
    );
    await openSuppliers('/suppliers?supplier=2');
    const top = await topOf('Gulf Server Hub');
    await user.click(
      (await openMenu(user, 'Gulf Server Hub')).getByRole('menuitem', { name: 'Disable supplier…' }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Disable Gulf Server Hub?' }));
    await user.click(dialog.getByRole('button', { name: 'Disable supplier' }));
    expect(
      await dialog.findByText('It is the only supplier of 5 services without a fallback.'),
    ).toBeInTheDocument();
    expect(top.getByText('Healthy')).toBeInTheDocument();
  });
});

describe('the Connection view', () => {
  it('starts with the stored values and Save changes locked, and unlocks it with the first change', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=1&view=connection');
    const form = await formOf('Connection of Nordic GSM');
    expect(form.getByLabelText('Base URL')).toHaveValue('https://api.nordicgsm.example');
    expect(form.getByLabelText('API key')).toHaveValue('');
    expect(bar('Save changes')).toBeDisabled();
    await user.type(form.getByLabelText('Base URL'), 'x');
    expect(bar('Save changes')).toBeEnabled();
    await user.type(form.getByLabelText('Base URL'), '{Backspace}');
    expect(bar('Save changes')).toBeDisabled();
  });

  it('says nothing changed when what was typed means the same, then saves the fields that changed', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=1&view=connection');
    const form = await formOf('Connection of Nordic GSM');
    const requests = recordRequests();

    // A trailing slash is tidied away, so this edit changes nothing.
    await user.type(form.getByLabelText('Base URL'), '/');
    await user.click(bar('Save changes'));
    expect(await screen.findByText('Nothing changed')).toBeInTheDocument();
    expect(requests.sent().filter((request) => request.method === 'PATCH')).toHaveLength(0);

    await user.clear(form.getByLabelText('Base URL'));
    await user.type(form.getByLabelText('Base URL'), 'https://api.nordic.example');
    await user.type(form.getByLabelText('API key'), 'zz_newkey');
    await user.click(bar('Save changes'));
    expect(await screen.findByText('Connection updated')).toBeInTheDocument();
    expect(screen.getByText('base URL, API key changed.')).toBeInTheDocument();
    expect(await form.findByText('zz_ne••••••••')).toBeInTheDocument();
    // The stored connection shows the new address; what was saved is the new starting point and the key field is empty again.
    expect(form.getAllByText('https://api.nordic.example').length).toBeGreaterThan(0);
    expect(form.getByLabelText('API key')).toHaveValue('');
    await waitFor(() => expect(bar('Save changes')).toBeDisabled());
    const patch = requests.sent().find((request) => request.method === 'PATCH');
    expect(patch?.body).toEqual({ baseUrl: 'https://api.nordic.example', apiKey: 'zz_newkey' });
  });

  it('puts the server’s complaint under the field it names and keeps what was typed', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers('/suppliers?supplier=2&view=connection');
    const form = await formOf('Connection of Gulf Server Hub');
    await fill(user, form, { Name: 'nordic gsm' });
    await user.click(bar('Save changes'));
    expect(await form.findByText('A supplier with this name already exists.')).toBeInTheDocument();
    expect(form.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(form.getByLabelText('Name')).toHaveValue('nordic gsm');
    expect(app.location()).toBe('/suppliers?supplier=2&view=connection');
  });

  it('starts every supplier with a form of its own, so a change is not carried to another', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers?supplier=1&view=connection');
    const nordic = await formOf('Connection of Nordic GSM');
    await fill(user, nordic, { 'Base URL': 'https://typed.example' });
    await user.click((await stripOf()).getByRole('link', { name: 'Gulf Server Hub' }));
    const gulf = await formOf('Connection of Gulf Server Hub');
    const stored = (await suppliersState()).suppliers.find('2')?.baseUrl;
    expect(gulf.getByLabelText('Base URL')).toHaveValue(stored);
    expect(bar('Save changes')).toBeDisabled();
  });

  it('is read-only for a role without suppliers:update, and says which permission', async () => {
    await openSuppliers('/suppliers?supplier=1&view=connection', { permissions: ['suppliers:read'] });
    const form = await formOf('Connection of Nordic GSM');
    for (const label of ['Name', 'Base URL', 'Username', 'API key']) {
      expect(form.getByLabelText(label)).toBeDisabled();
    }
    expect(form.getByLabelText('Base URL')).toHaveValue('https://api.nordicgsm.example');
    expect(bar('Save changes')).toBeDisabled();
    expect(screen.getByText('You need the suppliers:update permission')).toBeInTheDocument();
  });
});

describe('the Connection view: fewer inputs (decision 035)', () => {
  /** Creates a supplier with these values and opens its Connection view. */
  async function openEdit(extra: Partial<Parameters<typeof createSupplier>[0]>) {
    await signInAs();
    const name = String(extra.name ?? NEW_SUPPLIER.name);
    const created = await createSupplier({ ...NEW_SUPPLIER, lowBalanceAlert: '150.0000', ...extra });
    await openSuppliers(`/suppliers?supplier=${created.id}&view=connection`);
    return formOf(`Connection of ${name}`);
  }

  it('keeps the fold closed for a supplier on the defaults, with no API type, no currency and no read-only line', async () => {
    const form = await openEdit({});
    expect(form.getByRole('button', { name: 'More options' })).toHaveAttribute('aria-expanded', 'false');
    expect(form.getByLabelText('At a time')).not.toBeVisible();
    expect(form.queryByLabelText('API type')).not.toBeInTheDocument();
    expect(form.queryByLabelText('Currency')).not.toBeInTheDocument();
    expect(form.queryByText(/These are set when a supplier is connected/)).not.toBeInTheDocument();
  });

  it('opens the fold when a stored limit is not the default, and sends a change of it', async () => {
    const user = userEvent.setup();
    const form = await openEdit({ maxConcurrency: 8 });
    expect(form.getByRole('button', { name: 'Hide more options' })).toHaveAttribute('aria-expanded', 'true');
    expect(form.getByLabelText('At a time')).toBeVisible();
    expect(form.getByLabelText('At a time')).toHaveValue('8');
    const requests = recordRequests();
    await fill(user, form, { 'Timeout (ms)': '20000' });
    await user.click(bar('Save changes'));
    expect(await screen.findByText('Connection updated')).toBeInTheDocument();
    const patch = requests.sent().find((request) => request.method === 'PATCH');
    expect(patch?.body).toEqual({ timeoutMs: 20000 });
  });

  it('shows the API type and currency of a supplier that holds others as a read-only line and sends neither', async () => {
    const user = userEvent.setup();
    const form = await openEdit({ name: 'Rest Euro', driver: 'rest', currency: 'EUR' });
    expect(
      form.getByText('API type: REST v2. Currency: EUR. These are set when a supplier is connected.'),
    ).toBeVisible();
    expect(form.queryByLabelText('API type')).not.toBeInTheDocument();
    expect(form.queryByLabelText('Currency')).not.toBeInTheDocument();
    const requests = recordRequests();
    await fill(user, form, { Name: 'Rest Euro 2' });
    await user.click(bar('Save changes'));
    expect(await screen.findByText('Connection updated')).toBeInTheDocument();
    const patch = requests.sent().find((request) => request.method === 'PATCH');
    expect(patch?.body).toEqual({ name: 'Rest Euro 2' });
  });
});

describe('delete supplier', () => {
  it('shows the server’s refusal for a supplier in use', async () => {
    const user = userEvent.setup();
    await openSuppliers();
    await topOf('Nordic GSM');
    await user.click(
      (await openMenu(user, 'Nordic GSM')).getByRole('menuitem', { name: 'Delete supplier…' }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Delete Nordic GSM?' }));
    await user.click(dialog.getByRole('button', { name: 'Delete supplier' }));
    expect(await dialog.findByText(/open orders and 14 linked services/)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Delete Nordic GSM?' })).toBeInTheDocument();
  });

  it('deletes a supplier that nothing uses, and goes back to the first one', async () => {
    const user = userEvent.setup();
    await signInAs();
    const created = await createSupplier(NEW_SUPPLIER);
    const app = await openSuppliers(`/suppliers?supplier=${created.id}&view=connection`);
    await topOf('Atlas IMEI');
    await user.click(
      (await openMenu(user, 'Atlas IMEI')).getByRole('menuitem', { name: 'Delete supplier…' }),
    );
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Delete Atlas IMEI?' })).getByRole('button', {
        name: 'Delete supplier',
      }),
    );
    expect(await screen.findByText('Atlas IMEI deleted')).toBeInTheDocument();
    await healthOf('Nordic GSM');
    await waitFor(() => expect(app.location()).toBe('/suppliers'));
    expect((await stripOf()).queryByRole('link', { name: 'Atlas IMEI' })).not.toBeInTheDocument();
  });
});

describe('the menu', () => {
  it('copies the base URL', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    await openSuppliers();
    await topOf('Nordic GSM');
    await user.click((await openMenu(user, 'Nordic GSM')).getByRole('menuitem', { name: 'Copy base URL' }));
    expect(writeText).toHaveBeenCalledWith('https://api.nordicgsm.example');
    expect(await screen.findByText('Copied base URL')).toBeInTheDocument();
  });

  it('opens the supplier’s orders on the Orders page', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers();
    await topOf('Nordic GSM');
    await user.click((await openMenu(user, 'Nordic GSM')).getByRole('menuitem', { name: 'See its orders' }));
    await waitFor(() => expect(app.location()).toBe('/orders?tab=all&supplierId=1'));
  });
});
