// Tests for the Home banners tab: the tab and its address, the list (intro, counter, cards, hidden and cropped notes, empty and error
// states) and what each permission opens. Edit, the switch, Replace image and Delete are in BannersEdit.test.tsx; upload and order have their
// own files. Run through the whole app against the dev mock API.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import {
  BANNERS_ROUTE as ROUTE,
  SEED_TITLES as SEED,
  bannerTitles,
  cardOf,
  openBanners,
  placeOf,
  pngFile,
} from '../test/bannerFiles';
import { recordRequests } from '../test/requests';
import { openStorefront, openTab, tabTexts } from '../test/storefrontPage';

setupMockApi();
vi.setConfig({ testTimeout: 20_000 });
afterEach(() => vi.restoreAllMocks());

const EMPTY = () =>
  http.get('*/admin/home-banners', () =>
    HttpResponse.json([], {
      headers: { 'x-total-count': '0', 'access-control-expose-headers': 'x-total-count' },
    }),
  );

describe('the tab', () => {
  it('comes right after Content and legal, and is kept in the address', async () => {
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
    await openTab(user, 'Home banners');
    expect(app.location()).toBe(ROUTE);
    expect(screen.getByRole('tab', { name: 'Home banners' })).toHaveAttribute('aria-selected', 'true');
  });

  it('opens from its address and says what the pictures are for and how big they should be', async () => {
    const app = await openBanners();
    expect(app.location()).toBe(ROUTE);
    expect(
      screen.getByText(
        "These pictures slide in the middle of the shop's home page. Recommended 1400 x 832 pixels; JPEG, PNG or WebP, up to 2 MiB. At most 12.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('5/12')).toBeInTheDocument();
  });
});

describe('the list', () => {
  it('asks for the banners in their stored order, all in one call', async () => {
    const requests = recordRequests();
    await openBanners();
    const reads = requests.sent().filter((sent) => sent.url.pathname === '/admin/home-banners');
    expect(reads).toHaveLength(1);
    expect(reads[0].url.searchParams.get('_sort')).toBe('sort');
    expect(reads[0].url.searchParams.get('_order')).toBe('asc');
  });

  it('shows the cards in order, each with its place', async () => {
    await openBanners();
    expect(await bannerTitles()).toEqual(SEED);
    expect(await placeOf('Unlock any iPhone')).toBe('Position 1');
    expect(await placeOf('Samsung FRP removal')).toBe('Position 5');
  });

  it('shows the picture at the shop’s shape, the link, the size and the Shown switch of each card', async () => {
    await openBanners();
    const card = await cardOf('Unlock any iPhone');
    const picture = card.getByRole('img', { name: 'Picture of Unlock any iPhone' });
    expect(picture.getAttribute('src')).toMatch(/^data:image\/svg\+xml,/);
    expect(picture).toHaveClass('object-cover');
    expect(picture.parentElement).toHaveStyle({ aspectRatio: '1400 / 832' });
    expect(card.getByText('/services')).toBeInTheDocument();
    expect(card.getByText('1400 × 832 px')).toBeInTheDocument();
    expect(card.getByRole('switch', { name: 'Show Unlock any iPhone on the home page' })).toBeChecked();
    expect(card.getByText('Shown')).toBeInTheDocument();
    expect((await cardOf('Check any IMEI')).getByText('No link')).toBeInTheDocument();
  });

  it('says Hidden on a banner that is not on the home page', async () => {
    await openBanners();
    const card = await cardOf('Spring sale');
    expect(card.getByRole('switch', { name: 'Show Spring sale on the home page' })).not.toBeChecked();
    expect(card.getByText('Hidden')).toBeInTheDocument();
  });

  it('warns, without blocking anything, about a picture far from the recommended shape', async () => {
    await openBanners();
    const square = await cardOf('Samsung FRP removal');
    expect(square.getByText('1000 × 1000 px')).toBeInTheDocument();
    expect(square.getByText('Will be cropped')).toBeInTheDocument();
    expect(square.getByRole('button', { name: 'Edit Samsung FRP removal' })).toBeEnabled();
    expect(screen.getAllByText('Will be cropped')).toHaveLength(1);
  });

  it('shows an empty state with an upload call to action', async () => {
    mockServer.use(EMPTY());
    await openStorefront(ROUTE);
    expect(await screen.findByText('No banners yet')).toBeInTheDocument();
    expect(screen.getByText('0/12')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload banners…' })).toBeEnabled();
    expect(screen.queryByRole('list', { name: 'Home banners' })).not.toBeInTheDocument();
  });

  it('shows the server’s error with a retry when the list cannot be read', async () => {
    mockServer.use(
      http.get('*/admin/home-banners', () =>
        problem(500, 'INTERNAL', 'Server error', 'The banners could not be read.'),
      ),
    );
    await openStorefront(ROUTE);
    expect(await screen.findByText('Could not load the banners')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
});

describe('what each permission opens', () => {
  const READ = ['storefront:read'];

  it('lets a reader see the list and nothing else: every control names the permission it needs', async () => {
    await openBanners(READ);
    expect(await bannerTitles()).toEqual(SEED);
    const upload = screen.getByRole('button', { name: 'Upload banners…' });
    expect(upload).toBeDisabled();
    expect(upload).toHaveAttribute('title', 'You need the storefront:create permission');
    expect(screen.getByLabelText('Banner pictures')).toBeDisabled();
    const card = await cardOf('Pay with crypto');
    for (const name of [
      'Edit Pay with crypto',
      'Replace image of Pay with crypto',
      'Delete Pay with crypto',
    ]) {
      const button = card.getByRole('button', { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('title', 'You need the storefront:update permission');
    }
    const grip = card.getByRole('button', { name: 'Drag Pay with crypto' });
    expect(grip).toBeDisabled();
    expect(grip).toHaveAttribute('title', 'You need the storefront:update permission');
    expect(card.getByRole('switch', { name: 'Show Pay with crypto on the home page' })).toBeDisabled();
  });

  it('lets storefront:create add banners but not change them', async () => {
    await openBanners([...READ, 'storefront:create']);
    expect(screen.getByRole('button', { name: 'Upload banners…' })).toBeEnabled();
    expect(
      (await cardOf('Pay with crypto')).getByRole('button', { name: 'Edit Pay with crypto' }),
    ).toBeDisabled();
  });

  it('lets storefront:update change banners but not add them', async () => {
    await openBanners([...READ, 'storefront:update']);
    expect(screen.getByRole('button', { name: 'Upload banners…' })).toBeDisabled();
    const card = await cardOf('Pay with crypto');
    expect(card.getByRole('button', { name: 'Edit Pay with crypto' })).toBeEnabled();
    expect(card.getByRole('button', { name: 'Replace image of Pay with crypto' })).toBeEnabled();
    expect(card.getByRole('button', { name: 'Delete Pay with crypto' })).toBeEnabled();
    expect(card.getByRole('button', { name: 'Drag Pay with crypto' })).toBeEnabled();
    expect(card.getByRole('switch', { name: 'Show Pay with crypto on the home page' })).toBeEnabled();
  });

  it('does not show the tab to a role that only reads legal documents', async () => {
    await openStorefront('/storefront', { permissions: ['legal:read'] });
    await screen.findByRole('tab', { name: 'Content and legal' });
    expect(tabTexts()).toEqual(['Content and legal']);
    expect(screen.queryByRole('tab', { name: 'Home banners' })).not.toBeInTheDocument();
  });

  it('sends nothing for a file dropped on the zone without storefront:create', async () => {
    await openBanners(READ);
    const requests = recordRequests();
    const zone = screen.getByRole('group', { name: 'Upload banners' });
    fireEvent.drop(zone, { dataTransfer: { files: [pngFile()], types: ['Files'] } });
    expect(within(zone).queryByText(/Added as/)).not.toBeInTheDocument();
    expect(requests.sent().some((sent) => sent.method === 'POST')).toBe(false);
  });
});
