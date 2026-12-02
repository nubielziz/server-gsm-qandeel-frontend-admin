// Tests for the whole-groups run and the single-services import of the two add views of the Suppliers page (decisions 046 and 047), the cases of the
// old Quick add dialog that still apply: a run that is going is followed again after the view was left, a run that ended is not drawn again, the guard
// that holds the view while services are being added, and a switched off supplier. Where a test needs a group list or a run the seed does not
// hold, it answers the route.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { setupMockApi } from '@/test/renderApp';
import { mocks, suppliersState } from '../mocks';
import { addButton, type User } from '../test/addFromSupplier';
import { openSuppliers, toasts } from '../test/suppliersPage';
import type { QuickAddRun, ServiceGroup } from '../types';

setupMockApi();
vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => mockServer.use(...mocks.handlers));

type App = Awaited<ReturnType<typeof openSuppliers>>;

const GROUPS = '/suppliers?supplier=1&view=groups';
const SERVICES = '/suppliers?supplier=1&view=services';
const HEALTH = '/suppliers?supplier=1&view=health';

const group = (type: string, remoteGroup: string, addable: number): ServiceGroup => ({
  type,
  remoteGroup,
  total: addable,
  addable,
  imported: 0,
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
  total: 5,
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

/** The Quick add run as it reads once it is over. */
const ended = (changes: Partial<QuickAddRun> = {}) =>
  run({
    status: 'succeeded',
    processed: 5,
    created: 5,
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    ...changes,
  });

/** The run as it reads while it goes. */
const going = (changes: Partial<QuickAddRun> = {}) =>
  run({ status: 'running', processed: 2, created: 2, startedAt: new Date().toISOString(), ...changes });

/** What the supplier's groups route answers: its groups and its newest run. A test moves them as the server's state would move. */
type Listing = { groups: ServiceGroup[]; latest: QuickAddRun | null };

/** The groups route answers the listing as it is at each read. */
function stubGroups(listing: Listing) {
  mockServer.use(
    http.get('*/admin/suppliers/:id/service-groups', () => {
      const sum = listing.groups.reduce((total, row) => total + row.addable, 0);
      return HttpResponse.json({
        groups: listing.groups,
        totals: { total: sum, addable: sum, imported: 0, unavailable: 0, unsupported: 0 },
        latestRun: listing.latest,
      });
    }),
  );
}

/** A listing of one group, Apple with 5 services, and no run. */
const apple = (): Listing => ({ groups: [group('imei', 'Apple', 5)], latest: null });

/**
 * The start is answered with "started" and every read of the run with "later"; once the start came, the supplier's newest run is "later"
 * (the server's work is quick here). "sent.body" keeps what the start was sent.
 */
function stubRun(sent: { body?: unknown }, listing: Listing, started: QuickAddRun, later: QuickAddRun) {
  mockServer.use(
    http.post('*/admin/suppliers/:id/quick-add', async ({ request }) => {
      sent.body = await request.json();
      listing.latest = later;
      return HttpResponse.json(started, { status: 202 });
    }),
    http.get('*/admin/suppliers/:id/quick-add/:runId', () => HttpResponse.json(later)),
  );
}

/** The newest run of the supplier is over and was already there when the view opened (the groups route and the run's own read say so). */
function stubOver(listing: Listing, over: QuickAddRun) {
  listing.latest = over;
  stubGroups(listing);
  mockServer.use(http.get('*/admin/suppliers/:id/quick-add/:runId', () => HttpResponse.json(over)));
}

/** Opens the Add Group view of Nordic GSM and waits for its groups table. */
async function openGroups(options: { permissions?: string[] } = {}) {
  const app = await openSuppliers(GROUPS, options);
  const table = within(await screen.findByRole('table', { name: 'Supplier groups' }, { timeout: 10_000 }));
  return { app, table };
}

/** The row of views, by its links. */
const views = () => within(screen.getByRole('navigation', { name: 'Views' }));

/** Goes to Health & API Log and back to Add Group by the row of views: the form is built again. */
async function leaveAndReturn(user: User, app: App) {
  await user.click(views().getByRole('link', { name: 'Health & API Log' }));
  expect(await screen.findByRole('region', { name: 'Health and API log of Nordic GSM' })).toBeInTheDocument();
  expect(screen.queryByRole('table', { name: 'Supplier groups' })).not.toBeInTheDocument();
  expect(app.location()).toBe(HEALTH);
  await user.click(views().getByRole('link', { name: 'Add Group' }));
  await waitFor(() => expect(app.location()).toBe(GROUPS));
}

describe('a whole-groups run', () => {
  it('goes on after the view was left: it is followed again when the view opens, and Add stays locked while it goes', async () => {
    const user = userEvent.setup();
    const listing = apple();
    const sent: { body?: unknown } = {};
    stubGroups(listing);
    stubRun(sent, listing, run(), going());
    const { app, table } = await openGroups();
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.click(addButton());
    expect(await toasts().findByText('Adding 5 services in the background')).toBeInTheDocument();
    expect(sent.body).toEqual({ scope: 'all' });

    await leaveAndReturn(user, app);
    await waitFor(() => expect(addButton()).toBeDisabled());
    expect(addButton()).toHaveAttribute('title', 'A quick add for this supplier is already running.');
    // The picks went with the old form, and the form draws nothing about the run: its start was a toast.
    expect(screen.getByRole('checkbox', { name: 'Select Apple' })).not.toBeChecked();
    expect(screen.queryByRole('region', { name: 'Progress' })).not.toBeInTheDocument();
  });

  it.each([
    ['ended', {}],
    ['made no service', { created: 0, processed: 0 }],
    ['failed before it made a service', { status: 'failed' as const, created: 0, processed: 0 }],
  ])(
    'is not drawn when the view opens on a run that %s: no progress, no result, no toast',
    async (_name, changes) => {
      stubOver(apple(), ended(changes));
      const { table } = await openGroups();
      expect(table.getByRole('checkbox', { name: 'Select Apple' })).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Progress' })).not.toBeInTheDocument();
      expect(screen.queryByText('Progress')).not.toBeInTheDocument();
      expect(screen.queryByText(/Last quick add/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Publishing to the shop/)).not.toBeInTheDocument();
      expect(toasts().queryByText(/services? added/)).not.toBeInTheDocument();
      expect(addButton()).toHaveAttribute('title', 'Pick at least one group.');
    },
  );
});

describe('an import of single services that is on its way', () => {
  /** The import route waits until "release()" is called; "received()" counts the requests that reached it. */
  function holdImport() {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    mockServer.use(
      http.post('*/admin/suppliers/:id/import', async ({ request }) => {
        calls += 1;
        const ids = ((await request.json()) as { supplierServiceIds: number[] }).supplierServiceIds;
        await gate;
        return HttpResponse.json({ created: ids.length, updated: 0, unchanged: 0, createdServiceIds: ids });
      }),
    );
    return { release, received: () => calls };
  }

  /** Opens the Add Services view, ticks Telstra Australia Unlock and presses Add; the held import has been received when this returns. */
  async function startImport(user: User, held: ReturnType<typeof holdImport>) {
    const app = await openSuppliers(SERVICES);
    const picker = within(
      await screen.findByRole('table', { name: 'Supplier services' }, { timeout: 10_000 }),
    );
    await user.click(
      within(picker.getByText('Telstra Australia Unlock').closest('tr') as HTMLElement).getByRole('checkbox'),
    );
    await user.click(addButton());
    await waitFor(() => expect(held.received()).toBe(1));
    return app;
  }

  const kindButtons = () =>
    within(screen.getByRole('group', { name: 'Kind of service' })).getAllByRole('button');
  const question = () => screen.queryByRole('dialog', { name: 'Leave while services are being added?' });

  it('asks before the view is left, and Stay keeps the view with the kind buttons locked', async () => {
    const user = userEvent.setup();
    const held = holdImport();
    const app = await startImport(user, held);
    expect(kindButtons()).toHaveLength(4);
    for (const button of kindButtons()) expect(button).toBeDisabled();

    await user.click(views().getByRole('link', { name: 'Health & API Log' }));
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Leave while services are being added?' }),
    );
    expect(dialog.getByText(/The picked services are being added 500 at a time/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Stay' }));
    await waitFor(() => expect(question()).not.toBeInTheDocument());
    expect(app.location()).toBe(SERVICES);
    expect(screen.getByRole('table', { name: 'Supplier services' })).toBeInTheDocument();
    for (const button of kindButtons()) expect(button).toBeDisabled();
    // A locked kind button changes nothing in the address.
    await user.click(screen.getByRole('button', { name: 'Server Service' }));
    expect(app.location()).toBe(SERVICES);

    held.release();
    expect(await toasts().findByText('1 service imported', {}, { timeout: 15_000 })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Result' })).not.toBeInTheDocument();
    for (const button of kindButtons()) expect(button).toBeEnabled();
    // Nothing is on its way now: a click on a link leaves with no question.
    await user.click(views().getByRole('link', { name: 'Health & API Log' }));
    await waitFor(() => expect(app.location()).toBe(HEALTH));
    expect(question()).not.toBeInTheDocument();
  });

  it('goes on to the held link when Leave is pressed', async () => {
    const user = userEvent.setup();
    const held = holdImport();
    const app = await startImport(user, held);
    await user.click(views().getByRole('link', { name: 'Health & API Log' }));
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Leave while services are being added?' }),
    );
    await user.click(dialog.getByRole('button', { name: 'Leave' }));
    expect(
      await screen.findByRole('region', { name: 'Health and API log of Nordic GSM' }),
    ).toBeInTheDocument();
    expect(app.location()).toBe(HEALTH);
    held.release();
  });

  it('holds a click on another supplier of the strip too', async () => {
    const user = userEvent.setup();
    const held = holdImport();
    const app = await startImport(user, held);
    await user.click(
      within(screen.getByRole('navigation', { name: 'Suppliers' })).getByRole('link', {
        name: 'Gulf Server Hub',
      }),
    );
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Leave while services are being added?' }),
    );
    await user.click(dialog.getByRole('button', { name: 'Stay' }));
    expect(app.location()).toBe(SERVICES);
    held.release();
  });

  it('does not hold the Add Group view: a whole-groups run goes on in the background, so leaving it asks nothing', async () => {
    const user = userEvent.setup();
    const listing = apple();
    stubGroups(listing);
    stubRun({}, listing, run(), going());
    const { app, table } = await openGroups();
    await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
    await user.click(addButton());
    await toasts().findByText('Adding 5 services in the background');
    await user.click(views().getByRole('link', { name: 'Health & API Log' }));
    await waitFor(() => expect(app.location()).toBe(HEALTH));
    expect(question()).not.toBeInTheDocument();
  });
});

describe('a supplier that is switched off', () => {
  async function switchOff(name: string) {
    const state = await suppliersState();
    const off = state.suppliers.list().find((supplier) => supplier.name === name);
    state.suppliers.patch(off?.id as number, { status: 'disabled' });
    return off?.id as number;
  }

  it.each([
    ['services', 'Add Services'],
    ['groups', 'Add Group'],
  ])(
    'opened on %s says services cannot be added from it, with no hint about choosing one (%s)',
    async (view) => {
      const id = await switchOff('Bosphorus Unlock');
      await openSuppliers(`/suppliers?supplier=${id}&view=${view}`);
      // Its name stays on the Supplier row, so the list of suppliers has been read when this shows.
      expect(await screen.findByText('Bosphorus Unlock (switched off)')).toBeInTheDocument();
      expect(await screen.findByText('Services cannot be added from this supplier now.')).toBeInTheDocument();
      expect(screen.queryByText(/cannot be chosen/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Pick a supplier to see/)).not.toBeInTheDocument();
      expect(screen.queryByRole('table', { name: 'Supplier groups' })).not.toBeInTheDocument();
      expect(screen.queryByRole('table', { name: 'Supplier services' })).not.toBeInTheDocument();
      expect(addButton()).toBeDisabled();
    },
  );

  it('does not make the page of another supplier say anything about it', async () => {
    await switchOff('Bosphorus Unlock');
    await openGroups();
    expect(screen.queryByText(/cannot be chosen/)).not.toBeInTheDocument();
    expect(screen.queryByText('Services cannot be added from this supplier now.')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Supplier' })).not.toBeInTheDocument();
  });
});
