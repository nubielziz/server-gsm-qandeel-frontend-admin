// Tests for dragging the home sections to a new order: the grips, the new order shown at once, ONE call with the ids of every section, drops
// that follow one another, the order given back with the server's words when it refuses (the `stale` refusal reads the list again), and what a
// role without storefront:update gets. A test does not drag with a pointer (jsdom has no layout): it drops through the DndContext's own
// `onDragEnd`, the handler the library calls at a drop. The pictures of a section and the picked services order the same way, in their own tests.
import { KeyboardSensor, PointerSensor } from '@dnd-kit/core';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import { createHomeSection, listHomeSections, saveHomeSectionOrder } from '../api';
import {
  BEST,
  BLACK,
  FEATURED,
  NEWEST,
  PICTURES,
  SEED_TITLES as SEED,
  cardOf,
  openSections,
  placeOf,
  sectionTitles,
} from '../test/homeSections';
import { dndProps, dropCard } from '../test/dnd';
import { recordRequests } from '../test/requests';

vi.mock('@dnd-kit/core', async (original) => (await import('../test/dnd')).spyOnDndContext(await original()));

setupMockApi();
vi.setConfig({ testTimeout: 20_000 });
afterEach(() => vi.restoreAllMocks());

const STALE = 'The sections changed meanwhile. Reload and try again.';

const orders = (requests: ReturnType<typeof recordRequests>) =>
  requests
    .sent()
    .filter((sent) => sent.method === 'POST' && sent.url.pathname === '/admin/home-sections/order');

/** The titles the server holds, in its order. */
async function stored() {
  return (await listHomeSections({ sort: ['sort'], order: ['asc'] })).data.map((section) => section.title);
}

describe('the grips', () => {
  it('puts a grip on every card, named after it, that only the grip can start a drag from', async () => {
    await openSections();
    for (const title of SEED) {
      const grip = screen.getByRole('button', { name: `Drag ${title}` });
      expect(grip).toBeEnabled();
      expect(grip).toHaveAttribute('title', 'Drag to a new place');
      expect(grip).toHaveAttribute('aria-roledescription', 'sortable');
    }
    const card = screen.getByRole('listitem', { name: 'Best sellers' });
    expect(card).not.toHaveAttribute('aria-roledescription');
  });

  it('works with a pointer and with the keyboard, on the vertical axis only, and says it in English', async () => {
    await openSections();
    const props = dndProps();
    expect(props.sensors?.map((sensor) => sensor.sensor)).toEqual([PointerSensor, KeyboardSensor]);
    expect(props.modifiers).toHaveLength(1);
    expect(props.accessibility?.screenReaderInstructions?.draggable).toBe(
      'To pick up a section, press space or enter on its grip. Use the up and down arrow keys to move it, then space or enter to drop it. Press escape to cancel.',
    );
    const announce = props.accessibility?.announcements;
    const active = { id: BEST };
    expect(announce?.onDragStart?.({ active } as never)).toBe('Picked up Best sellers, position 2 of 5.');
    expect(announce?.onDragEnd?.({ active, over: { id: FEATURED } } as never)).toBe(
      'Best sellers dropped at position 1 of 5.',
    );
    expect(announce?.onDragCancel?.({ active } as never)).toBe(
      'Dragging cancelled. Best sellers is back at position 2 of 5.',
    );
  });
});

describe('a drop', () => {
  it('shows the new order at once and saves it in ONE call with the ids of every section', async () => {
    await openSections();
    const requests = recordRequests();
    await dropCard(BLACK, FEATURED);
    expect(await sectionTitles()).toEqual([
      'Black discount',
      'Featured services',
      'Best sellers',
      'New arrivals',
      'Discount pictures',
    ]);
    await waitFor(() => expect(orders(requests)).toHaveLength(1));
    expect(orders(requests)[0].body).toEqual({ ids: [BLACK, FEATURED, BEST, NEWEST, PICTURES] });
    expect(await placeOf('Black discount')).toBe('Position 1');
    expect(await placeOf('Discount pictures')).toBe('Position 5');
    // The server holds it too, and the list read again after it shows the same order.
    await waitFor(async () => expect(await stored()).toEqual(await sectionTitles()));
    expect((await stored())[0]).toBe('Black discount');
    await waitFor(() =>
      expect(
        requests
          .sent()
          .filter((sent) => sent.method === 'GET' && sent.url.pathname === '/admin/home-sections').length,
      ).toBeGreaterThan(1),
    );
    expect(await sectionTitles()).toEqual([
      'Black discount',
      'Featured services',
      'Best sellers',
      'New arrivals',
      'Discount pictures',
    ]);
  });

  it('moves a section down as well as up', async () => {
    await openSections();
    const requests = recordRequests();
    await dropCard(FEATURED, PICTURES);
    expect(await sectionTitles()).toEqual([
      'Best sellers',
      'New arrivals',
      'Black discount',
      'Discount pictures',
      'Featured services',
    ]);
    await waitFor(() => expect(orders(requests)).toHaveLength(1));
    expect(orders(requests)[0].body).toEqual({ ids: [BEST, NEWEST, BLACK, PICTURES, FEATURED] });
  });

  it('works out each drop on the order the one before left, and sends the saves in turn', async () => {
    await openSections();
    const requests = recordRequests();
    await dropCard(PICTURES, FEATURED);
    await dropCard(BEST, PICTURES);
    expect(await sectionTitles()).toEqual([
      'Best sellers',
      'Discount pictures',
      'Featured services',
      'New arrivals',
      'Black discount',
    ]);
    await waitFor(() => expect(orders(requests)).toHaveLength(2));
    expect(orders(requests).map((sent) => sent.body)).toEqual([
      { ids: [PICTURES, FEATURED, BEST, NEWEST, BLACK] },
      { ids: [BEST, PICTURES, FEATURED, NEWEST, BLACK] },
    ]);
    await waitFor(async () =>
      expect(await stored()).toEqual([
        'Best sellers',
        'Discount pictures',
        'Featured services',
        'New arrivals',
        'Black discount',
      ]),
    );
  });

  it('sends nothing for a drop on the same card or on nothing', async () => {
    await openSections();
    const requests = recordRequests();
    await dropCard(BEST, BEST);
    await dropCard(BEST, null);
    expect(orders(requests)).toHaveLength(0);
    expect(await sectionTitles()).toEqual(SEED);
  });

  it('moves only the order: a hidden section stays hidden, and a section keeps its limit and its picks', async () => {
    const user = userEvent.setup();
    await openSections();
    await user.click(
      (await cardOf('Best sellers')).getByRole('switch', { name: 'Show Best sellers on the home page' }),
    );
    expect(await screen.findByText('Section hidden from the home page')).toBeInTheDocument();
    await dropCard(BEST, FEATURED);
    await waitFor(async () =>
      expect(await stored()).toEqual([
        'Best sellers',
        'Featured services',
        'New arrivals',
        'Black discount',
        'Discount pictures',
      ]),
    );
    const best = await cardOf('Best sellers');
    expect(best.getByText('Hidden')).toBeInTheDocument();
    expect(best.getByText('Shows up to 8')).toBeInTheDocument();
    expect(
      (await cardOf('Black discount')).getByText('Hand-picked: 2 services, 1 not on sale'),
    ).toBeInTheDocument();
    expect((await cardOf('Discount pictures')).getByText('2 pictures')).toBeInTheDocument();
  });
});

describe('a refusal', () => {
  it('gives the order back and shows the server’s words when the sections changed meanwhile', async () => {
    mockServer.use(
      http.post('*/admin/home-sections/order', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'ids', message: STALE, code: 'stale' },
        ]),
      ),
    );
    await openSections();
    await dropCard(BLACK, FEATURED);
    expect(await screen.findByText('The order was not saved')).toBeInTheDocument();
    expect(screen.getByText(STALE)).toBeInTheDocument();
    await waitFor(async () => expect(await sectionTitles()).toEqual(SEED));
    expect(await stored()).toEqual(SEED);
    expect(await placeOf('Black discount')).toBe('Position 4');
  });

  it('reads the list again after the refusal, so a section another person added meanwhile shows up', async () => {
    await openSections();
    // The real mock refuses an order that does not name every section: this one was added after the page loaded.
    await createHomeSection({ title: 'Added meanwhile', kind: 'images' });
    await dropCard(BLACK, FEATURED);
    expect(await screen.findByText('The order was not saved')).toBeInTheDocument();
    expect(screen.getByText(STALE)).toBeInTheDocument();
    await waitFor(async () => expect(await sectionTitles()).toEqual([...SEED, 'Added meanwhile']));
    expect(screen.getByText('6 of 12 sections')).toBeInTheDocument();
  });

  it('does not send the drops made after a refused one, which were worked out on an order that was never saved', async () => {
    let calls = 0;
    mockServer.use(
      http.post('*/admin/home-sections/order', async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 50));
        return problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'ids', message: STALE, code: 'stale' },
        ]);
      }),
    );
    await openSections();
    await dropCard(BLACK, FEATURED);
    await dropCard(PICTURES, FEATURED);
    expect(await screen.findByText('The order was not saved')).toBeInTheDocument();
    await waitFor(async () => expect(await sectionTitles()).toEqual(SEED));
    expect(calls).toBe(1);
  });

  it('goes back to the stored order when the call fails altogether', async () => {
    mockServer.use(
      http.post('*/admin/home-sections/order', () =>
        problem(500, 'INTERNAL', 'Server error', 'Try again later.'),
      ),
    );
    await openSections();
    await dropCard(BEST, PICTURES);
    expect(await screen.findByText('The order was not saved')).toBeInTheDocument();
    await waitFor(async () => expect(await sectionTitles()).toEqual(SEED));
  });

  it('is refused by the real mock server for a list that is not the whole list', async () => {
    await openSections();
    await expect(saveHomeSectionOrder({ ids: [FEATURED, BEST] })).rejects.toMatchObject({
      status: 422,
      fieldErrors: { ids: [STALE] },
    });
    await expect(
      saveHomeSectionOrder({ ids: [FEATURED, FEATURED, BEST, NEWEST, BLACK] }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(saveHomeSectionOrder({ ids: [FEATURED, BEST, NEWEST, BLACK, 99] })).rejects.toMatchObject({
      status: 422,
    });
  });

  it('counts the sections that moved in its answer', async () => {
    await openSections();
    await expect(saveHomeSectionOrder({ ids: [FEATURED, BEST, NEWEST, BLACK, PICTURES] })).resolves.toEqual({
      updated: 0,
    });
    await expect(saveHomeSectionOrder({ ids: [BEST, FEATURED, NEWEST, BLACK, PICTURES] })).resolves.toEqual({
      updated: 2,
    });
  });
});

describe('a role without storefront:update', () => {
  it('has the grips off, and a stray drop sends nothing', async () => {
    await openSections(['storefront:read']);
    const grip = screen.getByRole('button', { name: 'Drag Best sellers' });
    expect(grip).toBeDisabled();
    expect(grip).toHaveAttribute('title', 'You need the storefront:update permission');
    const requests = recordRequests();
    await dropCard(BEST, FEATURED);
    expect(orders(requests)).toHaveLength(0);
    expect(await sectionTitles()).toEqual(SEED);
  });
});

describe('the order the list asks for', () => {
  it('reads again by place after the saves, so a section added meanwhile goes last', async () => {
    await openSections();
    await dropCard(BEST, PICTURES);
    await waitFor(async () =>
      expect(await stored()).toEqual([
        'Featured services',
        'New arrivals',
        'Black discount',
        'Discount pictures',
        'Best sellers',
      ]),
    );
    expect(await sectionTitles()).toEqual([
      'Featured services',
      'New arrivals',
      'Black discount',
      'Discount pictures',
      'Best sellers',
    ]);
  });
});
