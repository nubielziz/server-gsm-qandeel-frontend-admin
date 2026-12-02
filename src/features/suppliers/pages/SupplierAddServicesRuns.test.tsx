// Tests for the whole-groups run and the single-services import of the Add Services view (decision 046), the cases of the old Quick add dialog that
// still apply: the publishing line of a run started with Put on the shop, a run shown again after the view was left, the guard that holds the view
// while services are being added, and a switched off supplier. Where a test needs a group list or a run the seed does not hold, it answers the route.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublishRun } from '@/features/storefront';
import { mockServer } from '@/mocks/node';
import { setupMockApi } from '@/test/renderApp';
import { mocks, suppliersState } from '../mocks';
import { addButton, chooseWay, type User } from '../test/addFromSupplier';
import { openSuppliers } from '../test/suppliersPage';
import type { QuickAddRun, ServiceGroup } from '../types';

setupMockApi();
vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => mockServer.use(...mocks.handlers));

type App = Awaited<ReturnType<typeof openSuppliers>>;
type Scope = ReturnType<typeof within>;

const SERVICES = '/suppliers?supplier=1&view=services';
const HEALTH = '/suppliers?supplier=1&view=health';
const MINUTE = 60_000;
const NOT_PREPARED = 'The shop preview was not prepared.';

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
  publish: 'listed',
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

/** The Quick add run as it reads once it is over. "finishedAt" decides how long ago that was. */
const ended = (changes: Partial<QuickAddRun> = {}) =>
  run({
    status: 'succeeded',
    processed: 5,
    created: 5,
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    ...changes,
  });

const publishRun = (
  changes: Partial<PublishRun> = {},
  counts: Partial<PublishRun['counts']> = {},
): PublishRun => ({
  id: 11,
  status: 'succeeded',
  source: 'quick_add',
  quickAddRunId: 9,
  scope: { kind: 'quickAddRun', runId: 9 },
  listed: true,
  auto: true,
  total: 10,
  counts: {
    ready: 0,
    review: 0,
    blocked: 0,
    included: 7,
    noRule: 0,
    published: 7,
    skipped: 3,
    refused: 0,
    pending: 0,
    ...counts,
  },
  switch: { status: null, listed: null, switched: 0, skipped: 0, error: null },
  replacedBy: null,
  error: null,
  requestedBy: null,
  requestedByName: null,
  createdAt: new Date().toISOString(),
  preparedAt: new Date().toISOString(),
  startedAt: new Date().toISOString(),
  finishedAt: new Date().toISOString(),
  ...changes,
});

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

/** Answers the list of active shop price rules with "count" rows: none locks the shop choice, one or more leave it open. */
const stubRules = (count: number) =>
  mockServer.use(
    http.get('*/admin/retail-price-rules', () =>
      HttpResponse.json(
        Array.from({ length: count }, (_, index) => ({ id: index + 1 })),
        { headers: { 'x-total-count': String(count) } },
      ),
    ),
  );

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

/** The publish runs route answers "answer()" for each read; "reads" keeps the address of every read. */
function stubPublishRuns(answer: (read: number) => PublishRun[]) {
  const reads: URL[] = [];
  mockServer.use(
    http.get('*/admin/publish-runs', ({ request }) => {
      reads.push(new URL(request.url));
      const rows = answer(reads.length);
      return HttpResponse.json(rows, { headers: { 'x-total-count': String(rows.length) } });
    }),
  );
  return reads;
}

/** "Prepare the shop preview" is sent on to the storefront mock; "sent.body" keeps what it was asked for. */
function watchPrepare(sent: { body?: unknown }) {
  mockServer.use(
    http.post('*/admin/publish-runs', async ({ request }) => {
      sent.body = await request.clone().json();
      return undefined;
    }),
  );
}

/** Opens the Add Services view of Nordic GSM (whole groups) and waits for its groups table. */
async function openGroups(options: { permissions?: string[] } = {}) {
  const app = await openSuppliers(SERVICES, options);
  const table = within(await screen.findByRole('table', { name: 'Supplier groups' }, { timeout: 10_000 }));
  return { app, table };
}

/** The row of views, by its links. */
const views = () => within(screen.getByRole('navigation', { name: 'Views' }));

/** Goes to Health & API Log and back to Add Services by the row of views: the form is built again. */
async function leaveAndReturn(user: User, app: App) {
  await user.click(views().getByRole('link', { name: 'Health & API Log' }));
  expect(await screen.findByRole('region', { name: 'Health and API log of Nordic GSM' })).toBeInTheDocument();
  expect(screen.queryByRole('table', { name: 'Supplier groups' })).not.toBeInTheDocument();
  expect(app.location()).toBe(HEALTH);
  await user.click(views().getByRole('link', { name: 'Add Services' }));
  await waitFor(() => expect(app.location()).toBe(SERVICES));
}

/** Waits for the shop choice to settle on Yes (it follows the active rule), ticks Apple and presses Add. */
async function addApple(user: User, table: Scope, { shop = true } = {}) {
  if (shop) {
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Put on the shop' })).toHaveAttribute('aria-checked', 'true'),
    );
  }
  await user.click(table.getByRole('checkbox', { name: 'Select Apple' }));
  await user.click(addButton());
}

/** The Progress area once the run is over: it says what was added. */
async function progressOfEnded() {
  const progress = within(await screen.findByRole('region', { name: 'Progress' }, { timeout: 10_000 }));
  expect(await progress.findByText('5 services added', {}, { timeout: 10_000 })).toBeInTheDocument();
  return progress;
}

/** The paragraph that holds "Publishing to the shop:", as one element. */
async function publishingLine(area: Scope) {
  const label = await area.findByText('Publishing to the shop:', {}, { timeout: 5_000 });
  return label.closest('p') as HTMLElement;
}

describe('a run started with Put on the shop', () => {
  it('shows its publishing line when it ends, with a link to the publish run', async () => {
    const user = userEvent.setup();
    const listing = apple();
    const sent: { body?: unknown } = {};
    stubRules(1);
    stubGroups(listing);
    stubRun(sent, listing, run(), ended());
    const reads = stubPublishRuns(() => [publishRun()]);
    const { table } = await openGroups();
    await addApple(user, table);

    const progress = await progressOfEnded();
    const line = await publishingLine(progress);
    await waitFor(() =>
      expect(line).toHaveTextContent('Publishing to the shop: 7 on the shop, 3 need a look.'),
    );
    expect(within(line).getByRole('link', { name: 'Open the run' })).toHaveAttribute(
      'href',
      '/products?view=publish&run=11',
    );
    expect(sent.body).toEqual({ scope: 'all', publish: { listed: true } });
    expect(reads[0].searchParams.get('quickAddRunId')).toBe('9');
    expect(progress.queryByRole('button', { name: 'Prepare the shop preview' })).not.toBeInTheDocument();
  });

  it('says preparing while the server has made no publish run yet', async () => {
    const user = userEvent.setup();
    const listing = apple();
    stubRules(1);
    stubGroups(listing);
    stubRun({}, listing, run(), ended());
    const reads = stubPublishRuns(() => []);
    const { table } = await openGroups();
    await addApple(user, table);

    const progress = await progressOfEnded();
    expect(await publishingLine(progress)).toHaveTextContent('Publishing to the shop: preparing');
    expect(progress.queryByRole('button', { name: 'Prepare the shop preview' })).not.toBeInTheDocument();
    expect(reads[0].searchParams.get('_start')).toBe('0');
    expect(reads[0].searchParams.get('_end')).toBe('1');
  });

  it('is shown again, with its line, after the view was left and opened again', async () => {
    const user = userEvent.setup();
    const listing = apple();
    stubRules(1);
    stubGroups(listing);
    stubRun({}, listing, run(), ended());
    const reads = stubPublishRuns(() => [publishRun()]);
    const { app, table } = await openGroups();
    await addApple(user, table);
    const first = await progressOfEnded();
    await waitFor(async () =>
      expect(await publishingLine(first)).toHaveTextContent('7 on the shop, 3 need a look.'),
    );

    await leaveAndReturn(user, app);
    const again = within(await screen.findByRole('region', { name: 'Progress' }, { timeout: 10_000 }));
    expect(await again.findByText('5 services added', {}, { timeout: 10_000 })).toBeInTheDocument();
    const line = await publishingLine(again);
    await waitFor(() =>
      expect(line).toHaveTextContent('Publishing to the shop: 7 on the shop, 3 need a look.'),
    );
    expect(within(line).getByRole('link', { name: 'Open the run' })).toHaveAttribute(
      'href',
      '/products?view=publish&run=11',
    );
    expect(reads.every((read) => read.searchParams.get('quickAddRunId') === '9')).toBe(true);
    // The picks went with the old form.
    expect(screen.getByRole('checkbox', { name: 'Select Apple' })).not.toBeChecked();
  });

  it('keeps Prepare the shop preview, after coming back, for a run whose preview was never made', async () => {
    const user = userEvent.setup();
    const prepared: { body?: unknown } = {};
    // Quick add run 1 is one the storefront mock knows (8 services), so the real route answers the new publish run.
    stubOver(apple(), ended({ id: 1, finishedAt: new Date(Date.now() - 5 * MINUTE).toISOString() }));
    stubPublishRuns(() => []);
    watchPrepare(prepared);
    const { app } = await openGroups();
    expect(await screen.findByText(NOT_PREPARED, {}, { timeout: 5_000 })).toBeInTheDocument();

    await leaveAndReturn(user, app);
    expect(await screen.findByText(NOT_PREPARED, {}, { timeout: 5_000 })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Prepare the shop preview' }));
    await waitFor(() => expect(prepared.body).toEqual({ scope: { kind: 'quickAddRun', runId: 1 } }));
    await waitFor(() => expect(app.location()).toBe('/products?view=publish&run=8'), { timeout: 10_000 });
  });

  it('opens on its result with the line, for a run that failed after it made some services', async () => {
    const error = 'The run stopped before it finished.';
    stubOver(apple(), ended({ status: 'failed', created: 3, processed: 3, error }));
    const reads = stubPublishRuns(() => [publishRun({}, { published: 3, skipped: 0, pending: 7 })]);
    await openGroups();
    const progress = within(await screen.findByRole('region', { name: 'Progress' }, { timeout: 10_000 }));
    const line = await publishingLine(progress);
    await waitFor(() =>
      expect(line).toHaveTextContent('Publishing to the shop: 3 on the shop, 7 need a look.'),
    );
    expect(progress.getByText(error)).toBeInTheDocument();
    expect(reads[0].searchParams.get('quickAddRunId')).toBe('9');
  });

  it('keeps Prepare the shop preview for a failed run whose publish run was never made', async () => {
    const user = userEvent.setup();
    const prepared: { body?: unknown } = {};
    stubOver(
      apple(),
      ended({
        id: 1,
        status: 'failed',
        created: 3,
        processed: 3,
        error: 'The run stopped before it finished.',
        finishedAt: new Date(Date.now() - 5 * MINUTE).toISOString(),
      }),
    );
    stubPublishRuns(() => []);
    watchPrepare(prepared);
    const { app } = await openGroups();
    expect(await screen.findByText(NOT_PREPARED, {}, { timeout: 5_000 })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Prepare the shop preview' }));
    await waitFor(() => expect(prepared.body).toEqual({ scope: { kind: 'quickAddRun', runId: 1 } }));
    await waitFor(() => expect(app.location()).toBe('/products?view=publish&run=8'), { timeout: 10_000 });
  });

  it('locks Prepare the shop preview without storefront:create, naming the permission', async () => {
    stubOver(apple(), ended({ finishedAt: new Date(Date.now() - 5 * MINUTE).toISOString() }));
    stubPublishRuns(() => []);
    await openGroups({
      permissions: ['suppliers:read', 'catalog:create', 'storefront:read', 'storefront:publish'],
    });
    const button = await screen.findByRole('button', { name: 'Prepare the shop preview' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', 'You need the storefront:create permission');
  });
});

describe('a run that did not ask to publish', () => {
  it('shows no publishing line, reads no publish run, and is not shown again after coming back', async () => {
    const user = userEvent.setup();
    const listing = apple();
    const sent: { body?: unknown } = {};
    // No shop price rule is active: the shop choice is locked at No, so the start does not ask for publishing.
    stubRules(0);
    stubGroups(listing);
    stubRun(sent, listing, run({ publish: 'none' }), ended({ publish: 'none' }));
    const reads = stubPublishRuns(() => []);
    const { app, table } = await openGroups();
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Put on the shop' })).toBeDisabled());
    await addApple(user, table, { shop: false });

    const progress = await progressOfEnded();
    expect(sent.body).toEqual({ scope: 'all' });
    expect(progress.queryByText('Publishing to the shop:')).not.toBeInTheDocument();
    expect(reads).toHaveLength(0);

    // The server now offers one more group: seeing it means the form read the answer again after the return.
    listing.groups = [group('imei', 'Apple', 0), group('imei', 'Samsung', 3)];
    await leaveAndReturn(user, app);
    expect(await screen.findByRole('checkbox', { name: 'Select Samsung' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Progress' })).not.toBeInTheDocument();
    expect(screen.queryByText('5 services added')).not.toBeInTheDocument();
    expect(screen.queryByText('Publishing to the shop:')).not.toBeInTheDocument();
    expect(reads).toHaveLength(0);
  });

  it.each([
    ['did not ask to publish', { publish: 'none' as const }],
    ['made no service', { created: 0, processed: 0 }],
    ['failed before it made a service', { status: 'failed' as const, created: 0, processed: 0 }],
  ])(
    'is not shown when the view opens on a run that %s, and asks for no publish run',
    async (_name, changes) => {
      stubOver(apple(), ended(changes));
      const reads = stubPublishRuns(() => []);
      const { table } = await openGroups();
      expect(table.getByRole('checkbox', { name: 'Select Apple' })).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Progress' })).not.toBeInTheDocument();
      expect(screen.queryByText('Publishing to the shop:')).not.toBeInTheDocument();
      expect(reads).toHaveLength(0);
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

  /** Opens the view on single services, ticks Telstra Australia Unlock and presses Add; the held import has been received when this returns. */
  async function startImport(user: User, held: ReturnType<typeof holdImport>) {
    stubRules(0);
    const app = await openSuppliers(SERVICES);
    await screen.findByRole('table', { name: 'Supplier groups' }, { timeout: 10_000 });
    await chooseWay(user, 'services');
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
    const result = within(await screen.findByRole('region', { name: 'Result' }, { timeout: 15_000 }));
    expect(await result.findByText('1 service added')).toBeInTheDocument();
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
});

describe('a supplier that is switched off', () => {
  async function switchOff(name: string) {
    const state = await suppliersState();
    const off = state.suppliers.list().find((supplier) => supplier.name === name);
    state.suppliers.patch(off?.id as number, { status: 'disabled' });
    return off?.id as number;
  }

  it('opened on Add Services says services cannot be added from it, with no hint about choosing one', async () => {
    const id = await switchOff('Bosphorus Unlock');
    await openSuppliers(`/suppliers?supplier=${id}&view=services`);
    // Its name stays on the Supplier row, so the list of suppliers has been read when this shows.
    expect(await screen.findByText('Bosphorus Unlock (switched off)')).toBeInTheDocument();
    expect(await screen.findByText('Services cannot be added from this supplier now.')).toBeInTheDocument();
    expect(screen.queryByText(/cannot be chosen/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Pick a supplier to see/)).not.toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Supplier groups' })).not.toBeInTheDocument();
    expect(addButton()).toBeDisabled();
  });

  it('does not make the page of another supplier say anything about it', async () => {
    await switchOff('Bosphorus Unlock');
    await openGroups();
    expect(screen.queryByText(/cannot be chosen/)).not.toBeInTheDocument();
    expect(screen.queryByText('Services cannot be added from this supplier now.')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Supplier' })).not.toBeInTheDocument();
  });
});
