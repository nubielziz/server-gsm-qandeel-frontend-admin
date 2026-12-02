// Tests for the Suppliers page, run through the whole app against the feature's mock API: the title and its counts, the strip of suppliers and the
// row of views with their addresses and fallbacks, the supplier block, the Health and Connection views, the empty and error states, and what the
// staff member's permissions hide or disable. The forms, the actions and the two add views (+Add Services, +Add Group) have their own files.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import { mocks, suppliersState } from '../mocks';
import { openSuppliers } from '../test/suppliersPage';

setupMockApi();
// The page is a lazy chunk: the first test of a run waits for its modules to load, which is slow while the whole suite runs
// in parallel. Every flow here also goes through the mock API, so give them room.
vi.setConfig({ testTimeout: 20_000 });
// The shared lookup mock also answers `GET /admin/suppliers`; the feature's own routes go first.
beforeEach(() => mockServer.use(...mocks.handlers));

type User = ReturnType<typeof userEvent.setup>;

/** The strip of suppliers, once the list has loaded. */
async function stripOf() {
  return within(await screen.findByRole('navigation', { name: 'Suppliers' }, { timeout: 10_000 }));
}

/** The row of views. */
async function viewsOf() {
  return within(await screen.findByRole('navigation', { name: 'Views' }, { timeout: 10_000 }));
}

/** The block every view about one supplier starts with (name, state, buttons, banner), found by the supplier's name. */
async function topOf(name: string) {
  return within(await screen.findByRole('region', { name }, { timeout: 10_000 }));
}

/** The Health & API Log view of a supplier. */
async function healthOf(name: string) {
  return within(
    await screen.findByRole('region', { name: `Health and API log of ${name}` }, { timeout: 10_000 }),
  );
}

/** Opens the "⋯" menu of a supplier. */
async function openMenu(user: User, name: string) {
  await user.click(await screen.findByRole('button', { name: `More actions for ${name}` }));
  return within(await screen.findByRole('menu', { name: `Actions for ${name}` }));
}

describe('the title', () => {
  it('counts the suppliers that are not healthy and the ones low on balance, and has no Connect supplier button', async () => {
    await openSuppliers();
    expect(await screen.findByText(/^6 suppliers/)).toBeInTheDocument();
    expect(screen.getByText('1 not healthy')).toBeInTheDocument();
    expect(screen.getByText('1 low on prepaid balance')).toBeInTheDocument();
    // Connecting a supplier is the Add Supplier view now.
    expect(screen.queryByRole('button', { name: 'Connect supplier' })).not.toBeInTheDocument();
  });
});

describe('the strip of suppliers', () => {
  it('has one link for each supplier, named by the supplier, with a dot that only decorates', async () => {
    await openSuppliers();
    const strip = await stripOf();
    const rows = (await suppliersState()).suppliers.list();
    const links = strip.getAllByRole('link');
    expect(links).toHaveLength(6);
    for (const row of rows) {
      const link = strip.getByRole('link', { name: row.name });
      expect(link).toHaveAttribute('href', `/suppliers?supplier=${row.id}&view=health`);
      const dot = link.querySelector('.dot');
      expect(dot).not.toBeNull();
      expect(dot).toHaveAttribute('aria-hidden', 'true');
    }
    expect(strip.getByRole('link', { name: 'Nordic GSM' })).toHaveAttribute(
      'href',
      '/suppliers?supplier=1&view=health',
    );
    expect(strip.getByRole('link', { name: 'Rapid IMEI' })).toHaveAttribute(
      'href',
      '/suppliers?supplier=3&view=health',
    );
  });

  it('marks the first supplier as the current one on the bare page, and the one in the address otherwise', async () => {
    await openSuppliers();
    const strip = await stripOf();
    expect(strip.getByRole('link', { name: 'Nordic GSM' })).toHaveAttribute('aria-current', 'page');
    expect(strip.getByRole('link', { name: 'Gulf Server Hub' })).not.toHaveAttribute('aria-current');
    expect(strip.getAllByRole('link').filter((link) => link.hasAttribute('aria-current'))).toHaveLength(1);
    await topOf('Nordic GSM');
  });

  it('opens another supplier with a click and keeps the choice in the address', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers();
    await topOf('Nordic GSM');
    await user.click((await stripOf()).getByRole('link', { name: 'Rapid IMEI' }));
    expect(app.location()).toBe('/suppliers?supplier=3&view=health');
    const rapid = await topOf('Rapid IMEI');
    expect(rapid.getByRole('alert')).toHaveTextContent('Success rate fell to 35% in the last hour');
    const strip = await stripOf();
    expect(strip.getByRole('link', { name: 'Rapid IMEI' })).toHaveAttribute('aria-current', 'page');
    expect(strip.getByRole('link', { name: 'Nordic GSM' })).not.toHaveAttribute('aria-current');
    expect(screen.queryByRole('region', { name: 'Nordic GSM' })).not.toBeInTheDocument();
  });

  it('keeps the open view when another supplier is chosen', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers('/suppliers?supplier=1&view=connection');
    expect(await screen.findByRole('form', { name: 'Connection of Nordic GSM' })).toBeInTheDocument();
    const strip = await stripOf();
    expect(strip.getByRole('link', { name: 'Gulf Server Hub' })).toHaveAttribute(
      'href',
      '/suppliers?supplier=2&view=connection',
    );
    await user.click(strip.getByRole('link', { name: 'Gulf Server Hub' }));
    expect(await screen.findByRole('form', { name: 'Connection of Gulf Server Hub' })).toBeInTheDocument();
    expect(app.location()).toBe('/suppliers?supplier=2&view=connection');
  });

  it('has no current supplier on the Add Supplier view, and its links open the supplier’s health', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers('/suppliers?supplier=1&view=add');
    expect(await screen.findByRole('form', { name: 'Add Supplier' })).toBeInTheDocument();
    const strip = await stripOf();
    expect(strip.getAllByRole('link').filter((link) => link.hasAttribute('aria-current'))).toHaveLength(0);
    expect(strip.getByRole('link', { name: 'Gulf Server Hub' })).toHaveAttribute(
      'href',
      '/suppliers?supplier=2&view=health',
    );
    await user.click(strip.getByRole('link', { name: 'Gulf Server Hub' }));
    await healthOf('Gulf Server Hub');
    expect(app.location()).toBe('/suppliers?supplier=2&view=health');
  });
});

describe('the row of views', () => {
  it('lists Add Supplier, Health & API Log, Connection, Add Services and Add Group, with a plus that only decorates', async () => {
    await openSuppliers();
    const views = await viewsOf();
    const links = views.getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      '+Add Supplier',
      'Health & API Log',
      'Connection',
      '+Add Services',
      '+Add Group',
    ]);
    // The plus is not part of the link's name.
    const add = views.getByRole('link', { name: 'Add Supplier' });
    expect(add.querySelector('span')).toHaveAttribute('aria-hidden', 'true');
    expect(add.querySelector('span')).toHaveTextContent('+');
    expect(add).toHaveAttribute('href', '/suppliers?supplier=1&view=add');
    expect(views.getByRole('link', { name: 'Health & API Log' })).toHaveAttribute(
      'href',
      '/suppliers?supplier=1&view=health',
    );
    expect(views.getByRole('link', { name: 'Connection' })).toHaveAttribute(
      'href',
      '/suppliers?supplier=1&view=connection',
    );
    const services = views.getByRole('link', { name: 'Add Services' });
    expect(services).toHaveAttribute('href', '/suppliers?supplier=1&view=services');
    expect(services.querySelector('span')).toHaveAttribute('aria-hidden', 'true');
    const group = views.getByRole('link', { name: 'Add Group' });
    expect(group).toHaveAttribute('href', '/suppliers?supplier=1&view=groups');
    expect(group.querySelector('span')).toHaveAttribute('aria-hidden', 'true');
    // The plus is for what adds something: Health & API Log and Connection have none.
    expect(views.getByRole('link', { name: 'Connection' }).querySelector('span')).toBeNull();
  });

  it('opens the health of the first supplier on the bare page, and marks Health & API Log as the current view', async () => {
    await openSuppliers();
    await healthOf('Nordic GSM');
    const views = await viewsOf();
    expect(views.getByRole('link', { name: 'Health & API Log' })).toHaveAttribute('aria-current', 'page');
    expect(views.getAllByRole('link').filter((link) => link.hasAttribute('aria-current'))).toHaveLength(1);
  });

  it('opens each view from its link and writes it in the address', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers('/suppliers?supplier=2');
    await healthOf('Gulf Server Hub');
    const click = async (name: string) => user.click((await viewsOf()).getByRole('link', { name }));

    await click('Connection');
    expect(await screen.findByRole('form', { name: 'Connection of Gulf Server Hub' })).toBeInTheDocument();
    expect(app.location()).toBe('/suppliers?supplier=2&view=connection');
    expect((await viewsOf()).getByRole('link', { name: 'Connection' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await click('Add Services');
    expect(
      await screen.findByRole('heading', { name: 'Add services from Gulf Server Hub' }),
    ).toBeInTheDocument();
    expect(app.location()).toBe('/suppliers?supplier=2&view=services');
    expect((await viewsOf()).getByRole('link', { name: 'Add Services' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await click('Add Group');
    expect(
      await screen.findByRole('heading', { name: 'Add groups from Gulf Server Hub' }),
    ).toBeInTheDocument();
    expect(app.location()).toBe('/suppliers?supplier=2&view=groups');
    expect((await viewsOf()).getByRole('link', { name: 'Add Group' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect((await viewsOf()).getByRole('link', { name: 'Add Services' })).not.toHaveAttribute('aria-current');

    await click('Add Supplier');
    expect(await screen.findByRole('form', { name: 'Add Supplier' })).toBeInTheDocument();
    expect(app.location()).toBe('/suppliers?supplier=2&view=add');
    expect((await viewsOf()).getByRole('link', { name: 'Add Supplier' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await click('Health & API Log');
    await healthOf('Gulf Server Hub');
    expect(app.location()).toBe('/suppliers?supplier=2&view=health');
  });

  it('puts the supplier block on the four views of a supplier and not on Add Supplier', async () => {
    const user = userEvent.setup();
    await openSuppliers();
    await topOf('Nordic GSM');
    for (const name of ['Connection', 'Add Services', 'Add Group']) {
      await user.click((await viewsOf()).getByRole('link', { name }));
      await topOf('Nordic GSM');
    }
    await user.click((await viewsOf()).getByRole('link', { name: 'Add Supplier' }));
    await screen.findByRole('form', { name: 'Add Supplier' });
    expect(screen.queryByRole('region', { name: 'Nordic GSM' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Test connection' })).not.toBeInTheDocument();
  });
});

describe('the address', () => {
  it('opens the supplier named in the address, on its health', async () => {
    await openSuppliers('/suppliers?supplier=2');
    const health = await healthOf('Gulf Server Hub');
    expect(health.getByText('Below the $150 minimum')).toBeInTheDocument();
    expect((await stripOf()).getByRole('link', { name: 'Gulf Server Hub' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('falls back to the first supplier for an id that does not exist', async () => {
    await openSuppliers('/suppliers?supplier=99');
    await healthOf('Nordic GSM');
    expect((await stripOf()).getByRole('link', { name: 'Nordic GSM' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('falls back to the first supplier for an id that is not a number', async () => {
    await openSuppliers('/suppliers?supplier=abc&view=connection');
    expect(await screen.findByRole('form', { name: 'Connection of Nordic GSM' })).toBeInTheDocument();
  });

  it('falls back to the health view for a view that does not exist', async () => {
    await openSuppliers('/suppliers?supplier=3&view=nonsense');
    await healthOf('Rapid IMEI');
    expect((await viewsOf()).getByRole('link', { name: 'Health & API Log' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('falls back to the health view when the role may not add a supplier, and offers no Add Supplier link', async () => {
    await openSuppliers('/suppliers?supplier=1&view=add', { permissions: ['suppliers:read'] });
    await healthOf('Nordic GSM');
    const views = await viewsOf();
    expect(views.queryByRole('link', { name: 'Add Supplier' })).not.toBeInTheDocument();
    expect(views.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Health & API Log',
      'Connection',
      '+Add Services',
      '+Add Group',
    ]);
    expect(screen.queryByRole('form', { name: 'Add Supplier' })).not.toBeInTheDocument();
  });
});

describe('no suppliers', () => {
  const noSuppliers = () =>
    mockServer.use(
      http.get('*/admin/suppliers', () => HttpResponse.json([], { headers: { 'x-total-count': '0' } })),
    );

  it('opens the Add Supplier view at once for staff who may connect one, with no strip', async () => {
    noSuppliers();
    await openSuppliers();
    expect(await screen.findByRole('form', { name: 'Add Supplier' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Add Supplier' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Suppliers' })).not.toBeInTheDocument();
    const views = await viewsOf();
    expect(views.getAllByRole('link').map((link) => link.textContent)).toEqual(['+Add Supplier']);
    expect(views.getByRole('link', { name: 'Add Supplier' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('No suppliers connected')).not.toBeInTheDocument();
  });

  it('opens Add Supplier for an address that names a view of a supplier too', async () => {
    noSuppliers();
    await openSuppliers('/suppliers?supplier=3&view=connection');
    expect(await screen.findByRole('form', { name: 'Add Supplier' })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: /^Connection of/ })).not.toBeInTheDocument();
  });

  it('says there are none to staff who may not connect one, with no links', async () => {
    noSuppliers();
    await openSuppliers('/suppliers', { permissions: ['suppliers:read'] });
    expect(await screen.findByText('No suppliers connected')).toBeInTheDocument();
    expect(screen.getByText(/Ask an owner to connect one/)).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Suppliers' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Views' })).not.toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Add Supplier' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Connect supplier' })).not.toBeInTheDocument();
  });
});

describe('the supplier block', () => {
  it('has the name, the state, the API type and host, and the buttons', async () => {
    await openSuppliers();
    const top = await topOf('Nordic GSM');
    expect(top.getByRole('heading', { level: 2, name: 'Nordic GSM' })).toBeInTheDocument();
    expect(top.getByText('Healthy')).toBeInTheDocument();
    expect(top.getByText(/Dhru Fusion 6\.1 · api\.nordicgsm\.example/)).toBeInTheDocument();
    expect(top.getByRole('button', { name: 'Test connection' })).toBeEnabled();
    expect(top.getByRole('button', { name: 'Sync now' })).toBeEnabled();
    expect(top.getByRole('button', { name: 'More actions for Nordic GSM' })).toBeInTheDocument();
    expect(top.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('warns about a degraded supplier with the button that moves its orders', async () => {
    await openSuppliers('/suppliers?supplier=3');
    const rapid = await topOf('Rapid IMEI');
    expect(rapid.getByText('Degraded')).toBeInTheDocument();
    expect(rapid.getByRole('alert')).toHaveTextContent('Success rate fell to 35% in the last hour');
    expect(rapid.getByRole('button', { name: /Reroute 10 open orders/ })).toBeInTheDocument();
  });

  it('says a supplier is not responding when its health is down', async () => {
    (await suppliersState()).suppliers.patch(1, { health: 'down' });
    await openSuppliers();
    const nordic = await topOf('Nordic GSM');
    expect(await nordic.findByRole('alert')).toHaveTextContent('Nordic GSM is not responding');
    expect(nordic.getByText('Down')).toBeInTheDocument();
  });

  it('does not warn about a disabled supplier, whatever its health, and stops counting it as unhealthy', async () => {
    (await suppliersState()).suppliers.patch(3, { status: 'disabled' });
    await openSuppliers('/suppliers?supplier=3');
    const rapid = await topOf('Rapid IMEI');
    expect(await rapid.findByText('Disabled')).toBeInTheDocument();
    expect(rapid.queryByRole('alert')).not.toBeInTheDocument();
    expect(await screen.findByText(/, all healthy/)).toBeInTheDocument();
  });

  it('is on the Connection, Add Services and Add Group views as well', async () => {
    await openSuppliers('/suppliers?supplier=3&view=connection');
    const rapid = await topOf('Rapid IMEI');
    expect(rapid.getByRole('alert')).toHaveTextContent('Success rate fell to 35% in the last hour');
    expect(rapid.getByRole('button', { name: 'Sync now' })).toBeInTheDocument();
  });

  it.each(['services', 'groups'])(
    'is above the add form of the %s view, which has no table of services',
    async (view) => {
      await openSuppliers(`/suppliers?supplier=3&view=${view}`);
      const rapid = await topOf('Rapid IMEI');
      expect(rapid.getByRole('button', { name: 'Sync now' })).toBeInTheDocument();
      // The services the supplier already feeds are not listed here any more, nor are their Publish and Edit links buttons.
      expect(screen.queryByRole('table', { name: /^Services using/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Publish to the shop…' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Edit links of / })).not.toBeInTheDocument();
    },
  );
});

describe('the menu', () => {
  it('takes Edit connection to the Connection view, with no dialog', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers('/suppliers?supplier=3');
    await topOf('Rapid IMEI');
    await user.click((await openMenu(user, 'Rapid IMEI')).getByRole('menuitem', { name: 'Edit connection' }));
    expect(await screen.findByRole('form', { name: 'Connection of Rapid IMEI' })).toBeInTheDocument();
    expect(app.location()).toBe('/suppliers?supplier=3&view=connection');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect((await viewsOf()).getByRole('link', { name: 'Connection' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('has the same Edit connection item on the other views, and no dots after it', async () => {
    const user = userEvent.setup();
    const app = await openSuppliers('/suppliers?supplier=1&view=services');
    await topOf('Nordic GSM');
    const menu = await openMenu(user, 'Nordic GSM');
    expect(menu.queryByRole('menuitem', { name: 'Edit connection…' })).not.toBeInTheDocument();
    await user.click(menu.getByRole('menuitem', { name: 'Edit connection' }));
    expect(await screen.findByRole('form', { name: 'Connection of Nordic GSM' })).toBeInTheDocument();
    expect(app.location()).toBe('/suppliers?supplier=1&view=connection');
  });
});

describe('the Health & API Log view', () => {
  it('shows the four figures, with the link to the supplier’s open orders', async () => {
    await openSuppliers();
    const health = await healthOf('Nordic GSM');
    const stat = (label: string) => health.getByText(label).parentElement as HTMLElement;
    expect(stat('Success, last hour')).toHaveTextContent('97.8%24 h average 98.4%');
    expect(stat('Latency p50 / p95')).toHaveTextContent('310 ms / 806 msMedian and slowest 5%');
    expect(stat('Open orders')).toHaveTextContent('173 need review · View');
    expect(health.getByRole('link', { name: 'View' })).toHaveAttribute('href', '/orders?supplierId=1');
    expect(stat('Prepaid balance')).toHaveTextContent(
      /\$1,850\.00About \d+ days of volume at the 7-day rate/,
    );
  });

  it('colours a slow success rate', async () => {
    await openSuppliers('/suppliers?supplier=3');
    const health = await healthOf('Rapid IMEI');
    expect(health.getByText('35.3%')).toHaveClass('text-serious-fg');
  });

  it('colours a balance under the alert and says it is below the minimum', async () => {
    await openSuppliers('/suppliers?supplier=2');
    const health = await healthOf('Gulf Server Hub');
    expect(health.getByText('Below the $150 minimum')).toHaveClass('text-warn-fg');
    expect(health.getByText('Prepaid balance').parentElement).toHaveTextContent(
      /\$38\.40Below the \$150 minimum/,
    );
  });

  it('keeps the figures and the log when the detail cannot be read, and recovers with Retry', async () => {
    const user = userEvent.setup();
    let failing = true;
    mockServer.use(
      http.get('*/admin/suppliers/:id', () =>
        failing
          ? problem(403, 'FORBIDDEN', 'No permission', 'The detail is closed for your role.')
          : undefined,
      ),
    );
    await openSuppliers();
    const health = await healthOf('Nordic GSM');
    expect(await health.findByText('Could not load the history')).toBeInTheDocument();
    expect(health.getByText('The detail is closed for your role.')).toBeInTheDocument();
    expect(health.getByText('97.8%')).toBeInTheDocument();
    expect(await health.findByRole('table', { name: 'Recent API calls' })).toBeInTheDocument();
    expect(health.queryByRole('img', { name: /^Line chart/ })).not.toBeInTheDocument();
    // The block above still has the name and the buttons.
    expect(await topOf('Nordic GSM')).toBeDefined();

    failing = false;
    await user.click(health.getByRole('button', { name: 'Retry' }));
    expect(await health.findByRole('img', { name: /^Line chart: hourly success rate/ })).toBeInTheDocument();
    expect(health.queryByText('Could not load the history')).not.toBeInTheDocument();
  });

  it('draws the two charts of the last 24 hours with a table of the same numbers', async () => {
    await openSuppliers();
    const health = await healthOf('Nordic GSM');
    expect(
      await health.findByRole('img', {
        name: /^Line chart: hourly success rate for Nordic GSM.*Latest 97\.8%/,
      }),
    ).toBeInTheDocument();
    expect(
      health.getByRole('img', { name: /^Line chart: hourly median latency for Nordic GSM/ }),
    ).toBeInTheDocument();
    const table = health.getByRole('table', { name: 'Hourly success and latency for Nordic GSM' });
    expect(within(table).getAllByRole('row')).toHaveLength(25);
  });

  it('adds a line from the supplier report for staff who can read reports', async () => {
    await openSuppliers();
    const line = await screen.findByLabelText('Supplier report');
    expect(line).toHaveTextContent(
      /Last 7 days · \d+ orders · \$[\d,.]+ spent · [\d.]+% rejected · .+ average/,
    );
  });

  it('says why the report line is missing when the report cannot be read', async () => {
    mockServer.use(
      http.get('*/admin/reports/suppliers', () =>
        problem(403, 'FORBIDDEN', 'No permission', 'Reports are closed for your role.'),
      ),
    );
    await openSuppliers();
    expect(
      await screen.findByText(/Supplier report unavailable: Reports are closed for your role\./),
    ).toBeInTheDocument();
  });
});

describe('the Connection view', () => {
  it('shows the connection with a hint of the key and no way to copy it', async () => {
    await openSuppliers('/suppliers?supplier=1&view=connection');
    const form = within(await screen.findByRole('form', { name: 'Connection of Nordic GSM' }));
    const connection = within(
      form.getByRole('heading', { name: 'Connection' }).parentElement?.parentElement as HTMLElement,
    );
    expect(connection.getByText('https://api.nordicgsm.example')).toBeInTheDocument();
    expect(connection.getByText('sk_57••••••••')).toBeInTheDocument();
    expect(connection.getByText('Never shown again')).toBeInTheDocument();
    expect(connection.getByText('$150 prepaid')).toBeInTheDocument();
    expect(connection.getByText('5 at a time, 60 per minute, 15 s timeout')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /copy api key/i })).not.toBeInTheDocument();
    // The form that changes it is beside it.
    expect(form.getByRole('heading', { name: 'Edit connection' })).toBeInTheDocument();
  });
});

describe('loading and error states', () => {
  it('shows the server’s error with Retry, and loads the suppliers when Retry works', async () => {
    const user = userEvent.setup();
    let failing = true;
    mockServer.use(
      http.get('*/admin/suppliers', () =>
        failing
          ? problem(500, 'SUPPLIERS_FAILED', 'Suppliers are not available', 'The database is restarting.')
          : undefined,
      ),
    );
    await openSuppliers();
    // A server error is read once more before the page gives up (the app's retry rule), so allow for that wait.
    expect(
      await screen.findByText('Could not load the suppliers', {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('The database is restarting.')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Suppliers' })).not.toBeInTheDocument();
    failing = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await healthOf('Nordic GSM');
    expect(await stripOf()).toBeDefined();
  });
});

describe('permissions', () => {
  it('lets a read-only staff member look, and disables every action with the permission it needs', async () => {
    await openSuppliers('/suppliers', { permissions: ['suppliers:read'] });
    const top = await topOf('Nordic GSM');
    for (const name of ['Test connection', 'Sync now']) {
      const button = top.getByRole('button', { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('title', 'You need the suppliers:update permission');
    }
    // No Connect supplier button on the page, and no Add Supplier link: both need suppliers:create.
    expect(screen.queryByRole('button', { name: 'Connect supplier' })).not.toBeInTheDocument();
    expect((await viewsOf()).queryByRole('link', { name: 'Add Supplier' })).not.toBeInTheDocument();
    // No report permission, no report line; no orders permission, no link to the orders and plain order numbers in the log.
    const health = await healthOf('Nordic GSM');
    expect(screen.queryByLabelText('Supplier report')).not.toBeInTheDocument();
    expect(health.queryByRole('link', { name: 'View' })).not.toBeInTheDocument();
    const log = within(await health.findByRole('table', { name: 'Recent API calls' }));
    expect(log.queryByRole('button', { name: /^#\d+$/ })).not.toBeInTheDocument();
  });

  it('disables the menu items that need a permission the staff member lacks', async () => {
    const user = userEvent.setup();
    await openSuppliers('/suppliers', { permissions: ['suppliers:read'] });
    await topOf('Nordic GSM');
    const menu = await openMenu(user, 'Nordic GSM');
    expect(menu.getByRole('menuitem', { name: 'Copy base URL' })).toBeEnabled();
    for (const name of [
      'See its orders',
      'Reroute open orders…',
      'Edit connection',
      'Disable supplier…',
      'Delete supplier…',
    ]) {
      expect(menu.getByRole('menuitem', { name })).toBeDisabled();
    }
  });

  it('opens the page for a role that only reads suppliers', async () => {
    await openSuppliers('/suppliers', { permissions: ['suppliers:read'] });
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Suppliers' })).toBeInTheDocument(),
    );
    await healthOf('Nordic GSM');
  });
});
