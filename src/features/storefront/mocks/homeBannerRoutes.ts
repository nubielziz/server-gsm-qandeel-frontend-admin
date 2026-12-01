// Mock of the home banner routes (`/admin/home-banners`, `/order`, `/:id` and `/:id/image`): list, add (multipart), change, replace the picture,
// delete and save the order. The mock plays the server's rules of the home banners contract: a title of 1 to 120 characters, a link that
// is a site path or an https address, a picture of the right type and size, at most 12 banners, and an order that names every banner
// once. An uploaded picture shows through an object URL in the browser (a made-up media path in tests), like the listing mock.
import { http, HttpResponse, type HttpHandler } from 'msw';
import type { HomeBanner } from '../types';
import { bodyOf, invalid, listAnswer, notFound, signedIn } from './http';
import { MAX_BANNERS, readLink, readPicture, readTitle, type Field } from './bannerRules';
import { multipartOf } from './multipart';
import { storefrontStore } from './store';
import type { Stores } from './types';

/** The rows in the order the shop shows them: `sort`, then `id`. */
function ordered(stores: Stores): HomeBanner[] {
  return stores.banners.list().sort((a, b) => a.sort - b.sort || a.id - b.id);
}

/** The home banner routes. The specific routes (`/order`) come before the ones with an id. */
export const homeBannerRoutes: HttpHandler[] = [
  http.get('*/admin/home-banners', ({ request }) =>
    signedIn(request, async () =>
      listAnswer(ordered(await storefrontStore()), request, ['title', 'linkUrl']),
    ),
  ),

  http.post('*/admin/home-banners/order', ({ request }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const body = await bodyOf(request);
      const rows = ordered(stores);
      const ids = Array.isArray(body.ids) ? body.ids.map(Number) : [];
      const wanted = new Set(rows.map((row) => row.id));
      if (
        ids.length !== rows.length ||
        new Set(ids).size !== ids.length ||
        !ids.every((id) => wanted.has(id))
      ) {
        return invalid([
          { field: 'ids', message: 'The banners changed meanwhile. Reload and try again.', code: 'stale' },
        ]);
      }
      ids.forEach((id, place) => stores.banners.patch(id, { sort: place }));
      return HttpResponse.json({ updated: ids.length });
    }),
  ),

  http.post('*/admin/home-banners', ({ request }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const form = await multipartOf(request);
      const errors: Field[] = [];
      const title = readTitle(form.fields.title, errors);
      const linkUrl = readLink(form.fields.linkUrl, errors);
      if (errors.length > 0) return invalid(errors);
      const rows = ordered(stores);
      if (rows.length >= MAX_BANNERS) {
        return invalid([
          {
            field: 'file',
            message: 'The home page already has 12 banners. Delete one first.',
            code: 'too_many',
          },
        ]);
      }
      const picture = readPicture(form.file);
      if (picture instanceof Response) return picture;
      const now = new Date().toISOString();
      const created = stores.banners.insert({
        ...picture,
        title: title ?? '',
        linkUrl: linkUrl ?? null,
        isActive: true,
        sort: rows.length === 0 ? 0 : Math.max(...rows.map((row) => row.sort)) + 1,
        createdAt: now,
        updatedAt: now,
      });
      return HttpResponse.json(created, { status: 201 });
    }),
  ),

  http.patch('*/admin/home-banners/:id', ({ request, params }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const row = stores.banners.find(String(params.id));
      if (!row) return notFound('banner', params.id);
      const body = await bodyOf(request);
      const keys = ['title', 'linkUrl', 'isActive'].filter((key) => key in body);
      if (keys.length === 0)
        return invalid([{ field: 'body', message: 'Send at least one field to change.' }]);
      const errors: Field[] = [];
      const changes: Partial<HomeBanner> = {};
      if ('title' in body) changes.title = readTitle(body.title, errors);
      if ('linkUrl' in body) changes.linkUrl = readLink(body.linkUrl, errors);
      if ('isActive' in body) {
        if (typeof body.isActive === 'boolean') changes.isActive = body.isActive;
        else errors.push({ field: 'isActive', message: 'Send true or false.' });
      }
      if (errors.length > 0) return invalid(errors);
      return HttpResponse.json(
        stores.banners.patch(row.id, { ...changes, updatedAt: new Date().toISOString() }),
      );
    }),
  ),

  http.post('*/admin/home-banners/:id/image', ({ request, params }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const row = stores.banners.find(String(params.id));
      if (!row) return notFound('banner', params.id);
      const picture = readPicture((await multipartOf(request)).file);
      if (picture instanceof Response) return picture;
      return HttpResponse.json(
        stores.banners.patch(row.id, { ...picture, updatedAt: new Date().toISOString() }),
      );
    }),
  ),

  http.delete('*/admin/home-banners/:id', ({ request, params }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      return stores.banners.remove(String(params.id))
        ? new HttpResponse(null, { status: 204 })
        : notFound('banner', params.id);
    }),
  ),
];
