// Tests for the Upload banners zone of the Home banners tab: one file, several (sent one after another, each with its own line), a drop on
// the zone, the files refused here and the ones the server refuses, the "Will be cropped" note, a full home page, and the empty state's
// button. Run through the whole app against the dev mock API.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import {
  SEED_TITLES as SEED,
  BANNERS_ROUTE as ROUTE,
  bannerTitles,
  cardOf,
  openBanners,
  pngFile,
} from '../test/bannerFiles';
import { recordRequests } from '../test/requests';
import { openStorefront } from '../test/storefrontPage';

setupMockApi();
vi.setConfig({ testTimeout: 30_000 });
afterEach(() => vi.restoreAllMocks());

const zone = () => screen.getByRole('group', { name: 'Upload banners' });
const lines = () => within(screen.getByRole('region', { name: 'Upload progress' }));
const picker = () => screen.getByLabelText('Banner pictures');

/** A banner as the server would answer an upload, for tests that stand in for the server. */
const answer = (id: number, title: string, width = 1400, height = 832) => ({
  id,
  title,
  linkUrl: null,
  imageUrl: `/store/v1/media/${id}.png`,
  imageWidth: width,
  imageHeight: height,
  isActive: true,
  sort: id,
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T08:00:00Z',
});

const uploads = (requests: ReturnType<typeof recordRequests>) =>
  requests.sent().filter((sent) => sent.method === 'POST' && sent.url.pathname === '/admin/home-banners');

describe('one file', () => {
  it('becomes one banner, titled from the file name, shown and last', async () => {
    const user = userEvent.setup();
    await openBanners();
    const requests = recordRequests();
    await user.upload(picker(), pngFile('summer_sale-2026.png'));
    expect(await screen.findByText('Banner added')).toBeInTheDocument();
    const [post] = uploads(requests);
    expect(post.form?.get('title')).toBe('Summer sale 2026');
    expect(post.form?.get('file')).toBeInstanceOf(Blob);
    expect(post.form?.has('linkUrl')).toBe(false);
    expect(lines().getByText('summer_sale-2026.png')).toBeInTheDocument();
    expect(lines().getByText('Added as “Summer sale 2026”')).toBeInTheDocument();
    expect(lines().getByRole('status')).toHaveTextContent('1 added');
    await waitFor(async () => expect(await bannerTitles()).toEqual([...SEED, 'Summer sale 2026']));
    expect(screen.getByText('6/12')).toBeInTheDocument();
    expect((await cardOf('Summer sale 2026')).getByText('Shown')).toBeInTheDocument();
    expect((await cardOf('Summer sale 2026')).getByText('No link')).toBeInTheDocument();
  });

  it('opens the file picker from the button', async () => {
    const user = userEvent.setup();
    await openBanners();
    const click = vi.spyOn(picker(), 'click');
    await user.click(screen.getByRole('button', { name: 'Upload banners…' }));
    expect(click).toHaveBeenCalledOnce();
    expect(picker()).toHaveAttribute('multiple');
    expect(picker()).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');
  });

  it('forgets the lines when the list is cleared, and the banners stay', async () => {
    const user = userEvent.setup();
    await openBanners();
    await user.upload(picker(), pngFile('one.png'));
    await screen.findByText('Banner added');
    await user.click(screen.getByRole('button', { name: 'Clear list' }));
    expect(screen.queryByRole('region', { name: 'Upload progress' })).not.toBeInTheDocument();
    expect(await bannerTitles()).toContain('One');
  });
});

describe('several files', () => {
  it('sends them one after another, each with its own line, and sums the run up once', async () => {
    const user = userEvent.setup();
    await openBanners();
    const requests = recordRequests();
    await user.upload(picker(), [pngFile('first.png'), pngFile('second_pic.png'), pngFile('third-one.png')]);
    expect(await screen.findByText('3 banners added')).toBeInTheDocument();
    expect(uploads(requests).map((post) => post.form?.get('title'))).toEqual([
      'First',
      'Second pic',
      'Third one',
    ]);
    expect(lines().getByRole('status')).toHaveTextContent('3 added');
    await waitFor(async () =>
      expect(await bannerTitles()).toEqual([...SEED, 'First', 'Second pic', 'Third one']),
    );
    expect(screen.getByText('8/12')).toBeInTheDocument();
  });

  it('shows a line per file while the run goes: uploading, waiting, then added', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let count = 0;
    mockServer.use(
      http.post('*/admin/home-banners', async () => {
        count += 1;
        const id = 100 + count;
        if (count === 1) await gate;
        return HttpResponse.json(answer(id, `Held ${id}`), { status: 201 });
      }),
    );
    const user = userEvent.setup();
    await openBanners();
    await user.upload(picker(), [pngFile('a.png'), pngFile('b.png')]);
    const progress = await screen.findByRole('region', { name: 'Upload progress' });
    expect(within(progress).getByRole('status')).toHaveTextContent('Uploading 1 of 2…');
    expect(within(progress).getByText('Uploading…')).toBeInTheDocument();
    expect(within(progress).getByText('Waiting')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload banners…' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Clear list' })).not.toBeInTheDocument();
    release();
    await waitFor(() => expect(within(progress).getByRole('status')).toHaveTextContent('2 added'));
    expect(screen.getByRole('button', { name: 'Upload banners…' })).toBeEnabled();
  });
});

describe('a drop on the zone', () => {
  it('takes the dropped files, and stops the browser from opening them', async () => {
    await openBanners();
    const requests = recordRequests();
    expect(fireEvent.dragOver(zone(), { dataTransfer: { types: ['Files'], files: [] } })).toBe(false);
    fireEvent.drop(zone(), {
      dataTransfer: { types: ['Files'], files: [pngFile('dropped.png'), pngFile('two.png')] },
    });
    expect(await screen.findByText('2 banners added')).toBeInTheDocument();
    expect(uploads(requests).map((post) => post.form?.get('title'))).toEqual(['Dropped', 'Two']);
  });

  it('ignores a drag that carries no files', async () => {
    await openBanners();
    expect(fireEvent.dragOver(zone(), { dataTransfer: { types: ['text/plain'], files: [] } })).toBe(true);
  });
});

describe('the files that are refused', () => {
  it('stops a wrong type and a file over 2 MiB here, with a line each and no request', async () => {
    const user = userEvent.setup({ applyAccept: false });
    await openBanners();
    const requests = recordRequests();
    await user.upload(picker(), [
      pngFile('anim.gif', 1400, 832, 0, 'image/gif'),
      pngFile('huge.png', 1400, 832, 2 * 1024 * 1024),
    ]);
    expect(await lines().findByText('Choose a JPEG, PNG or WebP picture.')).toBeInTheDocument();
    expect(lines().getByText('The picture is over 2 MiB. Choose a smaller file.')).toBeInTheDocument();
    expect(lines().getByRole('status')).toHaveTextContent('0 added, 2 not added');
    expect(uploads(requests)).toHaveLength(0);
    expect(screen.queryByText('Banner added')).not.toBeInTheDocument();
  });

  it('shows the server’s words per file, and the good files still go in', async () => {
    let call = 0;
    mockServer.use(
      http.post(
        '*/admin/home-banners',
        () => {
          call += 1;
          return problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
            {
              field: 'file',
              message: 'The picture is too small: use at least 400 pixels on each side.',
              code: 'too_small',
            },
          ]);
        },
        { once: true },
      ),
    );
    const user = userEvent.setup({ applyAccept: false });
    await openBanners();
    await user.upload(picker(), [
      pngFile('tiny.png', 300, 300),
      pngFile('good.png'),
      pngFile('bad.gif', 1, 1, 0, 'image/gif'),
    ]);
    expect(
      await lines().findByText('The picture is too small: use at least 400 pixels on each side.'),
    ).toBeInTheDocument();
    expect(await lines().findByText('Added as “Good”')).toBeInTheDocument();
    expect(lines().getByText('Choose a JPEG, PNG or WebP picture.')).toBeInTheDocument();
    expect(lines().getByRole('status')).toHaveTextContent('1 added, 2 not added');
    expect(call).toBe(1);
    expect(await bannerTitles()).toEqual([...SEED, 'Good']);
  });

  it('shows the server’s title and link messages as they come', async () => {
    mockServer.use(
      http.post('*/admin/home-banners', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'title', message: 'The title can be at most 120 characters.' },
        ]),
      ),
    );
    const user = userEvent.setup();
    await openBanners();
    await user.upload(picker(), pngFile('long.png'));
    expect(await lines().findByText('The title can be at most 120 characters.')).toBeInTheDocument();
  });

  it('shows the words of a file the server finds too large (413)', async () => {
    mockServer.use(
      http.post('*/admin/home-banners', () =>
        problem(413, 'PAYLOAD_TOO_LARGE', 'Picture too large', 'A picture can be at most 2 MiB.'),
      ),
    );
    const user = userEvent.setup();
    await openBanners();
    await user.upload(picker(), pngFile('wide.png'));
    expect(await lines().findByText('A picture can be at most 2 MiB.')).toBeInTheDocument();
  });
});

describe('the shape of the picture', () => {
  it('adds a picture far from 1400 x 832 and says it will be cropped', async () => {
    mockServer.use(
      http.post('*/admin/home-banners', () =>
        HttpResponse.json(answer(50, 'Square', 1000, 1000), { status: 201 }),
      ),
    );
    const user = userEvent.setup();
    await openBanners();
    await user.upload(picker(), pngFile('square.png', 1000, 1000));
    expect(await lines().findByText('Added as “Square”')).toBeInTheDocument();
    expect(lines().getByText('Will be cropped')).toBeInTheDocument();
  });

  it('says nothing for a picture at the recommended shape', async () => {
    const user = userEvent.setup();
    await openBanners();
    await user.upload(picker(), pngFile('right.png'));
    expect(await lines().findByText('Added as “Right”')).toBeInTheDocument();
    expect(lines().queryByText('Will be cropped')).not.toBeInTheDocument();
  });
});

describe('a full home page', () => {
  it('turns the zone off at 12 banners and says why', async () => {
    const user = userEvent.setup();
    await openBanners();
    await user.upload(
      picker(),
      Array.from({ length: 7 }, (_, index) => pngFile(`extra-${index + 1}.png`)),
    );
    expect(await screen.findByText('7 banners added')).toBeInTheDocument();
    await screen.findByText('12/12');
    const button = screen.getByRole('button', { name: 'Upload banners…' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', 'The home page already has 12 banners. Delete one first.');
    expect(
      within(zone()).getByText('The home page already has 12 banners. Delete one first.'),
    ).toBeInTheDocument();
    expect(picker()).toBeDisabled();
    const requests = recordRequests();
    fireEvent.drop(zone(), { dataTransfer: { types: ['Files'], files: [pngFile('late.png')] } });
    expect(uploads(requests)).toHaveLength(0);
  });

  it('shows the server’s refusal when another person filled the page first', async () => {
    const user = userEvent.setup();
    await openBanners();
    mockServer.use(
      http.post('*/admin/home-banners', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          {
            field: 'file',
            message: 'The home page already has 12 banners. Delete one first.',
            code: 'too_many',
          },
        ]),
      ),
    );
    await user.upload(picker(), pngFile('late.png'));
    expect(
      await lines().findByText('The home page already has 12 banners. Delete one first.'),
    ).toBeInTheDocument();
  });
});

describe('the empty state', () => {
  it('uploads from its own button, and the banners replace it', async () => {
    mockServer.use(
      http.get(
        '*/admin/home-banners',
        () =>
          HttpResponse.json([], {
            headers: { 'x-total-count': '0', 'access-control-expose-headers': 'x-total-count' },
          }),
        { once: true },
      ),
    );
    const user = userEvent.setup();
    await openStorefront(ROUTE);
    expect(await screen.findByText('No banners yet')).toBeInTheDocument();
    await user.upload(picker(), pngFile('first-ever.png'));
    expect(await screen.findByText('Banner added')).toBeInTheDocument();
    await waitFor(async () => expect(await bannerTitles()).toContain('First ever'));
    expect(screen.queryByText('No banners yet')).not.toBeInTheDocument();
  });
});
