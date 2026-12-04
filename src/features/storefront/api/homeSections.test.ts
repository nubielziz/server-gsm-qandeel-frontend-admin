// Tests for the home section API functions, run against the dev mock API: each one reaches its route with the body of its contract, and the
// server's refusals (the 12 section limit, a stale order, a bad group, a bad pick, a full or wrong-kind picture section) come back as field messages.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiError } from '@/lib/api';
import { setupMockApi, signInAs } from '@/test/mockApi';
import { pngFile } from '../test/bannerFiles';
import { recordRequests } from '../test/requests';
import {
  addHomeSectionImage,
  createHomeSection,
  deleteHomeSection,
  deleteHomeSectionImage,
  listHomeSections,
  saveHomeSectionImageOrder,
  saveHomeSectionOrder,
  searchSectionGroups,
  searchSectionServices,
  updateHomeSection,
  updateHomeSectionImage,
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

/** The seed: the three starting sections (ids 1 to 3), "Black discount" (4, hand-picked) and "Discount pictures" (5, two pictures). */
const SEED_TITLES = [
  'Featured services',
  'Best sellers',
  'New arrivals',
  'Black discount',
  'Discount pictures',
];
const PICTURES_ID = 5;

describe('listHomeSections', () => {
  it('gives the sections in the staff order with their picks and pictures, and the total', async () => {
    const requests = recordRequests();
    const { data, total } = await listHomeSections({ sort: ['sort'], order: ['asc'] });
    expect(requests.last()).toMatchObject({ method: 'GET' });
    expect(requests.last().url.pathname).toBe('/admin/home-sections');
    expect(total).toBe(5);
    expect(data.map((section) => section.title)).toEqual(SEED_TITLES);
    expect(data.map((section) => section.sort)).toEqual([1, 2, 3, 4, 5]);
    expect(data[0]).toMatchObject({
      id: 1,
      kind: 'services',
      source: 'featured',
      serviceLimit: 8,
      isActive: true,
      services: [],
      images: [],
    });
    expect(data.slice(0, 3).map((section) => section.source)).toEqual(['featured', 'popular', 'newest']);
  });

  it('gives the picks of a hand-picked section in order, with the mark of a service that is not on sale', async () => {
    const { data } = await listHomeSections();
    const picked = data.find((section) => section.title === 'Black discount');
    expect(picked?.source).toBe('manual');
    expect(picked?.services.map((service) => [service.id, service.onSale])).toEqual([
      [5, true],
      [14, false],
    ]);
    expect(picked?.services[0]).toMatchObject({ name: 'AT&T USA Premier Unlock', type: 'imei' });
  });

  it('gives the pictures of a pictures section, with no source, limit or picks', async () => {
    const { data } = await listHomeSections();
    const pictures = data.find((section) => section.id === PICTURES_ID);
    expect(pictures).toMatchObject({ kind: 'images', source: null, categoryId: null, serviceLimit: null });
    expect(pictures?.services).toEqual([]);
    expect(pictures?.images.map((image) => image.title)).toEqual(['Black discount', 'Spring sale']);
    expect(pictures?.images[0]).toMatchObject({ imageWidth: 1400, imageHeight: 832 });
    expect(pictures?.images[0].imageUrl).toMatch(/^data:image\/svg\+xml,/);
  });

  it('filters by the Shown switch', async () => {
    await updateHomeSection(2, { isActive: false });
    const requests = recordRequests();
    const hidden = await listHomeSections({ filters: { isActive: false } });
    expect(requests.last().url.searchParams.get('isActive')).toBe('false');
    expect(hidden.data.map((section) => section.title)).toEqual(['Best sellers']);
  });
});

describe('createHomeSection', () => {
  it('sends only the title and the kind, and answers a hand-picked section showing 8, shown and last', async () => {
    const requests = recordRequests();
    const created = await createHomeSection({ title: 'Deals', kind: 'services' });
    expect(requests.last()).toMatchObject({ method: 'POST', body: { title: 'Deals', kind: 'services' } });
    expect(requests.last().url.pathname).toBe('/admin/home-sections');
    expect(created).toMatchObject({
      title: 'Deals',
      kind: 'services',
      source: 'manual',
      serviceLimit: 8,
      categoryId: null,
      isActive: true,
      sort: 6,
      services: [],
      images: [],
    });
  });

  it('takes the picks in the order sent, a group for the source category and an automatic source', async () => {
    const picked = await createHomeSection({ title: 'Picks', kind: 'services', serviceIds: [14, 5, 1] });
    expect(picked.services.map((service) => service.id)).toEqual([14, 5, 1]);
    const best = await createHomeSection({
      title: 'Top',
      kind: 'services',
      source: 'popular',
      serviceLimit: 24,
    });
    expect(best).toMatchObject({ source: 'popular', serviceLimit: 24, services: [] });
    const [group] = (await searchSectionGroups({ end: 1 })).data;
    const grouped = await createHomeSection({
      title: 'One group',
      kind: 'services',
      source: 'category',
      categoryId: group.id,
    });
    expect(grouped).toMatchObject({ source: 'category', categoryId: group.id, categoryName: group.name });
  });

  it('makes a pictures section from the title alone', async () => {
    const created = await createHomeSection({ title: 'Pictures', kind: 'images' });
    expect(created).toMatchObject({
      kind: 'images',
      source: null,
      serviceLimit: null,
      images: [],
      services: [],
    });
  });

  it('refuses a bad title, source, limit, group and picks, each on its own field with the server sentence', async () => {
    const say = async (body: Parameters<typeof createHomeSection>[0]) =>
      (await failure(createHomeSection(body)))?.fieldErrors;
    expect((await failure(createHomeSection({ title: '  ', kind: 'services' })))?.status).toBe(422);
    expect(await say({ title: '  ', kind: 'services' })).toEqual({ title: ['Enter a title.'] });
    expect(await say({ title: 'x'.repeat(81), kind: 'services' })).toEqual({
      title: ['The title can be at most 80 characters.'],
    });
    expect(await say({ title: 'Limit', kind: 'services', serviceLimit: 25 })).toEqual({
      serviceLimit: ['Enter a whole number from 1 to 24.'],
    });
    expect(await say({ title: 'Group', kind: 'services', source: 'category' })).toEqual({
      categoryId: ['Choose a group.'],
    });
    expect(await say({ title: 'Group', kind: 'services', source: 'category', categoryId: 99999 })).toEqual({
      categoryId: ['Choose a group that exists.'],
    });
    expect(await say({ title: 'Picks', kind: 'services', serviceIds: [1, 1] })).toEqual({
      serviceIds: ['Pick a service only once.'],
    });
    expect(await say({ title: 'Picks', kind: 'services', serviceIds: [1, 999] })).toEqual({
      serviceIds: ['Service 999 does not exist.'],
    });
    expect(
      await say({ title: 'Picks', kind: 'services', source: 'featured', serviceIds: [1] }),
    ).toHaveProperty('serviceIds');
    expect(await say({ title: 'Pics', kind: 'images', serviceLimit: 8 })).toHaveProperty('serviceLimit');
  });

  it('refuses a thirteenth section on the title, with the code too_many', async () => {
    for (let index = 0; index < 7; index += 1) {
      await createHomeSection({ title: `Extra ${index}`, kind: 'services' });
    }
    const error = await failure(createHomeSection({ title: 'One too many', kind: 'services' }));
    expect(error?.status).toBe(422);
    expect(error?.fieldErrors.title).toEqual(['The home page holds at most 12 sections. Delete one first.']);
    expect(error?.fieldCodes.title).toEqual(['too_many']);
    expect((await listHomeSections()).total).toBe(12);
  });
});

describe('updateHomeSection', () => {
  it('sends only the keys that change and answers the whole section', async () => {
    const requests = recordRequests();
    expect(await updateHomeSection(4, { title: 'Black Friday' })).toMatchObject({
      title: 'Black Friday',
      source: 'manual',
    });
    expect(requests.last()).toMatchObject({ method: 'PATCH', body: { title: 'Black Friday' } });
    expect(requests.last().url.pathname).toBe('/admin/home-sections/4');
    expect((await updateHomeSection(4, { isActive: false })).isActive).toBe(false);
    expect((await updateHomeSection(4, { serviceLimit: 12 })).serviceLimit).toBe(12);
  });

  it('replaces the picks in the order sent, and keeps them when the source moves away and back', async () => {
    expect((await updateHomeSection(4, { serviceIds: [14, 5, 2] })).services.map((s) => s.id)).toEqual([
      14, 5, 2,
    ]);
    const away = await updateHomeSection(4, { source: 'newest' });
    expect(away).toMatchObject({ source: 'newest', services: [] });
    const back = await updateHomeSection(4, { source: 'manual' });
    expect(back.services.map((service) => service.id)).toEqual([14, 5, 2]);
  });

  it('needs a group in the same request to move to category, and clears it when moving away', async () => {
    const error = await failure(updateHomeSection(4, { source: 'category' }));
    expect(error?.fieldErrors.categoryId).toEqual(['Choose a group.']);
    const [group] = (await searchSectionGroups({ end: 1 })).data;
    const moved = await updateHomeSection(4, { source: 'category', categoryId: group.id });
    expect(moved).toMatchObject({ source: 'category', categoryId: group.id, categoryName: group.name });
    expect((await failure(updateHomeSection(4, { categoryId: 99999 })))?.fieldErrors.categoryId).toEqual([
      'Choose a group that exists.',
    ]);
    const away = await updateHomeSection(4, { source: 'featured' });
    expect(away).toMatchObject({ source: 'featured', categoryId: null, categoryName: null });
  });

  it('refuses an empty body, picks for an automatic source, and the keys of a services section on a pictures section', async () => {
    expect((await failure(updateHomeSection(4, {})))?.status).toBe(422);
    expect((await failure(updateHomeSection(1, { serviceIds: [1] })))?.fieldErrors.serviceIds).toHaveLength(
      1,
    );
    const error = await failure(updateHomeSection(PICTURES_ID, { source: 'featured', serviceLimit: 4 }));
    expect(Object.keys(error?.fieldErrors ?? {}).sort()).toEqual(['serviceLimit', 'source']);
    expect((await updateHomeSection(PICTURES_ID, { title: 'Renamed' })).title).toBe('Renamed');
    expect((await failure(updateHomeSection(999, { title: 'x' })))?.status).toBe(404);
  });
});

describe('deleteHomeSection', () => {
  it('deletes with 204 and answers 404 for an unknown section', async () => {
    const requests = recordRequests();
    await expect(deleteHomeSection(4)).resolves.toBeUndefined();
    expect(requests.last()).toMatchObject({ method: 'DELETE' });
    expect(requests.last().url.pathname).toBe('/admin/home-sections/4');
    expect((await listHomeSections()).total).toBe(4);
    expect((await failure(deleteHomeSection(4)))?.status).toBe(404);
  });
});

describe('saveHomeSectionOrder', () => {
  it('sends the ids of every section in the wanted order and writes the places 1, 2, 3', async () => {
    const requests = recordRequests();
    expect(await saveHomeSectionOrder({ ids: [5, 4, 3, 2, 1] })).toEqual({ updated: 4 });
    expect(requests.last()).toMatchObject({ method: 'POST', body: { ids: [5, 4, 3, 2, 1] } });
    expect(requests.last().url.pathname).toBe('/admin/home-sections/order');
    const { data } = await listHomeSections({ sort: ['sort'], order: ['asc'] });
    expect(data.map((section) => section.id)).toEqual([5, 4, 3, 2, 1]);
    expect(data.map((section) => section.sort)).toEqual([1, 2, 3, 4, 5]);
  });

  it('answers 422 stale on the ids when the list is short, long, repeated or holds an unknown id', async () => {
    for (const ids of [
      [1, 2],
      [1, 2, 3, 4, 5, 6],
      [1, 1, 2, 3, 4],
      [1, 2, 3, 4, 99],
    ]) {
      const error = await failure(saveHomeSectionOrder({ ids }));
      expect(error?.status).toBe(422);
      expect(error?.fieldErrors.ids).toEqual(['The sections changed meanwhile. Reload and try again.']);
      expect(error?.fieldCodes.ids).toEqual(['stale']);
    }
    expect((await listHomeSections()).data.map((section) => section.id)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('addHomeSectionImage', () => {
  it('sends the picture, the title and the link as multipart and answers the whole section with the picture last', async () => {
    const requests = recordRequests();
    const section = await addHomeSectionImage(PICTURES_ID, {
      file: pngFile('new.png'),
      title: 'Third',
      linkUrl: '/blog',
    });
    const sent = requests.last();
    expect(sent.method).toBe('POST');
    expect(sent.url.pathname).toBe('/admin/home-sections/5/images');
    expect(sent.form?.get('file')).toBeInstanceOf(Blob);
    expect(sent.form?.get('title')).toBe('Third');
    expect(sent.form?.get('linkUrl')).toBe('/blog');
    expect(section.id).toBe(PICTURES_ID);
    expect(section.images.map((image) => image.title)).toEqual(['Black discount', 'Spring sale', 'Third']);
    expect(section.images[2]).toMatchObject({ linkUrl: '/blog', imageWidth: 1400, imageHeight: 832 });
  });

  it('leaves the link out when there is none', async () => {
    const requests = recordRequests();
    const section = await addHomeSectionImage(PICTURES_ID, { file: pngFile(), title: 'No link' });
    expect(requests.last().form?.has('linkUrl')).toBe(false);
    expect(section.images[2].linkUrl).toBeNull();
  });

  it('refuses a bad title, a bad link and a wrong type on their own fields', async () => {
    const title = await failure(addHomeSectionImage(PICTURES_ID, { file: pngFile(), title: '   ' }));
    expect(title?.status).toBe(422);
    expect(title?.fieldErrors.title).toHaveLength(1);
    const link = await failure(
      addHomeSectionImage(PICTURES_ID, { file: pngFile(), title: 'Bad', linkUrl: 'javascript:alert(1)' }),
    );
    expect(link?.fieldErrors.linkUrl).toHaveLength(1);
    const type = await failure(
      addHomeSectionImage(PICTURES_ID, { file: pngFile('a.gif', 1400, 832, 0, 'image/gif'), title: 'Gif' }),
    );
    expect(type?.fieldErrors.file).toEqual(['Use a JPEG, PNG or WebP picture.']);
    expect(type?.fieldCodes.file).toEqual(['unsupported_type']);
  });

  it('refuses a seventh picture on the file with the code too_many, a services section on the file, and an unknown section with 404', async () => {
    for (let index = 0; index < 4; index += 1) {
      await addHomeSectionImage(PICTURES_ID, { file: pngFile(), title: `Extra ${index}` });
    }
    const full = await failure(addHomeSectionImage(PICTURES_ID, { file: pngFile(), title: 'One too many' }));
    expect(full?.status).toBe(422);
    expect(full?.fieldErrors.file).toEqual(['A section holds at most 6 pictures. Delete one first.']);
    expect(full?.fieldCodes.file).toEqual(['too_many']);
    const wrong = await failure(addHomeSectionImage(1, { file: pngFile(), title: 'Wrong kind' }));
    expect(wrong?.status).toBe(422);
    expect(wrong?.fieldErrors.file).toEqual(['Pictures can only be added to a pictures section.']);
    expect((await failure(addHomeSectionImage(999, { file: pngFile(), title: 'x' })))?.status).toBe(404);
  });
});

describe('updateHomeSectionImage', () => {
  it('sends only the keys that change, and a null link removes the link', async () => {
    const requests = recordRequests();
    const renamed = await updateHomeSectionImage(PICTURES_ID, 2, { title: 'Winter sale' });
    expect(requests.last()).toMatchObject({ method: 'PATCH', body: { title: 'Winter sale' } });
    expect(requests.last().url.pathname).toBe('/admin/home-sections/5/images/2');
    expect(renamed.images.map((image) => image.title)).toEqual(['Black discount', 'Winter sale']);
    expect((await updateHomeSectionImage(PICTURES_ID, 1, { linkUrl: null })).images[0].linkUrl).toBeNull();
    expect(
      (await updateHomeSectionImage(PICTURES_ID, 1, { linkUrl: 'https://example.com/ok' })).images[0].linkUrl,
    ).toBe('https://example.com/ok');
  });

  it('refuses an empty body and a bad link, and answers 404 for an unknown picture or a services section', async () => {
    expect((await failure(updateHomeSectionImage(PICTURES_ID, 1, {})))?.status).toBe(422);
    expect(
      (await failure(updateHomeSectionImage(PICTURES_ID, 1, { linkUrl: 'javascript:alert(1)' })))?.fieldErrors
        .linkUrl,
    ).toHaveLength(1);
    expect((await failure(updateHomeSectionImage(PICTURES_ID, 99, { title: 'x' })))?.status).toBe(404);
    expect((await failure(updateHomeSectionImage(1, 1, { title: 'x' })))?.status).toBe(404);
  });
});

describe('deleteHomeSectionImage', () => {
  it('deletes with 204, keeps the others in order, and answers 404 for an unknown picture', async () => {
    const requests = recordRequests();
    await expect(deleteHomeSectionImage(PICTURES_ID, 1)).resolves.toBeUndefined();
    expect(requests.last()).toMatchObject({ method: 'DELETE' });
    expect(requests.last().url.pathname).toBe('/admin/home-sections/5/images/1');
    const pictures = (await listHomeSections()).data.find((section) => section.id === PICTURES_ID);
    expect(pictures?.images.map((image) => image.id)).toEqual([2]);
    expect((await failure(deleteHomeSectionImage(PICTURES_ID, 1)))?.status).toBe(404);
  });
});

describe('saveHomeSectionImageOrder', () => {
  it('sends the ids of every picture in the wanted order and writes them', async () => {
    const requests = recordRequests();
    expect(await saveHomeSectionImageOrder(PICTURES_ID, { ids: [2, 1] })).toEqual({ updated: 2 });
    expect(requests.last()).toMatchObject({ method: 'POST', body: { ids: [2, 1] } });
    expect(requests.last().url.pathname).toBe('/admin/home-sections/5/images/order');
    const pictures = (await listHomeSections()).data.find((section) => section.id === PICTURES_ID);
    expect(pictures?.images.map((image) => image.id)).toEqual([2, 1]);
  });

  it('answers 422 stale on the ids for a short, repeated or unknown list, and 404 on a services section', async () => {
    for (const ids of [[1], [1, 1], [1, 99]]) {
      const error = await failure(saveHomeSectionImageOrder(PICTURES_ID, { ids }));
      expect(error?.status).toBe(422);
      expect(error?.fieldErrors.ids).toEqual(['The pictures changed meanwhile. Reload and try again.']);
      expect(error?.fieldCodes.ids).toEqual(['stale']);
    }
    expect((await failure(saveHomeSectionImageOrder(1, { ids: [] })))?.status).toBe(404);
  });
});

describe('the pickers', () => {
  it('search the services by text and ask for a small page', async () => {
    const requests = recordRequests();
    const { data, total } = await searchSectionServices({
      q: 'AT&T',
      sort: ['name'],
      order: ['asc'],
      end: 20,
    });
    expect(requests.last().url.pathname).toBe('/admin/services');
    expect(requests.last().url.searchParams.get('q')).toBe('AT&T');
    expect(total).toBeGreaterThan(0);
    const hit = data.find((service) => service.id === 5);
    expect(hit).toMatchObject({ name: 'AT&T USA Premier Unlock', type: 'imei' });
  });

  it('search the groups by name', async () => {
    const requests = recordRequests();
    const { data, total } = await searchSectionGroups({ sort: ['name'], order: ['asc'], end: 20 });
    expect(requests.last().url.pathname).toBe('/admin/service-categories');
    expect(total).toBeGreaterThan(0);
    expect(data[0]).toMatchObject({ id: expect.any(Number), name: expect.any(String) });
  });
});
