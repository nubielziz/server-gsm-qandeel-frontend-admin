// Tests for the home banner API functions, run against the dev mock API: each one reaches its route with the body of its contract, and the
// server's refusals (the 12 banner limit, a stale order, a bad link, a bad title, a wrong type) come back as field messages.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiError } from '@/lib/api';
import { setupMockApi, signInAs } from '@/test/mockApi';
import { pngFile } from '../test/bannerFiles';
import { recordRequests } from '../test/requests';
import {
  createHomeBanner,
  deleteHomeBanner,
  listHomeBanners,
  replaceHomeBannerImage,
  saveHomeBannerOrder,
  updateHomeBanner,
} from '.';

setupMockApi();
beforeEach(async () => {
  await signInAs();
});
afterEach(() => vi.restoreAllMocks());

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: ApiError) => error,
  );

describe('listHomeBanners', () => {
  it('gives the banners by place, with their picture address and size, and the total', async () => {
    const requests = recordRequests();
    const { data, total } = await listHomeBanners({ sort: ['sort'], order: ['asc'] });
    expect(requests.last()).toMatchObject({ method: 'GET' });
    expect(requests.last().url.pathname).toBe('/admin/home-banners');
    expect(total).toBe(5);
    expect(data.map((banner) => banner.title)).toEqual([
      'Unlock any iPhone',
      'Pay with crypto',
      'Spring sale',
      'Check any IMEI',
      'Samsung FRP removal',
    ]);
    expect(data[0]).toMatchObject({
      id: 1,
      linkUrl: '/services',
      imageWidth: 1400,
      imageHeight: 832,
      isActive: true,
      sort: 0,
    });
    expect(data[0].imageUrl).toMatch(/^data:image\/svg\+xml,/);
    expect(data[3].linkUrl).toBeNull();
  });

  it('filters by the Shown switch', async () => {
    const requests = recordRequests();
    const hidden = await listHomeBanners({ filters: { isActive: false } });
    expect(requests.last().url.searchParams.get('isActive')).toBe('false');
    expect(hidden.data.map((banner) => banner.title)).toEqual(['Spring sale']);
  });
});

describe('createHomeBanner', () => {
  it('sends the picture and the title as multipart, a link when there is one, and answers the new banner last and shown', async () => {
    const requests = recordRequests();
    const created = await createHomeBanner({ file: pngFile('new.png'), title: 'New one', linkUrl: '/blog' });
    const sent = requests.last();
    expect(sent.method).toBe('POST');
    expect(sent.url.pathname).toBe('/admin/home-banners');
    expect(sent.form?.get('file')).toBeInstanceOf(Blob);
    expect(sent.form?.get('title')).toBe('New one');
    expect(sent.form?.get('linkUrl')).toBe('/blog');
    expect(created).toMatchObject({ title: 'New one', linkUrl: '/blog', isActive: true, sort: 5 });
  });

  it('leaves the link out when there is none', async () => {
    const requests = recordRequests();
    const created = await createHomeBanner({ file: pngFile(), title: 'No link' });
    expect(requests.last().form?.has('linkUrl')).toBe(false);
    expect(created.linkUrl).toBeNull();
  });

  it('refuses a title that is empty or too long, a bad link and a wrong type, each on its own field', async () => {
    const title = await failure(createHomeBanner({ file: pngFile(), title: '   ' }));
    expect(title?.status).toBe(422);
    expect(title?.fieldErrors.title).toEqual(['Enter a title.']);
    const long = await failure(createHomeBanner({ file: pngFile(), title: 'x'.repeat(121) }));
    expect(long?.fieldErrors.title).toEqual(['The title can be at most 120 characters.']);
    const link = await failure(
      createHomeBanner({ file: pngFile(), title: 'Bad', linkUrl: 'javascript:alert(1)' }),
    );
    expect(link?.fieldErrors.linkUrl).toHaveLength(1);
    const type = await failure(
      createHomeBanner({ file: pngFile('a.gif', 1400, 832, 0, 'image/gif'), title: 'Gif' }),
    );
    expect(type?.fieldErrors.file).toEqual(['Use a JPEG, PNG or WebP picture.']);
    expect(type?.fieldCodes.file).toEqual(['unsupported_type']);
  });

  it('refuses a thirteenth banner on the file, with the code too_many', async () => {
    for (let index = 0; index < 7; index += 1) {
      await createHomeBanner({ file: pngFile(), title: `Extra ${index}` });
    }
    const error = await failure(createHomeBanner({ file: pngFile(), title: 'One too many' }));
    expect(error?.status).toBe(422);
    expect(error?.fieldErrors.file).toEqual(['The home page already has 12 banners. Delete one first.']);
    expect(error?.fieldCodes.file).toEqual(['too_many']);
    expect((await listHomeBanners()).total).toBe(12);
  });
});

describe('updateHomeBanner', () => {
  it('sends only the keys that change, and an empty link or null removes the link', async () => {
    const requests = recordRequests();
    expect(await updateHomeBanner(2, { title: 'Crypto' })).toMatchObject({
      title: 'Crypto',
      linkUrl: '/help',
    });
    expect(requests.last()).toMatchObject({ method: 'PATCH', body: { title: 'Crypto' } });
    expect(requests.last().url.pathname).toBe('/admin/home-banners/2');
    expect((await updateHomeBanner(2, { linkUrl: null })).linkUrl).toBeNull();
    expect((await updateHomeBanner(1, { linkUrl: '' })).linkUrl).toBeNull();
    expect((await updateHomeBanner(3, { isActive: true })).isActive).toBe(true);
  });

  it('refuses an empty body, a link that is not a site path or an https address, and an unknown banner', async () => {
    expect((await failure(updateHomeBanner(2, {})))?.status).toBe(422);
    for (const link of [
      'javascript:alert(1)',
      'data:text/html,x',
      'http://example.com',
      '//evil.example',
      '/\\evil',
      'https://u:p@example.com',
      '/a b',
    ]) {
      expect((await failure(updateHomeBanner(2, { linkUrl: link })))?.fieldErrors.linkUrl, link).toHaveLength(
        1,
      );
    }
    expect((await updateHomeBanner(2, { linkUrl: 'https://example.com/ok' })).linkUrl).toBe(
      'https://example.com/ok',
    );
    expect((await updateHomeBanner(2, { linkUrl: '/ok?x=1' })).linkUrl).toBe('/ok?x=1');
    expect((await failure(updateHomeBanner(999, { title: 'x' })))?.status).toBe(404);
  });
});

describe('replaceHomeBannerImage', () => {
  it('sends one file part and keeps the title, link, place and switch', async () => {
    const requests = recordRequests();
    const before = (await listHomeBanners()).data.find((banner) => banner.id === 3);
    const replaced = await replaceHomeBannerImage(3, pngFile('again.png'));
    expect(requests.last().method).toBe('POST');
    expect(requests.last().url.pathname).toBe('/admin/home-banners/3/image');
    expect([...(requests.last().form?.keys() ?? [])]).toEqual(['file']);
    expect(replaced.imageUrl).not.toBe(before?.imageUrl);
    expect(replaced).toMatchObject({
      title: 'Spring sale',
      linkUrl: before?.linkUrl,
      isActive: false,
      sort: before?.sort,
    });
  });

  it('refuses a wrong type and an unknown banner', async () => {
    expect(
      (await failure(replaceHomeBannerImage(3, pngFile('a.gif', 1, 1, 0, 'image/gif'))))?.fieldErrors.file,
    ).toEqual(['Use a JPEG, PNG or WebP picture.']);
    expect((await failure(replaceHomeBannerImage(999, pngFile())))?.status).toBe(404);
  });
});

describe('deleteHomeBanner', () => {
  it('deletes with 204 and answers 404 for an unknown banner', async () => {
    const requests = recordRequests();
    await expect(deleteHomeBanner(4)).resolves.toBeUndefined();
    expect(requests.last()).toMatchObject({ method: 'DELETE' });
    expect(requests.last().url.pathname).toBe('/admin/home-banners/4');
    expect((await listHomeBanners()).total).toBe(4);
    expect((await failure(deleteHomeBanner(4)))?.status).toBe(404);
  });
});

describe('saveHomeBannerOrder', () => {
  it('sends the ids of every banner in the wanted order and writes the places', async () => {
    const requests = recordRequests();
    expect(await saveHomeBannerOrder({ ids: [5, 4, 3, 2, 1] })).toEqual({ updated: 5 });
    expect(requests.last()).toMatchObject({ method: 'POST', body: { ids: [5, 4, 3, 2, 1] } });
    expect(requests.last().url.pathname).toBe('/admin/home-banners/order');
    const { data } = await listHomeBanners({ sort: ['sort'], order: ['asc'] });
    expect(data.map((banner) => banner.id)).toEqual([5, 4, 3, 2, 1]);
    expect(data.map((banner) => banner.sort)).toEqual([0, 1, 2, 3, 4]);
  });

  it('answers 422 stale on the ids when the list is short, long, repeated or holds an unknown id', async () => {
    for (const ids of [
      [1, 2],
      [1, 2, 3, 4, 5, 6],
      [1, 1, 2, 3, 4],
      [1, 2, 3, 4, 99],
    ]) {
      const error = await failure(saveHomeBannerOrder({ ids }));
      expect(error?.status).toBe(422);
      expect(error?.fieldErrors.ids).toEqual(['The banners changed meanwhile. Reload and try again.']);
      expect(error?.fieldCodes.ids).toEqual(['stale']);
    }
    expect(
      (await listHomeBanners({ sort: ['sort'], order: ['asc'] })).data.map((banner) => banner.id),
    ).toEqual([1, 2, 3, 4, 5]);
  });
});
