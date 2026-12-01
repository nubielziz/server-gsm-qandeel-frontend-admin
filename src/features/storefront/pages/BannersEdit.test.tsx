// Tests for changing a banner on the Home banners tab: Edit with the server's field messages, the Shown switch, Replace image and Delete with
// its confirm. Run through the whole app against the dev mock API.
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockServer } from '@/mocks/node';
import { problem } from '@/mocks/problem';
import { setupMockApi } from '@/test/renderApp';
import {
  SEED_TITLES as SEED,
  bannerTitles,
  cardOf,
  openBanners,
  placeOf,
  pngFile,
} from '../test/bannerFiles';
import { recordRequests } from '../test/requests';
import { dialogOf } from '../test/storefrontPage';

setupMockApi();
vi.setConfig({ testTimeout: 20_000 });
afterEach(() => vi.restoreAllMocks());

/** The PATCH requests recorded so far (a read of the list follows each write, so the last request is rarely the write). */
const patches = (requests: ReturnType<typeof recordRequests>) =>
  requests.sent().filter((sent) => sent.method === 'PATCH');

describe('Edit', () => {
  /** Opens the dialog of one banner. */
  async function openEdit(user: ReturnType<typeof userEvent.setup>, title: string) {
    await user.click((await cardOf(title)).getByRole('button', { name: `Edit ${title}` }));
    return dialogOf('Edit banner');
  }

  it('starts from the banner’s title and link, and sends only what changed', async () => {
    const user = userEvent.setup();
    await openBanners();
    const dialog = await openEdit(user, 'Pay with crypto');
    expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveValue('Pay with crypto');
    expect(dialog.getByRole('textbox', { name: 'Link' })).toHaveValue('/help');
    expect(dialog.getByText('/services or https://…')).toBeInTheDocument();
    const requests = recordRequests();
    await user.clear(dialog.getByRole('textbox', { name: 'Title' }));
    await user.type(dialog.getByRole('textbox', { name: 'Title' }), 'Pay with crypto today');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Banner saved')).toBeInTheDocument();
    const patches = requests.sent().filter((sent) => sent.method === 'PATCH');
    expect(patches).toHaveLength(1);
    expect(patches[0].url.pathname).toBe('/admin/home-banners/2');
    expect(patches[0].body).toEqual({ title: 'Pay with crypto today' });
    await waitFor(async () => expect(await bannerTitles()).toContain('Pay with crypto today'));
    expect(await bannerTitles()).toHaveLength(5);
  });

  it('changes the link, and an emptied link is sent as null', async () => {
    const user = userEvent.setup();
    await openBanners();
    let dialog = await openEdit(user, 'Check any IMEI');
    const requests = recordRequests();
    await user.type(dialog.getByRole('textbox', { name: 'Link' }), 'https://example.com/imei');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Banner saved')).toBeInTheDocument();
    expect(patches(requests).at(-1)?.body).toEqual({ linkUrl: 'https://example.com/imei' });
    expect(await (await cardOf('Check any IMEI')).findByText('https://example.com/imei')).toBeInTheDocument();

    dialog = await openEdit(user, 'Check any IMEI');
    await user.clear(dialog.getByRole('textbox', { name: 'Link' }));
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patches(requests).at(-1)?.body).toEqual({ linkUrl: null }));
    expect(await (await cardOf('Check any IMEI')).findByText('No link')).toBeInTheDocument();
  });

  it('says nothing changed, and sends nothing, when nothing did', async () => {
    const user = userEvent.setup();
    await openBanners();
    const dialog = await openEdit(user, 'Pay with crypto');
    const requests = recordRequests();
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Nothing changed')).toBeInTheDocument();
    expect(requests.sent().some((sent) => sent.method === 'PATCH')).toBe(false);
  });

  it('asks for a title before it sends anything', async () => {
    const user = userEvent.setup();
    await openBanners();
    const dialog = await openEdit(user, 'Pay with crypto');
    const requests = recordRequests();
    await user.clear(dialog.getByRole('textbox', { name: 'Title' }));
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await dialog.findByText('Enter a title.')).toBeInTheDocument();
    expect(requests.sent().some((sent) => sent.method === 'PATCH')).toBe(false);
  });

  it('hints about a link that looks wrong, but still lets the server decide', async () => {
    mockServer.use(
      http.patch('*/admin/home-banners/:id', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          { field: 'linkUrl', message: 'Use a site path or an https address.', code: 'invalid_link' },
          { field: 'title', message: 'That title is already used.' },
        ]),
      ),
    );
    const user = userEvent.setup();
    await openBanners();
    const dialog = await openEdit(user, 'Pay with crypto');
    const link = dialog.getByRole('textbox', { name: 'Link' });
    await user.clear(link);
    await user.type(link, 'javascript:alert(1)');
    expect(
      dialog.getByText('Use a site path such as /services, or an address that starts with https://.'),
    ).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Save changes' })).toBeEnabled();
    await user.type(dialog.getByRole('textbox', { name: 'Title' }), ' 2');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(await dialog.findByText('Use a site path or an https address.')).toBeInTheDocument();
    expect(dialog.getByText('That title is already used.')).toBeInTheDocument();
    // The server's message takes the place of the hint: the warning is not said twice.
    expect(
      dialog.queryByText('Use a site path such as /services, or an address that starts with https://.'),
    ).not.toBeInTheDocument();
    expect(link).toHaveAttribute('aria-invalid', 'true');
    expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('is refused by the real mock server for a javascript: link, under the Link field', async () => {
    const user = userEvent.setup();
    await openBanners();
    const dialog = await openEdit(user, 'Pay with crypto');
    await user.clear(dialog.getByRole('textbox', { name: 'Link' }));
    await user.type(dialog.getByRole('textbox', { name: 'Link' }), 'javascript:alert(1)');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    expect(
      (
        await dialog.findAllByText(
          'Use a site path such as /services, or an address that starts with https://.',
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole('dialog', { name: 'Edit banner' })).toBeInTheDocument();
  });
});

describe('the Shown switch', () => {
  it('hides a shown banner and shows a hidden one again', async () => {
    const user = userEvent.setup();
    await openBanners();
    const requests = recordRequests();
    await user.click(
      (await cardOf('Pay with crypto')).getByRole('switch', {
        name: 'Show Pay with crypto on the home page',
      }),
    );
    expect(await screen.findByText('Banner hidden from the home page')).toBeInTheDocument();
    expect(patches(requests).at(-1)).toMatchObject({ body: { isActive: false } });
    await waitFor(async () =>
      expect((await cardOf('Pay with crypto')).getByText('Hidden')).toBeInTheDocument(),
    );

    await user.click(
      (await cardOf('Spring sale')).getByRole('switch', { name: 'Show Spring sale on the home page' }),
    );
    expect(await screen.findByText('Banner shown on the home page')).toBeInTheDocument();
    expect(patches(requests).at(-1)).toMatchObject({ body: { isActive: true } });
    await waitFor(async () => expect((await cardOf('Spring sale')).getByText('Shown')).toBeInTheDocument());
  });

  it('shows the server’s words and leaves the switch as it was when it refuses', async () => {
    mockServer.use(
      http.patch('*/admin/home-banners/:id', () =>
        problem(404, 'NOT_FOUND', 'Not found', 'No banner with id 2.'),
      ),
    );
    const user = userEvent.setup();
    await openBanners();
    await user.click(
      (await cardOf('Pay with crypto')).getByRole('switch', {
        name: 'Show Pay with crypto on the home page',
      }),
    );
    expect(await screen.findByText(/No banner with id 2\./)).toBeInTheDocument();
    expect((await cardOf('Pay with crypto')).getByText('Shown')).toBeInTheDocument();
  });
});

describe('Replace image', () => {
  const input = async (title: string) => (await cardOf(title)).getByLabelText(`New picture for ${title}`);

  it('sends the new picture alone, at once, and keeps the title, link and switch', async () => {
    const user = userEvent.setup();
    await openBanners();
    const before = (await cardOf('Spring sale')).getByRole('img').getAttribute('src');
    const requests = recordRequests();
    await user.upload(await input('Spring sale'), pngFile('new-spring.png'));
    expect(await screen.findByText('Picture replaced')).toBeInTheDocument();
    const post = requests.sent().find((sent) => sent.method === 'POST');
    expect(post?.url.pathname).toBe('/admin/home-banners/3/image');
    expect([...(post?.form?.keys() ?? [])]).toEqual(['file']);
    await waitFor(async () =>
      expect((await cardOf('Spring sale')).getByRole('img').getAttribute('src')).not.toBe(before),
    );
    const card = await cardOf('Spring sale');
    expect(card.getByText('https://example.com/spring')).toBeInTheDocument();
    expect(card.getByText('Hidden')).toBeInTheDocument();
  });

  it('opens the file picker from its button', async () => {
    const user = userEvent.setup();
    await openBanners();
    const click = vi.spyOn(await input('Spring sale'), 'click');
    await user.click(
      (await cardOf('Spring sale')).getByRole('button', { name: 'Replace image of Spring sale' }),
    );
    expect(click).toHaveBeenCalledOnce();
  });

  it('refuses a wrong type or a file over 2 MiB without sending it', async () => {
    const user = userEvent.setup({ applyAccept: false });
    await openBanners();
    const requests = recordRequests();
    await user.upload(await input('Spring sale'), pngFile('a.gif', 1400, 832, 0, 'image/gif'));
    expect(await screen.findByText('Choose a JPEG, PNG or WebP picture.')).toBeInTheDocument();
    await user.upload(await input('Spring sale'), pngFile('big.png', 1400, 832, 2 * 1024 * 1024));
    expect(await screen.findByText('The picture is over 2 MiB. Choose a smaller file.')).toBeInTheDocument();
    expect(requests.sent().some((sent) => sent.method === 'POST')).toBe(false);
  });

  it('shows the server’s refusal under the card’s buttons and keeps the old picture', async () => {
    mockServer.use(
      http.post('*/admin/home-banners/:id/image', () =>
        problem(422, 'VALIDATION_FAILED', 'Check the form', 'Some fields need attention.', [
          {
            field: 'file',
            message: 'The picture is too small: use at least 400 pixels on each side.',
            code: 'too_small',
          },
        ]),
      ),
    );
    const user = userEvent.setup();
    await openBanners();
    const before = (await cardOf('Spring sale')).getByRole('img').getAttribute('src');
    await user.upload(await input('Spring sale'), pngFile('tiny.png', 300, 300));
    const card = await cardOf('Spring sale');
    expect(
      await card.findByText('The picture is too small: use at least 400 pixels on each side.'),
    ).toBeInTheDocument();
    expect(card.getByRole('img').getAttribute('src')).toBe(before);
    expect(screen.queryByText('Picture replaced')).not.toBeInTheDocument();
  });
});

describe('Delete', () => {
  it('asks first, says what happens, and leaves the banner when cancelled', async () => {
    const user = userEvent.setup();
    await openBanners();
    const requests = recordRequests();
    await user.click((await cardOf('Spring sale')).getByRole('button', { name: 'Delete Spring sale' }));
    const dialog = dialogOf('Delete this banner?');
    expect(dialog.getByText(/“Spring sale” leaves the shop's home page/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(requests.sent().some((sent) => sent.method === 'DELETE')).toBe(false);
    expect(await bannerTitles()).toEqual(SEED);
  });

  it('deletes the banner, counts one fewer and renumbers the places', async () => {
    const user = userEvent.setup();
    await openBanners();
    const requests = recordRequests();
    await user.click(
      (await cardOf('Pay with crypto')).getByRole('button', { name: 'Delete Pay with crypto' }),
    );
    await user.click(dialogOf('Delete this banner?').getByRole('button', { name: 'Delete banner' }));
    expect(await screen.findByText('Banner deleted')).toBeInTheDocument();
    const deletes = requests.sent().filter((sent) => sent.method === 'DELETE');
    expect(deletes.map((sent) => sent.url.pathname)).toEqual(['/admin/home-banners/2']);
    await waitFor(async () =>
      expect(await bannerTitles()).toEqual(SEED.filter((title) => title !== 'Pay with crypto')),
    );
    expect(screen.getByText('4/12')).toBeInTheDocument();
    expect(await placeOf('Spring sale')).toBe('Position 2');
  });

  it('keeps the dialog open and shows the server’s words when it refuses', async () => {
    mockServer.use(
      http.delete('*/admin/home-banners/:id', () =>
        problem(404, 'NOT_FOUND', 'Not found', 'No banner with id 3.'),
      ),
    );
    const user = userEvent.setup();
    await openBanners();
    await user.click((await cardOf('Spring sale')).getByRole('button', { name: 'Delete Spring sale' }));
    const dialog = dialogOf('Delete this banner?');
    await user.click(dialog.getByRole('button', { name: 'Delete banner' }));
    expect(await dialog.findByText('No banner with id 3.')).toBeInTheDocument();
    expect(await bannerTitles()).toContain('Spring sale');
  });
});
