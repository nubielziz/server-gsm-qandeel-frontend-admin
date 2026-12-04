// Tests for the Home sections dialog: Add section for each source and for a row of pictures, the group field's search, the service picker
// (search, add, the Picked mark, the counter and its lock at 24, remove, reorder, "Not on sale"), Edit (only what changed is sent, the kind
// is read only, moving away from hand-picked and back keeps the picks) and the server's refusals under their fields. Run through the whole
// app against the dev mock API. A drop is made through the DndContext's own `onDragEnd`, as in BannersOrder.test.tsx.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import type { HomeSectionService } from '../types';
import { SECTIONS_FULL_WORDS } from '../lib/homeSections';
import {
  SEED_TITLES as SEED,
  cardOf,
  listOf,
  openEdit,
  openSections,
  sectionRow,
  sectionTitles,
} from '../test/homeSections';
import { dropCard } from '../test/dnd';
import { recordRequests } from '../test/requests';
import { dialogOf } from '../test/storefrontPage';

vi.mock('@dnd-kit/core', async (original) => (await import('../test/dnd')).spyOnDndContext(await original()));

setupMockApi();
vi.setConfig({ testTimeout: 30_000 });
afterEach(() => vi.restoreAllMocks());

// The services and groups of the mock: the demo's, with their ids (AT&T USA Premier Unlock 5, T-Mobile 6, EE UK 9, Xiaomi Mi Account Clean 14
// which is switched off; the group Carrier unlock 4, Credits 6).
const [ATT, EE, XIAOMI] = [5, 9, 14];
const [CARRIER, CREDITS] = [4, 6];
/** A search answers after the typing has paused for 300 ms, so the first wait is longer than the default one. */
const SLOW = { timeout: 5000 };

type User = ReturnType<typeof userEvent.setup>;
type Dialog = ReturnType<typeof dialogOf>;

const sent = (requests: ReturnType<typeof recordRequests>, method: string) =>
  requests
    .sent()
    .filter(
      (request) => request.method === method && request.url.pathname.startsWith('/admin/home-sections'),
    );
const posts = (requests: ReturnType<typeof recordRequests>) => sent(requests, 'POST');
const patches = (requests: ReturnType<typeof recordRequests>) => sent(requests, 'PATCH');

/** Opens the Add section dialog. */
async function openAdd(user: User) {
  await user.click(screen.getByRole('button', { name: 'Add section' }));
  return dialogOf('Add section');
}

/** Types the title of the section, after clearing what the field holds. */
async function typeTitle(user: User, dialog: Dialog, text: string) {
  const field = dialog.getByRole('textbox', { name: 'Title' });
  await user.clear(field);
  await user.type(field, text);
}

/** Chooses where the services come from (the option's value: manual, featured, popular, newest, category). */
async function chooseSource(user: User, dialog: Dialog, value: string) {
  await user.selectOptions(dialog.getByRole('combobox', { name: 'Where the services come from' }), value);
}

/** Sets the box "How many services to show". */
async function typeLimit(user: User, dialog: Dialog, text: string) {
  const field = dialog.getByRole('textbox', { name: 'How many services to show' });
  await user.clear(field);
  await user.type(field, text);
}

/** Opens the group field and takes a row of its list (the groups load when it opens). */
async function chooseGroup(user: User, dialog: Dialog, name: string) {
  await user.click(dialog.getByRole('combobox', { name: 'Group' }));
  await user.click(await dialog.findByRole('option', { name: new RegExp(`^${name}`) }, SLOW));
}

/** Types in the service search and waits for a row of the answer to show. */
async function searchServices(user: User, dialog: Dialog, text: string, first: string | RegExp) {
  await user.type(dialog.getByRole('combobox', { name: 'Search services' }), text);
  return dialog.findByRole('option', { name: first }, SLOW);
}

/** The service picked list of the dialog. */
const pickedList = (dialog: Dialog) => within(dialog.getByRole('list', { name: 'Picked services' }));

/** The names of the picked services, in order. */
const pickedNames = (dialog: Dialog) =>
  pickedList(dialog)
    .getAllByRole('listitem')
    .map((item) => item.getAttribute('aria-label'));

/** A server refusal of one or more fields, as the real server sends it. */
const refuse = (...errors: { field: string; message: string; code?: string }[]) =>
  problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', errors);

describe('Add section: what the dialog shows', () => {
  it('opens on a hand-picked services section that shows 8, with nothing picked', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openAdd(user);
    expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveValue('');
    expect(dialog.getByRole('button', { name: 'Services' })).toHaveAttribute('aria-pressed', 'true');
    expect(dialog.getByRole('button', { name: 'Pictures' })).toHaveAttribute('aria-pressed', 'false');
    expect(dialog.getByRole('combobox', { name: 'Where the services come from' })).toHaveValue('manual');
    expect(dialog.getByRole('textbox', { name: 'How many services to show' })).toHaveValue('8');
    expect(dialog.getByText('No services picked yet.')).toBeInTheDocument();
    expect(dialog.getByText('0 of 24')).toBeInTheDocument();
    expect(dialog.queryByRole('combobox', { name: 'Group' })).not.toBeInTheDocument();
  });

  it('offers the five sources in the contract’s words', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openAdd(user);
    const source = dialog.getByRole('combobox', { name: 'Where the services come from' });
    expect(
      within(source)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Hand-picked', 'Featured services', 'Best sellers', 'New arrivals', 'One group']);
  });

  it('asks for a title before it sends anything, and cancels without a request', async () => {
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    let dialog = await openAdd(user);
    await user.click(dialog.getByRole('button', { name: 'Add section' }));
    expect(await dialog.findByText('Enter a title.')).toBeInTheDocument();
    expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveAttribute('aria-invalid', 'true');
    expect(posts(requests)).toHaveLength(0);
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    dialog = await openAdd(user);
    expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveValue('');
    expect(posts(requests)).toHaveLength(0);
  });

  it('hints about a limit that is not a whole number from 1 to 24, and the server decides', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openAdd(user);
    await typeTitle(user, dialog, 'Too many');
    await typeLimit(user, dialog, '30');
    expect(dialog.getByText('Enter a whole number from 1 to 24.')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Add section' })).toBeEnabled();
    await user.click(dialog.getByRole('button', { name: 'Add section' }));
    // The server's sentence takes the place of the hint; the dialog stays open and the field is marked.
    const limit = dialog.getByRole('textbox', { name: 'How many services to show' });
    await waitFor(() => expect(limit).toHaveAttribute('aria-invalid', 'true'));
    expect(dialog.getByText('Enter a whole number from 1 to 24.')).toBeInTheDocument();
    expect(await sectionTitles()).toEqual(SEED);
  });
});

describe('Add section: a section of each source', () => {
  it.each([
    ['featured', 'Top picks', 'Automatic: featured services'],
    ['popular', 'Most bought', 'Automatic: best sellers'],
    ['newest', 'Just in', 'Automatic: new arrivals'],
  ])(
    'adds a section whose services come from the %s source, with its own limit',
    async (source, title, line) => {
      const user = userEvent.setup();
      await openSections();
      const requests = recordRequests();
      const dialog = await openAdd(user);
      await typeTitle(user, dialog, title);
      await chooseSource(user, dialog, source);
      // The picker is for hand-picked sections only.
      expect(dialog.queryByRole('combobox', { name: 'Search services' })).not.toBeInTheDocument();
      await typeLimit(user, dialog, '5');
      await user.click(dialog.getByRole('button', { name: 'Add section' }));
      expect(await screen.findByText('Section added')).toBeInTheDocument();
      expect(posts(requests).at(-1)?.body).toEqual({ title, kind: 'services', source, serviceLimit: 5 });
      await waitFor(async () => expect(await sectionTitles()).toEqual([...SEED, title]));
      const card = await cardOf(title);
      expect(card.getByText(line)).toBeInTheDocument();
      expect(card.getByText('Shows up to 5')).toBeInTheDocument();
      expect(card.getByText('Shown')).toBeInTheDocument();
      expect(screen.getByText('6 of 12 sections')).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    },
  );

  it('adds a section of one group, chosen from a searchable list that asks the server', async () => {
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    const dialog = await openAdd(user);
    await typeTitle(user, dialog, 'Carriers');
    await chooseSource(user, dialog, 'category');
    const field = dialog.getByRole('combobox', { name: 'Group' });
    expect(field).toHaveTextContent('Choose a group');
    expect(dialog.getByText('Choose the group whose services the shop shows.')).toBeInTheDocument();
    await user.click(field);
    // An empty search lists the first groups by name, with their types.
    const search = await dialog.findByRole('combobox', { name: 'Search groups' });
    const rows = () =>
      within(dialog.getByRole('listbox', { name: 'Search groups' }))
        .getAllByRole('option')
        .map((row) => row.textContent);
    await waitFor(() => expect(rows()).toHaveLength(9), SLOW);
    expect(rows()[0]).toMatch(/^Apple/);
    expect(rows().some((text) => text?.startsWith('Credits'))).toBe(true);
    await user.type(search, 'lic');
    await waitFor(() => {
      expect(rows()).toHaveLength(1);
      expect(rows()[0]).toMatch(/^Licenses/);
    }, SLOW);
    await user.clear(search);
    await user.type(search, 'zzzz');
    expect(await dialog.findByText('No group found.', {}, SLOW)).toBeInTheDocument();
    await user.clear(search);
    await user.type(search, 'carrier');
    await user.click(await dialog.findByRole('option', { name: /^Carrier unlock/ }, SLOW));
    expect(dialog.getByRole('combobox', { name: 'Group' })).toHaveTextContent('Carrier unlock');
    expect(dialog.queryByRole('combobox', { name: 'Search groups' })).not.toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Add section' }));
    expect(await screen.findByText('Section added')).toBeInTheDocument();
    expect(posts(requests).at(-1)?.body).toEqual({
      title: 'Carriers',
      kind: 'services',
      source: 'category',
      serviceLimit: 8,
      categoryId: CARRIER,
    });
    expect((await cardOf('Carriers')).getByText('Group: Carrier unlock')).toBeInTheDocument();
  });

  it('adds a hand-picked section with nothing picked, which the shop will leave out', async () => {
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    const dialog = await openAdd(user);
    await typeTitle(user, dialog, 'Later');
    await user.click(dialog.getByRole('button', { name: 'Add section' }));
    expect(await screen.findByText('Section added')).toBeInTheDocument();
    expect(posts(requests).at(-1)?.body).toEqual({
      title: 'Later',
      kind: 'services',
      source: 'manual',
      serviceLimit: 8,
      serviceIds: [],
    });
    const card = await cardOf('Later');
    expect(card.getByText('Hand-picked: no services')).toBeInTheDocument();
    expect(
      card.getByText('The shop leaves this section out until it has something to show.'),
    ).toBeInTheDocument();
  });
});

describe('Add section: a row of pictures', () => {
  it('asks for the title only, and says the pictures come after it is saved', async () => {
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    const dialog = await openAdd(user);
    await typeTitle(user, dialog, 'Spring row');
    await user.click(dialog.getByRole('button', { name: 'Pictures' }));
    expect(dialog.getByRole('button', { name: 'Pictures' })).toHaveAttribute('aria-pressed', 'true');
    expect(dialog.getByText('Save the section, then add its pictures.')).toBeInTheDocument();
    for (const name of ['Where the services come from', 'How many services to show']) {
      expect(dialog.queryByLabelText(name)).not.toBeInTheDocument();
    }
    expect(dialog.queryByRole('combobox', { name: 'Search services' })).not.toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Add section' }));
    expect(await screen.findByText('Section added')).toBeInTheDocument();
    expect(posts(requests).at(-1)?.body).toEqual({ title: 'Spring row', kind: 'images' });
    await waitFor(async () => expect(await sectionTitles()).toEqual([...SEED, 'Spring row']));
    const card = await cardOf('Spring row');
    expect(card.getByText('Pictures')).toBeInTheDocument();
    expect(card.getByText('No pictures')).toBeInTheDocument();
    expect(card.queryByText(/Shows up to/)).not.toBeInTheDocument();
    expect(
      card.getByText('The shop leaves this section out until it has something to show.'),
    ).toBeInTheDocument();
  });

  it('goes back to the services fields when Services is chosen again', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openAdd(user);
    await user.click(dialog.getByRole('button', { name: 'Pictures' }));
    await user.click(dialog.getByRole('button', { name: 'Services' }));
    expect(dialog.getByRole('combobox', { name: 'Where the services come from' })).toBeInTheDocument();
    expect(dialog.queryByText('Save the section, then add its pictures.')).not.toBeInTheDocument();
  });
});

describe('the service picker', () => {
  it('asks the server only from 2 letters, and says so before', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openAdd(user);
    const requests = recordRequests();
    const search = dialog.getByRole('combobox', { name: 'Search services' });
    expect(dialog.getByText('Type at least 2 letters of a name or a code.')).toBeInTheDocument();
    await user.type(search, 'u');
    await new Promise((resolve) => setTimeout(resolve, 500));
    const asked = () => requests.sent().filter((request) => request.url.pathname === '/admin/services');
    expect(asked()).toHaveLength(0);
    await user.type(search, 'n');
    await waitFor(() => expect(asked()).toHaveLength(1), SLOW);
    const query = asked()[0].url.searchParams;
    expect(query.get('q')).toBe('un');
    expect(query.get('_sort')).toBe('name');
    expect(query.get('_start')).toBe('0');
    expect(query.get('_end')).toBe('20');
  });

  it('lists the matches with their name, type and group, and says when nothing matches', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openAdd(user);
    const first = await searchServices(user, dialog, 'unlock', /AT&T USA Premier Unlock/);
    expect(first).toHaveTextContent('IMEI');
    expect(first).toHaveTextContent('Carrier unlock');
    // The search finds the word in a name or in a group's name, and lists the matches by name.
    expect(
      within(dialog.getByRole('listbox', { name: 'Search services' }))
        .getAllByRole('option')
        .map((row) => row.firstElementChild?.textContent),
    ).toEqual([
      'AT&T USA Premier Unlock',
      'EE UK Unlock',
      'Orange France Unlock',
      'T-Mobile USA Unlock',
      'UnlockTool 1-Day License',
      'Verizon USA Clean Unlock',
      'Vodafone UK iPhone Unlock',
    ]);
    await user.clear(dialog.getByRole('combobox', { name: 'Search services' }));
    await user.type(dialog.getByRole('combobox', { name: 'Search services' }), 'nothing-like-this');
    expect(await dialog.findByText('No service found.', {}, SLOW)).toBeInTheDocument();
  });

  it('adds a service on a click, marks it in the results, and will not add it twice', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openAdd(user);
    const row = await searchServices(user, dialog, 'unlock', /AT&T USA Premier Unlock/);
    expect(row).not.toHaveAttribute('aria-disabled');
    await user.click(row);
    expect(pickedNames(dialog)).toEqual(['AT&T USA Premier Unlock']);
    expect(dialog.getByText('1 of 24')).toBeInTheDocument();
    const marked = dialog.getByRole('option', { name: /AT&T USA Premier Unlock/ });
    expect(marked).toHaveAttribute('aria-disabled', 'true');
    expect(marked).toHaveAttribute('title', 'Already picked');
    expect(within(marked).getByText('Picked')).toBeInTheDocument();
    await user.click(marked);
    expect(pickedNames(dialog)).toEqual(['AT&T USA Premier Unlock']);
    // A service found by the search is not known to be on sale or not, so no mark is drawn.
    expect(pickedList(dialog).queryByText('Not on sale')).not.toBeInTheDocument();
  });

  it('takes the Enter key for choosing the marked row and never for sending the form', async () => {
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    const dialog = await openAdd(user);
    await searchServices(user, dialog, 'unlock', /AT&T USA Premier Unlock/);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(pickedNames(dialog)).toEqual(['EE UK Unlock']);
    expect(posts(requests)).toHaveLength(0);
    expect(screen.getByRole('dialog', { name: 'Add section' })).toBeInTheDocument();
  });

  it('removes a picked service, and sends the picks in the order they stand', async () => {
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    const dialog = await openAdd(user);
    await typeTitle(user, dialog, 'Black Friday');
    await user.click(await searchServices(user, dialog, 'unlock', /AT&T USA Premier Unlock/));
    await user.click(dialog.getByRole('option', { name: /EE UK Unlock/ }));
    await user.click(dialog.getByRole('option', { name: /Vodafone UK iPhone Unlock/ }));
    expect(pickedNames(dialog)).toEqual([
      'AT&T USA Premier Unlock',
      'EE UK Unlock',
      'Vodafone UK iPhone Unlock',
    ]);
    expect(dialog.getByText('3 of 24')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Remove Vodafone UK iPhone Unlock' }));
    expect(pickedNames(dialog)).toEqual(['AT&T USA Premier Unlock', 'EE UK Unlock']);
    expect(dialog.getByText('2 of 24')).toBeInTheDocument();
    // The removed one can be picked again.
    expect(dialog.getByRole('option', { name: /Vodafone UK iPhone Unlock/ })).not.toHaveAttribute(
      'aria-disabled',
    );
    // The drop is the library's own report: the second service dropped on the first.
    await dropCard(EE, ATT, 'a service');
    expect(pickedNames(dialog)).toEqual(['EE UK Unlock', 'AT&T USA Premier Unlock']);
    await user.click(dialog.getByRole('button', { name: 'Add section' }));
    expect(await screen.findByText('Section added')).toBeInTheDocument();
    expect(posts(requests).at(-1)?.body).toEqual({
      title: 'Black Friday',
      kind: 'services',
      source: 'manual',
      serviceLimit: 8,
      serviceIds: [EE, ATT],
    });
    expect((await cardOf('Black Friday')).getByText('Hand-picked: 2 services')).toBeInTheDocument();
  });

  it('turns adding off at 24 services, says why on the rows, and lets one go to make room', async () => {
    const full: HomeSectionService[] = Array.from({ length: 24 }, (_, index) => ({
      id: 101 + index,
      name: `Service ${101 + index}`,
      type: 'imei',
      categoryName: 'Carrier unlock',
      onSale: true,
    }));
    mockServer.use(listOf([sectionRow(1, { title: 'Full row', source: 'manual', services: full })]));
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Full row');
    expect(dialog.getByText('24 of 24')).toBeInTheDocument();
    expect(pickedList(dialog).getAllByRole('listitem')).toHaveLength(24);
    const row = await searchServices(user, dialog, 'unlock', /AT&T USA Premier Unlock/);
    expect(row).toHaveAttribute('aria-disabled', 'true');
    expect(row).toHaveAttribute('title', 'A section holds at most 24 services.');
    await user.click(row);
    expect(dialog.getByText('24 of 24')).toBeInTheDocument();
    expect(pickedNames(dialog)).not.toContain('AT&T USA Premier Unlock');
    await user.click(dialog.getByRole('button', { name: 'Remove Service 124' }));
    expect(dialog.getByText('23 of 24')).toBeInTheDocument();
    await user.click(dialog.getByRole('option', { name: /AT&T USA Premier Unlock/ }));
    expect(dialog.getByText('24 of 24')).toBeInTheDocument();
    expect(pickedNames(dialog).at(-1)).toBe('AT&T USA Premier Unlock');
  });

  it('shows the server’s words when the search fails, with a Retry that asks again', async () => {
    let calls = 0;
    mockServer.use(
      http.get('*/admin/services', () => {
        calls += 1;
        return problem(500, 'INTERNAL', 'Server error', 'The services could not be read.');
      }),
    );
    const user = userEvent.setup();
    await openSections();
    const dialog = await openAdd(user);
    await user.type(dialog.getByRole('combobox', { name: 'Search services' }), 'unlock');
    // The dialog always holds its own error slot, an empty alert: the search's alert is found by its words.
    const words = await dialog.findByText('The services could not be read.', {}, SLOW);
    const alert = words.closest<HTMLElement>('[role="alert"]');
    expect(alert).not.toBeNull();
    const before = calls;
    await user.click(within(alert!).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(calls).toBeGreaterThan(before));
  });
});

describe('Edit: what the dialog shows and sends', () => {
  it('starts from the section as it is, with the kind read only', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Best sellers');
    expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveValue('Best sellers');
    expect(dialog.getByRole('combobox', { name: 'Where the services come from' })).toHaveValue('popular');
    expect(dialog.getByRole('textbox', { name: 'How many services to show' })).toHaveValue('8');
    const kind = within(dialog.getByRole('group', { name: 'Kind' }));
    expect(kind.getByText('Services')).toBeInTheDocument();
    expect(dialog.getByText('The kind of a section cannot change.')).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: 'Pictures' })).not.toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  });

  it('sends only the title when only the title changed', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Best sellers');
    const requests = recordRequests();
    await typeTitle(user, dialog, 'Top sellers');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Section saved')).toBeInTheDocument();
    expect(patches(requests)).toHaveLength(1);
    expect(patches(requests)[0].url.pathname).toBe('/admin/home-sections/2');
    expect(patches(requests)[0].body).toEqual({ title: 'Top sellers' });
    await waitFor(async () => expect(await sectionTitles()).toContain('Top sellers'));
    expect(await sectionTitles()).toHaveLength(5);
  });

  it('sends only the limit when only the limit changed', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Best sellers');
    const requests = recordRequests();
    await typeLimit(user, dialog, '12');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Section saved')).toBeInTheDocument();
    expect(patches(requests)[0].body).toEqual({ serviceLimit: 12 });
    expect(await (await cardOf('Best sellers')).findByText('Shows up to 12')).toBeInTheDocument();
  });

  it('says nothing changed, and sends nothing, when nothing did', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Best sellers');
    const requests = recordRequests();
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Nothing changed')).toBeInTheDocument();
    expect(patches(requests)).toHaveLength(0);
  });

  it('moves a section to one group with the group in the same request', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Best sellers');
    const requests = recordRequests();
    await chooseSource(user, dialog, 'category');
    await chooseGroup(user, dialog, 'Carrier unlock');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Section saved')).toBeInTheDocument();
    expect(patches(requests)[0].body).toEqual({ source: 'category', categoryId: CARRIER });
    expect(await (await cardOf('Best sellers')).findByText('Group: Carrier unlock')).toBeInTheDocument();
  });

  it('shows the group of a group section, and a deleted group as none', async () => {
    const user = userEvent.setup();
    mockServer.use(
      listOf([
        sectionRow(1, { title: 'Apple row', source: 'category', categoryId: 1, categoryName: 'Apple' }),
        sectionRow(2, { title: 'Lost group', source: 'category' }),
      ]),
    );
    await openSections();
    let dialog = await openEdit(user, 'Apple row');
    expect(dialog.getByRole('combobox', { name: 'Group' })).toHaveTextContent('Apple');
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    dialog = await openEdit(user, 'Lost group');
    expect(dialog.getByRole('combobox', { name: 'Group' })).toHaveTextContent('Choose a group');
    expect(dialog.getByText('Choose the group whose services the shop shows.')).toBeInTheDocument();
  });

  it('shows the picks of a hand-picked section, with a mark on the one the shop cannot sell', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Black discount');
    expect(pickedNames(dialog)).toEqual(['AT&T USA Premier Unlock', 'Xiaomi Mi Account Clean']);
    expect(dialog.getByText('2 of 24')).toBeInTheDocument();
    const off = within(pickedList(dialog).getAllByRole('listitem')[1]);
    expect(off.getByText('Not on sale')).toBeInTheDocument();
    const on = within(pickedList(dialog).getAllByRole('listitem')[0]);
    expect(on.queryByText('Not on sale')).not.toBeInTheDocument();
    expect(on.getByText('IMEI')).toBeInTheDocument();
  });

  it('sends the whole list of picks when one is removed, and the card counts the rest', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Black discount');
    const requests = recordRequests();
    await user.click(dialog.getByRole('button', { name: 'Remove Xiaomi Mi Account Clean' }));
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Section saved')).toBeInTheDocument();
    expect(patches(requests)[0].body).toEqual({ serviceIds: [ATT] });
    expect(await (await cardOf('Black discount')).findByText('Hand-picked: 1 service')).toBeInTheDocument();
  });

  it('sends the new order of the picks, and nothing else', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Black discount');
    const requests = recordRequests();
    await dropCard(XIAOMI, ATT, 'a service');
    expect(pickedNames(dialog)).toEqual(['Xiaomi Mi Account Clean', 'AT&T USA Premier Unlock']);
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Section saved')).toBeInTheDocument();
    expect(patches(requests)[0].body).toEqual({ serviceIds: [XIAOMI, ATT] });
  });

  it('keeps the picks while the source is another one, and gives them back when hand-picked is chosen again', async () => {
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    let dialog = await openEdit(user, 'Black discount');
    await chooseSource(user, dialog, 'featured');
    expect(dialog.queryByRole('combobox', { name: 'Search services' })).not.toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Section saved')).toBeInTheDocument();
    expect(patches(requests)[0].body).toEqual({ source: 'featured' });
    expect(
      await (await cardOf('Black discount')).findByText('Automatic: featured services'),
    ).toBeInTheDocument();

    dialog = await openEdit(user, 'Black discount');
    await chooseSource(user, dialog, 'manual');
    // The row holds no picks for another source, so the list starts empty; sending none leaves the stored ones as they are.
    expect(dialog.getByText('No services picked yet.')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patches(requests)).toHaveLength(2));
    expect(patches(requests)[1].body).toEqual({ source: 'manual' });
    expect(
      await (await cardOf('Black discount')).findByText('Hand-picked: 2 services, 1 not on sale'),
    ).toBeInTheDocument();
  });

  it('replaces the stored picks when new ones are picked as the source moves back to hand-picked', async () => {
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    let dialog = await openEdit(user, 'Black discount');
    await chooseSource(user, dialog, 'newest');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Section saved');
    // The list is read again after the save; the dialog opens from the row it holds then.
    await (await cardOf('Black discount')).findByText('Automatic: new arrivals');
    dialog = await openEdit(user, 'Black discount');
    await chooseSource(user, dialog, 'manual');
    await user.click(await searchServices(user, dialog, 'unlock', /EE UK Unlock/));
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patches(requests)).toHaveLength(2));
    expect(patches(requests)[1].body).toEqual({ source: 'manual', serviceIds: [EE] });
    expect(await (await cardOf('Black discount')).findByText('Hand-picked: 1 service')).toBeInTheDocument();
  });

  it('changes the title of a pictures section and sends nothing else', async () => {
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Discount pictures');
    const kind = within(dialog.getByRole('group', { name: 'Kind' }));
    expect(kind.getByText('Pictures')).toBeInTheDocument();
    expect(dialog.queryByRole('combobox', { name: 'Where the services come from' })).not.toBeInTheDocument();
    const requests = recordRequests();
    await typeTitle(user, dialog, 'Discount row');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Section saved')).toBeInTheDocument();
    expect(patches(requests)).toHaveLength(1);
    expect(patches(requests)[0].url.pathname).toBe('/admin/home-sections/5');
    expect(patches(requests)[0].body).toEqual({ title: 'Discount row' });
    await waitFor(async () => expect(await sectionTitles()).toContain('Discount row'));
  });
});

describe('the server’s refusals, under the field they name', () => {
  it('shows a full home page under the title and keeps the dialog open', async () => {
    mockServer.use(
      http.post(
        '*/admin/home-sections',
        () => refuse({ field: 'title', message: SECTIONS_FULL_WORDS, code: 'too_many' }),
        {
          once: true,
        },
      ),
    );
    const user = userEvent.setup();
    await openSections();
    const dialog = await openAdd(user);
    await typeTitle(user, dialog, 'One too many');
    await user.click(dialog.getByRole('button', { name: 'Add section' }));
    expect(await dialog.findByText(SECTIONS_FULL_WORDS)).toBeInTheDocument();
    expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('Section added')).not.toBeInTheDocument();
    expect(await sectionTitles()).toEqual(SEED);
  });

  it('shows a refused group under the group field, takes another group, and sends again', async () => {
    mockServer.use(
      http.patch(
        '*/admin/home-sections/:id',
        () => refuse({ field: 'categoryId', message: 'Choose a group that exists.', code: 'not_found' }),
        { once: true },
      ),
    );
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    const dialog = await openEdit(user, 'Best sellers');
    await chooseSource(user, dialog, 'category');
    await chooseGroup(user, dialog, 'Credits');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await dialog.findByText('Choose a group that exists.')).toBeInTheDocument();
    const field = dialog.getByRole('combobox', { name: 'Group' });
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveTextContent('Credits');
    await chooseGroup(user, dialog, 'Carrier unlock');
    expect(dialog.queryByText('Choose a group that exists.')).not.toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Section saved')).toBeInTheDocument();
    expect(patches(requests).map((request) => request.body)).toEqual([
      { source: 'category', categoryId: CREDITS },
      { source: 'category', categoryId: CARRIER },
    ]);
  });

  it('shows a refused list of picks under the list, and a second send is not held back by it', async () => {
    mockServer.use(
      http.post(
        '*/admin/home-sections',
        () => refuse({ field: 'serviceIds', message: 'Service 31 does not exist.', code: 'not_found' }),
        { once: true },
      ),
    );
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    const dialog = await openAdd(user);
    await typeTitle(user, dialog, 'Picks');
    await user.click(await searchServices(user, dialog, 'unlock', /AT&T USA Premier Unlock/));
    await user.click(dialog.getByRole('button', { name: 'Add section' }));
    expect(await dialog.findByText('Service 31 does not exist.')).toBeInTheDocument();
    expect(posts(requests)).toHaveLength(1);
    // Nothing was changed, and the form sends again: the server judges the list once more.
    await user.click(dialog.getByRole('button', { name: 'Add section' }));
    expect(await screen.findByText('Section added')).toBeInTheDocument();
    expect(posts(requests)).toHaveLength(2);
    expect(await sectionTitles()).toEqual([...SEED, 'Picks']);
  });

  it('shows a refused limit and a refused title together, each under its own field', async () => {
    mockServer.use(
      http.patch('*/admin/home-sections/:id', () =>
        refuse(
          { field: 'title', message: 'The title can be at most 80 characters.', code: 'too_long' },
          { field: 'serviceLimit', message: 'Enter a whole number from 1 to 24.', code: 'out_of_range' },
        ),
      ),
    );
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Best sellers');
    await typeTitle(user, dialog, 'Best sellers 2');
    await typeLimit(user, dialog, '9');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await dialog.findByText('The title can be at most 80 characters.')).toBeInTheDocument();
    expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveAttribute('aria-invalid', 'true');
    expect(dialog.getByRole('textbox', { name: 'How many services to show' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(dialog.getByText('Enter a whole number from 1 to 24.')).toBeInTheDocument();
  });

  it('shows the server’s refusal of a kind that cannot change under the read only kind', async () => {
    mockServer.use(
      http.patch('*/admin/home-sections/:id', () =>
        refuse({ field: 'kind', message: 'The kind of a section cannot change.', code: 'unrecognized_keys' }),
      ),
    );
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Best sellers');
    await typeTitle(user, dialog, 'Renamed');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    // The read only field shows the sentence next to its own hint; the dialog stays open.
    await waitFor(() => expect(dialog.getAllByText('The kind of a section cannot change.')).toHaveLength(2));
    expect(screen.getByRole('dialog', { name: 'Edit section' })).toBeInTheDocument();
  });

  it('shows the server’s words in the dialog when the section is gone', async () => {
    mockServer.use(
      http.patch('*/admin/home-sections/:id', () =>
        problem(404, 'NOT_FOUND', 'Not found', 'No section with id 2.'),
      ),
    );
    const user = userEvent.setup();
    await openSections();
    const dialog = await openEdit(user, 'Best sellers');
    await typeTitle(user, dialog, 'Gone');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await dialog.findByText('No section with id 2.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Edit section' })).toBeInTheDocument();
  });
});
