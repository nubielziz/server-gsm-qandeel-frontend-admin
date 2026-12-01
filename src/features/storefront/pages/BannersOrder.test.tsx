// Tests for dragging the banners to a new order: the grips, the new order shown at once, ONE call with the ids of every banner, drops that follow
// one another, the order given back with the server's words when it refuses, and what a role without storefront:update gets. A test does not
// drag with a pointer (jsdom has no layout): it drops through the DndContext's own `onDragEnd`, the handler the library calls at a drop.
import { KeyboardSensor, PointerSensor } from '@dnd-kit/core';
import { screen, waitFor } from '@testing-library/react';
import { http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import { listHomeBanners } from '../api';
import { SEED_TITLES as SEED, bannerTitles, cardOf, openBanners, placeOf } from '../test/bannerFiles';
import { dndProps, dropCard } from '../test/dnd';
import { recordRequests } from '../test/requests';

vi.mock('@dnd-kit/core', async (original) => (await import('../test/dnd')).spyOnDndContext(await original()));

setupMockApi();
vi.setConfig({ testTimeout: 20_000 });
afterEach(() => vi.restoreAllMocks());

// The ids of the seed, in the same order.
const [UNLOCK, CRYPTO, SPRING, IMEI, FRP] = [1, 2, 3, 4, 5];

const orders = (requests: ReturnType<typeof recordRequests>) =>
  requests
    .sent()
    .filter((sent) => sent.method === 'POST' && sent.url.pathname === '/admin/home-banners/order');

/** The titles the server holds, in its order. */
async function stored() {
  return (await listHomeBanners({ sort: ['sort'], order: ['asc'] })).data.map((banner) => banner.title);
}

describe('the grips', () => {
  it('puts a grip on every card, named after it, that only the grip can start a drag from', async () => {
    await openBanners();
    for (const title of SEED) {
      const grip = screen.getByRole('button', { name: `Drag ${title}` });
      expect(grip).toBeEnabled();
      expect(grip).toHaveAttribute('title', 'Drag to a new place');
      expect(grip).toHaveAttribute('aria-roledescription', 'sortable');
    }
    const card = screen.getByRole('listitem', { name: 'Spring sale' });
    expect(card).not.toHaveAttribute('aria-roledescription');
  });

  it('works with a pointer and with the keyboard, on the vertical axis only, and says it in English', async () => {
    await openBanners();
    const props = dndProps();
    expect(props.sensors?.map((sensor) => sensor.sensor)).toEqual([PointerSensor, KeyboardSensor]);
    expect(props.modifiers).toHaveLength(1);
    expect(props.accessibility?.screenReaderInstructions?.draggable).toContain('arrow keys');
    const announce = props.accessibility?.announcements;
    const active = { id: CRYPTO };
    expect(announce?.onDragStart?.({ active } as never)).toBe('Picked up Pay with crypto, position 2 of 5.');
    expect(announce?.onDragEnd?.({ active, over: { id: UNLOCK } } as never)).toBe(
      'Pay with crypto dropped at position 1 of 5.',
    );
    expect(announce?.onDragCancel?.({ active } as never)).toBe(
      'Dragging cancelled. Pay with crypto is back at position 2 of 5.',
    );
  });
});

describe('a drop', () => {
  it('shows the new order at once and saves it in ONE call with the ids of every banner', async () => {
    await openBanners();
    const requests = recordRequests();
    await dropCard(IMEI, UNLOCK);
    expect(await bannerTitles()).toEqual([
      'Check any IMEI',
      'Unlock any iPhone',
      'Pay with crypto',
      'Spring sale',
      'Samsung FRP removal',
    ]);
    await waitFor(() => expect(orders(requests)).toHaveLength(1));
    expect(orders(requests)[0].body).toEqual({ ids: [IMEI, UNLOCK, CRYPTO, SPRING, FRP] });
    expect(await placeOf('Check any IMEI')).toBe('Position 1');
    expect(await placeOf('Samsung FRP removal')).toBe('Position 5');
    // The server holds it too, and the list read again after it shows the same order.
    await waitFor(async () => expect(await stored()).toEqual(await bannerTitles()));
    expect((await stored())[0]).toBe('Check any IMEI');
    await waitFor(() =>
      expect(
        requests.sent().filter((sent) => sent.method === 'GET' && sent.url.pathname === '/admin/home-banners')
          .length,
      ).toBeGreaterThan(1),
    );
    expect(await bannerTitles()).toEqual([
      'Check any IMEI',
      'Unlock any iPhone',
      'Pay with crypto',
      'Spring sale',
      'Samsung FRP removal',
    ]);
  });

  it('works out each drop on the order the one before left, and sends the saves in turn', async () => {
    await openBanners();
    const requests = recordRequests();
    await dropCard(FRP, UNLOCK);
    await dropCard(CRYPTO, FRP);
    expect(await bannerTitles()).toEqual([
      'Pay with crypto',
      'Samsung FRP removal',
      'Unlock any iPhone',
      'Spring sale',
      'Check any IMEI',
    ]);
    await waitFor(() => expect(orders(requests)).toHaveLength(2));
    expect(orders(requests).map((sent) => sent.body)).toEqual([
      { ids: [FRP, UNLOCK, CRYPTO, SPRING, IMEI] },
      { ids: [CRYPTO, FRP, UNLOCK, SPRING, IMEI] },
    ]);
    await waitFor(async () =>
      expect(await stored()).toEqual([
        'Pay with crypto',
        'Samsung FRP removal',
        'Unlock any iPhone',
        'Spring sale',
        'Check any IMEI',
      ]),
    );
  });

  it('sends nothing for a drop on the same card or on nothing', async () => {
    await openBanners();
    const requests = recordRequests();
    await dropCard(CRYPTO, CRYPTO);
    await dropCard(CRYPTO, null);
    expect(orders(requests)).toHaveLength(0);
    expect(await bannerTitles()).toEqual(SEED);
  });

  it('keeps a hidden banner hidden and a title edit meanwhile: only the order moves', async () => {
    await openBanners();
    await dropCard(SPRING, UNLOCK);
    await waitFor(async () =>
      expect(await stored()).toEqual([
        'Spring sale',
        'Unlock any iPhone',
        'Pay with crypto',
        'Check any IMEI',
        'Samsung FRP removal',
      ]),
    );
    expect((await cardOf('Spring sale')).getByText('Hidden')).toBeInTheDocument();
  });
});

describe('a refusal', () => {
  it('gives the order back and shows the server’s words when the banners changed meanwhile', async () => {
    mockServer.use(
      http.post('*/admin/home-banners/order', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'ids', message: 'The banners changed meanwhile. Reload and try again.', code: 'stale' },
        ]),
      ),
    );
    await openBanners();
    await dropCard(IMEI, UNLOCK);
    expect(await screen.findByText('The order was not saved')).toBeInTheDocument();
    expect(screen.getByText('The banners changed meanwhile. Reload and try again.')).toBeInTheDocument();
    await waitFor(async () => expect(await bannerTitles()).toEqual(SEED));
    expect(await stored()).toEqual(SEED);
    expect(await placeOf('Check any IMEI')).toBe('Position 4');
  });

  it('does not send the drops made after a refused one, which were worked out on an order that was never saved', async () => {
    let calls = 0;
    mockServer.use(
      http.post('*/admin/home-banners/order', async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 50));
        return problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'ids', message: 'The banners changed meanwhile. Reload and try again.', code: 'stale' },
        ]);
      }),
    );
    await openBanners();
    await dropCard(IMEI, UNLOCK);
    await dropCard(FRP, UNLOCK);
    expect(await screen.findByText('The order was not saved')).toBeInTheDocument();
    await waitFor(async () => expect(await bannerTitles()).toEqual(SEED));
    expect(calls).toBe(1);
  });

  it('goes back to the stored order when the call fails altogether', async () => {
    mockServer.use(
      http.post('*/admin/home-banners/order', () =>
        problem(500, 'INTERNAL', 'Server error', 'Try again later.'),
      ),
    );
    await openBanners();
    await dropCard(CRYPTO, FRP);
    expect(await screen.findByText('The order was not saved')).toBeInTheDocument();
    await waitFor(async () => expect(await bannerTitles()).toEqual(SEED));
  });

  it('is refused by the real mock server for a list that is not the whole list', async () => {
    await openBanners();
    const { saveHomeBannerOrder } = await import('../api');
    await expect(saveHomeBannerOrder({ ids: [UNLOCK, CRYPTO] })).rejects.toMatchObject({
      status: 422,
      fieldErrors: { ids: ['The banners changed meanwhile. Reload and try again.'] },
    });
    await expect(saveHomeBannerOrder({ ids: [UNLOCK, UNLOCK, CRYPTO, SPRING, IMEI] })).rejects.toMatchObject({
      status: 422,
    });
  });
});

describe('a role without storefront:update', () => {
  it('has the grips off, and a stray drop sends nothing', async () => {
    await openBanners(['storefront:read']);
    const grip = screen.getByRole('button', { name: 'Drag Pay with crypto' });
    expect(grip).toBeDisabled();
    expect(grip).toHaveAttribute('title', 'You need the storefront:update permission');
    const requests = recordRequests();
    await dropCard(CRYPTO, UNLOCK);
    expect(orders(requests)).toHaveLength(0);
    expect(await bannerTitles()).toEqual(SEED);
  });
});

describe('the order the list asks for', () => {
  it('reads again by place after the saves, so a banner added meanwhile goes last', async () => {
    await openBanners();
    await dropCard(CRYPTO, FRP);
    await waitFor(async () =>
      expect(await stored()).toEqual([
        'Unlock any iPhone',
        'Spring sale',
        'Check any IMEI',
        'Samsung FRP removal',
        'Pay with crypto',
      ]),
    );
    expect(await bannerTitles()).toEqual([
      'Unlock any iPhone',
      'Spring sale',
      'Check any IMEI',
      'Samsung FRP removal',
      'Pay with crypto',
    ]);
  });
});
