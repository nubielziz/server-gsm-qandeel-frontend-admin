// Tests for the Home sections tab: the tab and its address, the list (intro, counter, cards, the source line of each source, the hint on a
// section the shop leaves out, Shown and Hidden, empty and error states), the Add section button's locks, the Shown switch, Delete with its
// confirm and what each permission opens. Add and Edit are in SectionsEdit.test.tsx; the order and the pictures have their own files.
// Run through the whole app against the dev mock API.
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import type { HomeSectionImage, HomeSectionService } from '../types';
import {
  BEST,
  BLACK,
  SECTIONS_ROUTE as ROUTE,
  SEED_TITLES as SEED,
  cardOf,
  listOf,
  openSections,
  placeOf,
  sectionRow,
  sectionTitles,
} from '../test/homeSections';
import { recordRequests } from '../test/requests';
import { dialogOf, openStorefront, openTab, tabTexts } from '../test/storefrontPage';

setupMockApi();
vi.setConfig({ testTimeout: 20_000 });
afterEach(() => vi.restoreAllMocks());

const LEFT_OUT = 'The shop leaves this section out until it has something to show.';
const FULL = 'The home page holds at most 12 sections. Delete one first.';

/** A picked service as a section row carries it. */
const service = (id: number, onSale: boolean): HomeSectionService => ({
  id,
  name: `Service ${id}`,
  type: 'imei',
  categoryName: 'Carrier unlock',
  onSale,
});

/** A picture as a section row carries it. */
const picture = (id: number): HomeSectionImage => ({
  id,
  title: `Picture ${id}`,
  linkUrl: null,
  imageUrl: `/store/v1/media/${id}.png`,
  imageWidth: 1400,
  imageHeight: 832,
});

describe('the tab', () => {
  it('comes right after Home banners, and is kept in the address', async () => {
    const user = userEvent.setup();
    const app = await openStorefront();
    await waitFor(() =>
      expect(tabTexts()).toEqual([
        'Content and legal',
        'Home banners',
        'Home sections',
        'Help centre',
        'Search',
      ]),
    );
    await openTab(user, 'Home sections');
    expect(app.location()).toBe(ROUTE);
    expect(screen.getByRole('tab', { name: 'Home sections' })).toHaveAttribute('aria-selected', 'true');
  });

  it('opens from its address, says what the sections are for, and counts them out of 12', async () => {
    const app = await openSections();
    expect(app.location()).toBe(ROUTE);
    expect(
      screen.getByText(
        "These sections make up the shop's home page below the hero and the brand tiles, in this order. A section is a row of services or a row of pictures, such as discounts. At most 12.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('5 of 12 sections')).toBeInTheDocument();
  });
});

describe('the list', () => {
  it('asks for the sections in their stored order, all in one call', async () => {
    const requests = recordRequests();
    await openSections();
    const reads = requests.sent().filter((sent) => sent.url.pathname === '/admin/home-sections');
    expect(reads).toHaveLength(1);
    expect(reads[0].url.searchParams.get('_sort')).toBe('sort');
    expect(reads[0].url.searchParams.get('_order')).toBe('asc');
  });

  it('shows the cards in order, each with its place', async () => {
    await openSections();
    expect(await sectionTitles()).toEqual(SEED);
    expect(await placeOf('Featured services')).toBe('Position 1');
    expect(await placeOf('Discount pictures')).toBe('Position 5');
  });

  it('says on each card where its services come from, or how many pictures it holds', async () => {
    await openSections();
    const lines: Record<string, string> = {
      'Featured services': 'Automatic: featured services',
      'Best sellers': 'Automatic: best sellers',
      'New arrivals': 'Automatic: new arrivals',
      'Black discount': 'Hand-picked: 2 services, 1 not on sale',
      'Discount pictures': '2 pictures',
    };
    for (const [title, line] of Object.entries(lines)) {
      expect((await cardOf(title)).getByText(line), title).toBeInTheDocument();
    }
  });

  it('gives each card its kind and how many services the shop shows at most, and none for a row of pictures', async () => {
    await openSections();
    for (const title of SEED.slice(0, 4)) {
      const card = await cardOf(title);
      expect(card.getByText('Services'), title).toBeInTheDocument();
      expect(card.getByText('Shows up to 8'), title).toBeInTheDocument();
    }
    const pictures = await cardOf('Discount pictures');
    expect(pictures.getByText('Pictures')).toBeInTheDocument();
    expect(pictures.queryByText(/Shows up to/)).not.toBeInTheDocument();
  });

  it('names the group of a group section, or says the group was deleted', async () => {
    mockServer.use(
      listOf([
        sectionRow(1, {
          title: 'Apple row',
          source: 'category',
          categoryId: 1,
          categoryName: 'Apple',
          serviceLimit: 6,
        }),
        sectionRow(2, { title: 'Lost group', source: 'category' }),
      ]),
    );
    await openSections();
    const apple = await cardOf('Apple row');
    expect(apple.getByText('Group: Apple')).toBeInTheDocument();
    expect(apple.getByText('Shows up to 6')).toBeInTheDocument();
    expect(apple.queryByText(LEFT_OUT)).not.toBeInTheDocument();
    const lost = await cardOf('Lost group');
    expect(lost.getByText('Group: none (the group was deleted)')).toBeInTheDocument();
    expect(lost.getByText(LEFT_OUT)).toBeInTheDocument();
  });

  it('warns on a section the shop leaves out: no service on sale, a group that is gone, no picture', async () => {
    mockServer.use(
      listOf([
        sectionRow(1, { title: 'Nothing on sale', source: 'manual', services: [service(11, false)] }),
        sectionRow(2, { title: 'No picks', source: 'manual' }),
        sectionRow(3, { title: 'Lost group', source: 'category' }),
        sectionRow(4, { title: 'Bare pictures', kind: 'images', source: null, serviceLimit: null }),
        sectionRow(5, {
          title: 'One on sale',
          source: 'manual',
          services: [service(5, true), service(14, false)],
        }),
        sectionRow(6, {
          title: 'One picture',
          kind: 'images',
          source: null,
          serviceLimit: null,
          images: [picture(1)],
        }),
        sectionRow(7, { title: 'Best sellers', source: 'popular' }),
      ]),
    );
    await openSections();
    for (const title of ['Nothing on sale', 'No picks', 'Lost group', 'Bare pictures']) {
      expect((await cardOf(title)).getByText(LEFT_OUT), title).toBeInTheDocument();
    }
    for (const title of ['One on sale', 'One picture', 'Best sellers']) {
      expect((await cardOf(title)).queryByText(LEFT_OUT), title).not.toBeInTheDocument();
    }
    expect(screen.getAllByText(LEFT_OUT)).toHaveLength(4);
    expect(
      (await cardOf('Nothing on sale')).getByText('Hand-picked: 1 service, 1 not on sale'),
    ).toBeInTheDocument();
    expect((await cardOf('No picks')).getByText('Hand-picked: no services')).toBeInTheDocument();
    expect((await cardOf('Bare pictures')).getByText('No pictures')).toBeInTheDocument();
    expect((await cardOf('One picture')).getByText('1 picture')).toBeInTheDocument();
  });

  it('says Shown on a section that is on the home page and Hidden on one that is not', async () => {
    mockServer.use(
      listOf([sectionRow(1, { title: 'Live row' }), sectionRow(2, { title: 'Off row', isActive: false })]),
    );
    await openSections();
    const live = await cardOf('Live row');
    expect(live.getByRole('switch', { name: 'Show Live row on the home page' })).toBeChecked();
    expect(live.getByText('Shown')).toBeInTheDocument();
    const off = await cardOf('Off row');
    expect(off.getByRole('switch', { name: 'Show Off row on the home page' })).not.toBeChecked();
    expect(off.getByText('Hidden')).toBeInTheDocument();
  });

  it('shows an empty state, a count of 0 and an Add section button that works', async () => {
    mockServer.use(listOf([]));
    await openStorefront(ROUTE);
    expect(await screen.findByText('No sections yet')).toBeInTheDocument();
    expect(screen.getByText('0 of 12 sections')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add section' })).toBeEnabled();
    expect(screen.queryByRole('list', { name: 'Home sections' })).not.toBeInTheDocument();
  });

  it('shows the server’s error with a retry when the list cannot be read', async () => {
    mockServer.use(
      http.get('*/admin/home-sections', () =>
        problem(500, 'INTERNAL', 'Server error', 'The sections could not be read.'),
      ),
    );
    await openStorefront(ROUTE);
    expect(await screen.findByText('Could not load the sections')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add section' })).not.toBeInTheDocument();
  });
});

describe('the Add section button', () => {
  it('is on while the home page has room', async () => {
    mockServer.use(listOf(Array.from({ length: 11 }, (_, index) => sectionRow(index + 1))));
    await openSections();
    expect(screen.getByText('11 of 12 sections')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add section' })).toBeEnabled();
  });

  it('turns off at 12 sections and says why', async () => {
    mockServer.use(listOf(Array.from({ length: 12 }, (_, index) => sectionRow(index + 1))));
    await openSections();
    expect(screen.getByText('12 of 12 sections')).toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Add section' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', FULL);
  });

  it('asks for storefront:create, and names it when a role lacks it', async () => {
    await openSections(['storefront:read', 'storefront:update']);
    const button = screen.getByRole('button', { name: 'Add section' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', 'You need the storefront:create permission');
  });
});

describe('the Shown switch', () => {
  it('hides a shown section and shows a hidden one again', async () => {
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    await user.click(
      (await cardOf('Best sellers')).getByRole('switch', { name: 'Show Best sellers on the home page' }),
    );
    expect(await screen.findByText('Section hidden from the home page')).toBeInTheDocument();
    const patches = () => requests.sent().filter((sent) => sent.method === 'PATCH');
    expect(patches().at(-1)?.url.pathname).toBe(`/admin/home-sections/${BEST}`);
    expect(patches().at(-1)?.body).toEqual({ isActive: false });
    await waitFor(async () => expect((await cardOf('Best sellers')).getByText('Hidden')).toBeInTheDocument());

    await user.click(
      (await cardOf('Best sellers')).getByRole('switch', { name: 'Show Best sellers on the home page' }),
    );
    expect(await screen.findByText('Section shown on the home page')).toBeInTheDocument();
    expect(patches().at(-1)?.body).toEqual({ isActive: true });
    await waitFor(async () => expect((await cardOf('Best sellers')).getByText('Shown')).toBeInTheDocument());
  });

  it('shows the server’s words and leaves the switch as it was when it refuses', async () => {
    mockServer.use(
      http.patch('*/admin/home-sections/:id', () =>
        problem(404, 'NOT_FOUND', 'Not found', 'No section with id 2.'),
      ),
    );
    const user = userEvent.setup();
    await openSections();
    await user.click(
      (await cardOf('Best sellers')).getByRole('switch', { name: 'Show Best sellers on the home page' }),
    );
    expect(await screen.findByText(/No section with id 2\./)).toBeInTheDocument();
    expect((await cardOf('Best sellers')).getByText('Shown')).toBeInTheDocument();
  });
});

describe('Delete', () => {
  it('asks first, says what happens, and leaves the section when cancelled', async () => {
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    await user.click((await cardOf('Black discount')).getByRole('button', { name: 'Delete Black discount' }));
    const dialog = dialogOf('Delete this section?');
    expect(
      dialog.getByText(/Delete the section Black discount\? Its pictures leave the home page\./),
    ).toBeInTheDocument();
    expect(dialog.getByText(/The services are not changed\./)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(requests.sent().some((sent) => sent.method === 'DELETE')).toBe(false);
    expect(await sectionTitles()).toEqual(SEED);
  });

  it('deletes the section, counts one fewer and renumbers the places', async () => {
    const user = userEvent.setup();
    await openSections();
    const requests = recordRequests();
    await user.click((await cardOf('Black discount')).getByRole('button', { name: 'Delete Black discount' }));
    await user.click(dialogOf('Delete this section?').getByRole('button', { name: 'Delete section' }));
    expect(await screen.findByText('Section deleted')).toBeInTheDocument();
    const deletes = requests.sent().filter((sent) => sent.method === 'DELETE');
    expect(deletes.map((sent) => sent.url.pathname)).toEqual([`/admin/home-sections/${BLACK}`]);
    await waitFor(async () =>
      expect(await sectionTitles()).toEqual(SEED.filter((title) => title !== 'Black discount')),
    );
    expect(screen.getByText('4 of 12 sections')).toBeInTheDocument();
    expect(await placeOf('Discount pictures')).toBe('Position 4');
  });

  it('keeps the dialog open and shows the server’s words when it refuses', async () => {
    mockServer.use(
      http.delete('*/admin/home-sections/:id', () =>
        problem(404, 'NOT_FOUND', 'Not found', 'No section with id 4.'),
      ),
    );
    const user = userEvent.setup();
    await openSections();
    await user.click((await cardOf('Black discount')).getByRole('button', { name: 'Delete Black discount' }));
    const dialog = dialogOf('Delete this section?');
    await user.click(dialog.getByRole('button', { name: 'Delete section' }));
    expect(await dialog.findByText('No section with id 4.')).toBeInTheDocument();
    expect(await sectionTitles()).toContain('Black discount');
  });
});

describe('what each permission opens', () => {
  const READ = ['storefront:read'];

  it('lets a reader see the list and nothing else: every control names the permission it needs', async () => {
    await openSections(READ);
    expect(await sectionTitles()).toEqual(SEED);
    const add = screen.getByRole('button', { name: 'Add section' });
    expect(add).toBeDisabled();
    expect(add).toHaveAttribute('title', 'You need the storefront:create permission');
    const card = await cardOf('Best sellers');
    for (const name of ['Edit Best sellers', 'Delete Best sellers', 'Drag Best sellers']) {
      const control = card.getByRole('button', { name });
      expect(control, name).toBeDisabled();
      expect(control, name).toHaveAttribute('title', 'You need the storefront:update permission');
    }
    expect(card.getByRole('switch', { name: 'Show Best sellers on the home page' })).toBeDisabled();
  });

  it('lets storefront:create add sections but not change them', async () => {
    await openSections([...READ, 'storefront:create']);
    expect(screen.getByRole('button', { name: 'Add section' })).toBeEnabled();
    const card = await cardOf('Best sellers');
    expect(card.getByRole('button', { name: 'Edit Best sellers' })).toBeDisabled();
    expect(card.getByRole('button', { name: 'Delete Best sellers' })).toBeDisabled();
  });

  it('lets storefront:update change sections but not add them', async () => {
    await openSections([...READ, 'storefront:update']);
    expect(screen.getByRole('button', { name: 'Add section' })).toBeDisabled();
    const card = await cardOf('Best sellers');
    expect(card.getByRole('button', { name: 'Edit Best sellers' })).toBeEnabled();
    expect(card.getByRole('button', { name: 'Delete Best sellers' })).toBeEnabled();
    expect(card.getByRole('button', { name: 'Drag Best sellers' })).toBeEnabled();
    expect(card.getByRole('switch', { name: 'Show Best sellers on the home page' })).toBeEnabled();
  });

  it('does not show the tab to a role that only reads legal documents', async () => {
    await openStorefront('/storefront', { permissions: ['legal:read'] });
    await screen.findByRole('tab', { name: 'Content and legal' });
    expect(tabTexts()).toEqual(['Content and legal']);
    expect(screen.queryByRole('tab', { name: 'Home sections' })).not.toBeInTheDocument();
  });
});
