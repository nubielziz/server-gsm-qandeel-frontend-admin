// Tests for the Add-from-supplier form, whole-groups path, run on its own through a test host against the feature's mock API: the Supplier row and
// its notes, the groups of the page's kind, what each choice sends, the confirm box of a big run, the toasts that start and end a run (there is no
// progress section, no notes list, no last-run line and no shop row, decision 047), a refused start, a run that is going already and the fixed
// way. Where a test needs a group list or a run the seed does not hold, it answers the route.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { invalid } from '@/mocks/handlers/accessShared';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import { mocks, suppliersState } from '../../mocks';
import { addButton, cellsOf, chooseSupplier, openForm } from '../../test/addFromSupplier';
import { toasts } from '../../test/suppliersPage';
import type { QuickAddRun, ServiceGroup } from '../../types';

setupMockApi();
vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => mockServer.use(...mocks.handlers));

/** A group of a made-up listing: everything in it can be added unless `other` says it is in the console already. */
const group = (type: string, remoteGroup: string, addable: number, other = 0): ServiceGroup => ({
  type,
  remoteGroup,
  total: addable + other,
  addable,
  imported: other,
  unavailable: 0,
  unsupported: 0,
});

const run = (changes: Partial<QuickAddRun> = {}): QuickAddRun => ({
  id: 9,
  supplierId: 1,
  scope: 'groups',
  groups: [],
  serviceStatus: 'active',
  status: 'queued',
  total: 10,
  processed: 0,
  created: 0,
  skipped: 0,
  failed: 0,
  categoriesCreated: 0,
  failures: [],
  error: null,
  requestedBy: 1,
  createdAt: new Date().toISOString(),
  startedAt: null,
  finishedAt: null,
  ...changes,
});

/** The answer of the groups route for these groups, with the totals worked out from them. */
function listing(groups: ServiceGroup[], latestRun: QuickAddRun | null) {
  const sum = (key: 'total' | 'addable' | 'imported' | 'unavailable' | 'unsupported') =>
    groups.reduce((total, row) => total + row[key], 0);
  const totals = {
    total: sum('total'),
    addable: sum('addable'),
    imported: sum('imported'),
    unavailable: sum('unavailable'),
    unsupported: sum('unsupported'),
  };
  return { groups, totals, latestRun };
}

const stubGroups = (groups: ServiceGroup[], latestRun: QuickAddRun | null = null) =>
  mockServer.use(
    http.get('*/admin/suppliers/:id/service-groups', () => HttpResponse.json(listing(groups, latestRun))),
  );

/** Answers the start with `started` and every read of the run with `later`; `sent.body` keeps what the start was sent. */
function stubRun(sent: { body?: unknown }, started: QuickAddRun, later: QuickAddRun) {
  mockServer.use(
    http.post('*/admin/suppliers/:id/quick-add', async ({ request }) => {
      sent.body = await request.json();
      return HttpResponse.json(started, { status: 202 });
    }),
    http.get('*/admin/suppliers/:id/quick-add/:runId', () => HttpResponse.json(later)),
  );
}

/** Opens the form, chooses Nordic GSM and waits for its groups table. */
async function openGroups(user: ReturnType<typeof userEvent.setup>, type?: 'imei' | 'server') {
  await openForm({ type });
  await chooseSupplier(user, type === 'server' ? 'Gulf Server Hub' : 'Nordic GSM');
  return within(await screen.findByRole('table', { name: 'Supplier groups' }));
}

describe('the Supplier row', () => {
  it('asks for a supplier first and keeps Add locked with the reason', async () => {
    await openForm();
    const menu = screen.getByRole('combobox', { name: 'Supplier' });
    expect(await within(menu).findByRole('option', { name: 'Nordic GSM' })).toBeInTheDocument();
    expect(within(menu).getAllByRole('option')[0]).toHaveTextContent('- Select -');
    expect(screen.getByRole('switch', { name: 'Add' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Pick a supplier to see the groups it offers.')).toBeInTheDocument();
    expect(addButton()).toBeDisabled();
    expect(addButton()).toHaveAttribute('title', 'Pick a supplier first.');
  });

  it('lists a switched off supplier but does not let it be chosen, and says why', async () => {
    const state = await suppliersState();
    const off = state.suppliers.list().find((supplier) => supplier.name === 'Bosphorus Unlock');
    state.suppliers.patch(off?.id as number, { status: 'disabled' });
    await openForm({ initial: { supplierId: off?.id } });
    const option = await screen.findByRole('option', { name: 'Bosphorus Unlock (switched off)' });
    expect(option).toBeDisabled();
    expect(screen.getByText(/A supplier that is switched off cannot be chosen/)).toBeInTheDocument();
    expect(
      await screen.findByText(/Bosphorus Unlock is switched off, so its services cannot be added/),
    ).toBeInTheDocument();
    expect(addButton()).toHaveAttribute('title', 'Pick a supplier first.');
  });

  it('says so when the address names a supplier that is not among the connected ones', async () => {
    await openForm({ initial: { supplierId: 9_999 } });
    expect(
      await screen.findByText('That supplier is not among your connected suppliers. Pick one below.'),
    ).toBeInTheDocument();
  });

  it('starts on the supplier the address names', async () => {
    stubGroups([group('imei', 'Apple', 3)]);
    await openForm({ initial: { supplierId: 1 } });
    expect(await screen.findByRole('table', { name: 'Supplier groups' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Supplier' })).toHaveValue('1');
  });
});

describe('the groups', () => {
  it('lists the groups of the page’s kind with what each can add, and locks one that is already added', async () => {
    stubGroups([
      group('imei', 'Apple', 12, 3),
      group('imei', 'Samsung', 0, 5),
      group('server', 'Credits', 4),
    ]);
    const user = userEvent.setup();
    const table = await openGroups(user);
    expect(cellsOf(table, 'Apple')).toEqual(['', 'Apple', '12', '3', '–']);
    // Samsung's services are all in the console: a lock and "Already added" instead of a tick box (decision 048).
    expect(table.queryByRole('checkbox', { name: 'Select Samsung' })).not.toBeInTheDocument();
    expect(table.getByRole('img', { name: 'Samsung: Already added' })).toBeInTheDocument();
    expect(table.getByText('Already added')).toHaveAttribute(
      'title',
      'Every service of this group is in the console. Delete the group in Product / Services to add it again.',
    );
    // Apple still has services to add: a tick box, no lock.
    expect(table.getByRole('checkbox', { name: 'Select Apple' })).toBeEnabled();
    expect(table.queryByRole('img', { name: 'Apple: Already added' })).not.toBeInTheDocument();
    expect(table.queryByText('Credits')).not.toBeInTheDocument();
    expect(screen.getByText('0 groups picked, 0 services to add')).toBeInTheDocument();
  });

  it('shows the Server groups on the Server page and none of the IMEI ones', async () => {
    stubGroups([group('imei', 'Apple', 12), group('server', 'Credits', 4)]);
    const user = userEvent.setup();
    const table = await openGroups(user, 'server');
    expect(table.getByText('Credits')).toBeInTheDocument();
    expect(table.queryByText('Apple')).not.toBeInTheDocument();
  });

  it('says a supplier has nothing of the kind when none of its groups is', async () => {
    const user = userEvent.setup();
    await openForm({ type: 'server' });
    await chooseSupplier(user, 'Nordic GSM');
    expect(await screen.findByText('No Server services')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Supplier groups' })).not.toBeInTheDocument();
  });

  it('says there is nothing to add when every group of the kind is in the console already, and still lists them locked', async () => {
    stubGroups([group('imei', 'Apple', 0, 6), group('imei', 'Packs', 0)]);
    const user = userEvent.setup();
    const table = await openGroups(user);
    expect(
      screen.getByText(
        'Nothing to add: every IMEI group of this supplier is already added, or cannot be added.',
      ),
    ).toBeInTheDocument();
    expect(table.getByRole('img', { name: 'Apple: Already added' })).toBeInTheDocument();
    // A group the supplier cannot sell is not "added": it keeps its switched-off tick box and no lock.
    expect(table.getByRole('checkbox', { name: 'Select Packs' })).toBeDisabled();
    expect(addButton()).toBeDisabled();
  });

  it('counts what the picks add up to and can pick and clear every group', async () => {
    stubGroups([group('imei', 'Apple', 12), group('imei', 'Samsung', 5), group('imei', 'Xiaomi', 0, 2)]);
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    expect(screen.getByText('1 group picked, 12 services to add')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Check All' }));
    expect(screen.getByText('2 groups picked, 17 services to add')).toBeInTheDocument();
    // Xiaomi is already added: Check All leaves it alone, and it has a lock instead of a tick box.
    expect(table.getByRole('img', { name: 'Xiaomi: Already added' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Uncheck All' }));
    expect(screen.getByText('0 groups picked, 0 services to add')).toBeInTheDocument();
  });

  it('narrows the table by the search without losing the picks', async () => {
    stubGroups([group('imei', 'Apple', 12), group('imei', 'Samsung', 5)]);
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search groups' }), 'sams');
    expect(table.queryByText('Apple')).not.toBeInTheDocument();
    expect(screen.getByText('1 group picked, 12 services to add')).toBeInTheDocument();
  });

  it('forgets the picks when another supplier is chosen', async () => {
    stubGroups([group('imei', 'Apple', 12)]);
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await chooseSupplier(user, 'Rapid IMEI');
    expect(await screen.findByText('0 groups picked, 0 services to add')).toBeInTheDocument();
    expect(addButton()).toHaveAttribute('title', 'Pick at least one group.');
  });
});

describe('what Add sends', () => {
  it('starts a run for the picked groups only, never for the whole supplier while a group of another kind could be left out', async () => {
    stubGroups([group('imei', 'Apple', 12), group('server', 'Credits', 4)]);
    const sent: { body?: unknown } = {};
    stubRun(sent, run({ total: 12 }), run({ status: 'succeeded', total: 12, processed: 12, created: 12 }));
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.click(addButton());
    await waitFor(() =>
      expect(sent.body).toEqual({ scope: 'groups', groups: [{ type: 'imei', remoteGroup: 'Apple' }] }),
    );
  });

  it('sends the scope all when the supplier has nothing else to add', async () => {
    stubGroups([group('imei', 'Apple', 12), group('imei', 'Samsung', 5)]);
    const sent: { body?: unknown } = {};
    stubRun(sent, run({ total: 17 }), run({ status: 'succeeded', total: 17, processed: 17, created: 17 }));
    const user = userEvent.setup();
    await openGroups(user);
    await user.click(screen.getByRole('button', { name: 'Check All' }));
    await user.click(addButton());
    await waitFor(() => expect(sent.body).toEqual({ scope: 'all' }));
  });

  it('sends the status of Inactive, and says what it does', async () => {
    stubGroups([group('imei', 'Apple', 12)]);
    const sent: { body?: unknown } = {};
    stubRun(sent, run({ total: 12 }), run({ status: 'succeeded', total: 12, processed: 12, created: 12 }));
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(screen.getByRole('switch', { name: 'Status' }));
    expect(screen.getByText(/Inactive services are created switched off/)).toBeInTheDocument();
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.click(addButton());
    await waitFor(() => expect(sent.body).toEqual({ scope: 'all', serviceStatus: 'disabled' }));
  });

  it('never sends a publish key: the server puts the active services on the shop by itself', async () => {
    stubGroups([group('imei', 'Apple', 12)]);
    const sent: { body?: unknown } = {};
    stubRun(sent, run({ total: 12 }), run({ status: 'succeeded', total: 12, processed: 12, created: 12 }));
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.click(addButton());
    await waitFor(() => expect(sent.body).toEqual({ scope: 'all' }));
    expect(sent.body).not.toHaveProperty('publish');
  });

  it('asks for a tick box above 500 services and does not start before it', async () => {
    stubGroups([group('imei', 'Bulk', 600), group('imei', 'Other', 5)]);
    const sent: { body?: unknown } = {};
    stubRun(
      sent,
      run({ total: 600 }),
      run({ status: 'succeeded', total: 600, processed: 600, created: 600 }),
    );
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Bulk' }));
    const confirm = screen.getByRole('checkbox', { name: 'I checked the groups. Add 600 services.' });
    expect(addButton()).toBeDisabled();
    expect(addButton()).toHaveAttribute('title', 'Tick the box above to confirm.');
    await user.click(confirm);
    expect(addButton()).toBeEnabled();
    await user.click(addButton());
    await waitFor(() => expect(sent.body).toBeDefined());
  });

  it('is locked for a role without catalog:create', async () => {
    stubGroups([group('imei', 'Apple', 12)]);
    const user = userEvent.setup();
    await openForm({ permissions: ['suppliers:read', 'catalog:read'] });
    await chooseSupplier(user, 'Nordic GSM');
    await screen.findByRole('table', { name: 'Supplier groups' });
    expect(addButton()).toBeDisabled();
    expect(addButton()).toHaveAttribute('title', 'You need the catalog:create permission');
  });
});

describe('the run', () => {
  it('says in a toast that it started, and in another when it ended, with no progress section; the host is told once, with no ids', async () => {
    stubGroups([group('imei', 'Apple', 12)]);
    const sent: { body?: unknown } = {};
    stubRun(sent, run({ total: 12 }), run({ status: 'succeeded', total: 12, processed: 12, created: 12 }));
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.click(addButton());
    expect(await toasts().findByText('Adding 12 services in the background')).toBeInTheDocument();
    expect(await toasts().findByText('12 services added', {}, { timeout: 10_000 })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('told')).toHaveTextContent('Told 1 time(s): []'));
    // The run is not drawn in the form: no Progress section, no counts, no link to All. No dialog either.
    expect(screen.queryByRole('region', { name: 'Progress' })).not.toBeInTheDocument();
    expect(screen.queryByText('Progress')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'See them in All' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('counts the services in the start toast with the server’s own number', async () => {
    stubGroups([group('imei', 'Apple', 1)]);
    stubRun({}, run({ total: 1 }), run({ status: 'succeeded', total: 1, processed: 1, created: 1 }));
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.click(addButton());
    expect(await toasts().findByText('Adding 1 service in the background')).toBeInTheDocument();
    expect(await toasts().findByText('1 service added', {}, { timeout: 10_000 })).toBeInTheDocument();
  });

  it('says in the end toast what the run left out, from the server’s own counts', async () => {
    stubGroups([group('imei', 'Apple', 12)]);
    stubRun(
      {},
      run({ total: 12 }),
      run({ status: 'succeeded', total: 12, processed: 12, created: 9, skipped: 2, failed: 1 }),
    );
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.click(addButton());
    expect(await toasts().findByText('9 services added', {}, { timeout: 10_000 })).toBeInTheDocument();
    expect(toasts().getByText(/2 skipped/)).toBeInTheDocument();
    expect(toasts().getByText(/1 could not be added/)).toBeInTheDocument();
  });

  it('says the server’s words in the end toast when the run failed', async () => {
    stubGroups([group('imei', 'Apple', 12)]);
    stubRun(
      {},
      run({ total: 12 }),
      run({
        status: 'failed',
        total: 12,
        processed: 5,
        created: 5,
        error: 'The supplier stopped answering. Start it again: it continues with what is left.',
      }),
    );
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.click(addButton());
    expect(
      await toasts().findByText(
        'The supplier stopped answering. Start it again: it continues with what is left.',
        {},
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expect(toasts().getByText('5 services added before it stopped.')).toBeInTheDocument();
    // The failure is the toast's: the form keeps no error line of its own for a run that failed after it started.
    expect(
      screen.getAllByText('The supplier stopped answering. Start it again: it continues with what is left.'),
    ).toHaveLength(1);
  });

  it('shows the server’s words for a refused start and keeps the picks', async () => {
    stubGroups([group('imei', 'Apple', 12)]);
    mockServer.use(
      http.post('*/admin/suppliers/:id/quick-add', () =>
        invalid([
          {
            field: 'scope',
            message: 'Nothing to add: every service in this scope is in the console already.',
          },
        ]),
      ),
    );
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.click(addButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('Nothing to add: every service in this scope');
    expect(table.getByRole('checkbox', { name: 'Select Apple' })).toBeChecked();
    expect(screen.getByTestId('told')).toHaveTextContent('Told nothing');
    // A refusal is the error line, not a start toast.
    expect(toasts().queryByText(/in the background/)).not.toBeInTheDocument();
  });

  it('follows a run of the supplier that is going at once, keeps Add locked, and says when it ended', async () => {
    const going = run({ status: 'running', total: 10, processed: 3, created: 3 });
    stubGroups([group('imei', 'Apple', 12)], going);
    // The first read says it is still going; the next ones say it ended.
    let reads = 0;
    mockServer.use(
      http.get('*/admin/suppliers/:id/quick-add/:runId', () => {
        reads += 1;
        return HttpResponse.json(
          reads < 2
            ? going
            : run({
                status: 'succeeded',
                total: 10,
                processed: 10,
                created: 10,
                finishedAt: new Date().toISOString(),
              }),
        );
      }),
    );
    const user = userEvent.setup();
    await openGroups(user);
    await waitFor(() => expect(addButton()).toBeDisabled());
    expect(addButton()).toHaveAttribute('title', 'A quick add for this supplier is already running.');
    // It was not started here: no start toast, and nothing about it is drawn in the form while it goes.
    expect(toasts().queryByText(/in the background/)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Progress' })).not.toBeInTheDocument();
    expect(await toasts().findByText('10 services added', {}, { timeout: 15_000 })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('told')).toHaveTextContent('Told 1 time(s): []'));
  });

  it('shows the run that is going instead of a start the server refused because of it', async () => {
    const going = run({ status: 'running', total: 10, processed: 4, created: 4 });
    // The first answer has no run; once the start was refused the supplier has one.
    let refused = false;
    mockServer.use(
      http.get('*/admin/suppliers/:id/service-groups', () =>
        HttpResponse.json(listing([group('imei', 'Apple', 12)], refused ? going : null)),
      ),
      http.post('*/admin/suppliers/:id/quick-add', () => {
        refused = true;
        return problem(
          409,
          'JOB_ALREADY_RUNNING',
          'A quick add is already running',
          'A quick add for this supplier is already running.',
        );
      }),
      http.get('*/admin/suppliers/:id/quick-add/:runId', () => HttpResponse.json(going)),
    );
    const user = userEvent.setup();
    const table = await openGroups(user);
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.click(addButton());
    await waitFor(() =>
      expect(addButton()).toHaveAttribute('title', 'A quick add for this supplier is already running.'),
    );
    // The run is followed instead of the refusal being shown as an error.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('what the form no longer draws (decision 047)', () => {
  it('has no notes list, no last-run line and no Put on the shop row, whatever the supplier’s last run was', async () => {
    const earlier = run({
      status: 'succeeded',
      total: 8,
      processed: 8,
      created: 8,
      finishedAt: new Date().toISOString(),
    });
    stubGroups([group('imei', 'Apple', 12)], earlier);
    const user = userEvent.setup();
    await openGroups(user);
    expect(screen.queryByRole('list', { name: 'What adding them does' })).not.toBeInTheDocument();
    for (const note of [
      /Price for merchants/,
      /Shop price:/,
      /Order fields and quantities/,
      /Services already in the console/,
    ]) {
      expect(screen.queryByText(note)).not.toBeInTheDocument();
    }
    expect(screen.queryByText(/Last quick add/)).not.toBeInTheDocument();
    expect(screen.queryByText('Put on the shop')).not.toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Put on the shop' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open the shop price rules' })).not.toBeInTheDocument();
    // Nor does a run that ended earlier come back as a result: only a run that is going is followed.
    expect(screen.queryByRole('region', { name: 'Progress' })).not.toBeInTheDocument();
    expect(addButton()).toHaveAttribute('title', 'Pick at least one group.');
  });

  it('does not ask for the shop price rules, and works for a role without pricing or storefront permissions', async () => {
    stubGroups([group('imei', 'Apple', 12)]);
    const asked: string[] = [];
    mockServer.use(
      http.get('*/admin/retail-price-rules', ({ request }) => {
        asked.push(request.url);
        return HttpResponse.json([]);
      }),
    );
    const user = userEvent.setup();
    await openForm({ permissions: ['suppliers:read', 'catalog:create', 'catalog:read'] });
    await chooseSupplier(user, 'Nordic GSM');
    const table = within(await screen.findByRole('table', { name: 'Supplier groups' }));
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    expect(addButton()).toBeEnabled();
    expect(asked).toEqual([]);
  });
});

describe('a fixed way', () => {
  it('draws no Add switch and goes straight to the groups of the supplier it was given', async () => {
    stubGroups([group('imei', 'Apple', 12)]);
    await openForm({ way: 'groups', initial: { supplierId: 1 } });
    expect(await screen.findByRole('table', { name: 'Supplier groups' })).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Add' })).not.toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Supplier services' })).not.toBeInTheDocument();
  });

  it('keeps the Add switch when the way is left open, as the Product / Services page does', async () => {
    await openForm();
    expect(screen.getByRole('switch', { name: 'Add' })).toBeInTheDocument();
  });
});
