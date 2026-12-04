// Mock of the home section routes (`/admin/home-sections`, `/order`, `/:id`, and the four picture routes under `/:id/images`).
// The rules are sectionRules.ts and the joined answer is sectionDto.ts. The service search and the group list of the dialog are the
// services mock's own routes, not repeated here.
import { http, HttpResponse, type HttpHandler } from 'msw';
import { readLink, readPicture, readTitle, type Field } from './bannerRules';
import { bodyOf, invalid, listAnswer, notFound, signedIn } from './http';
import { multipartOf } from './multipart';
import { sectionLookup, toSection } from './sectionDto';
import {
  asSectionCodes,
  pictureRefusal,
  readChange,
  readNewSection,
  readOrder,
  STALE_PICTURES_WORDS,
  STALE_SECTIONS_WORDS,
} from './sectionRules';
import { storefrontStore } from './store';
import type { MockSection, Stores } from './types';

/** The rows in the order the shop shows them: `sort`, then `id`. */
function ordered(stores: Stores): MockSection[] {
  return stores.sections.list().sort((a, b) => a.sort - b.sort || a.id - b.id);
}

/** The next free id of a picture: pictures are numbered across all sections. */
function nextImageId(stores: Stores): number {
  return (
    stores.sections
      .list()
      .reduce((top, row) => row.images.reduce((m, image) => Math.max(m, image.id), top), 0) + 1
  );
}

/** The section of a picture route: it must exist and hold pictures, or the answer is 404. */
function pictureSection(stores: Stores, id: unknown): MockSection | undefined {
  const row = stores.sections.find(String(id));
  return row?.kind === 'images' ? row : undefined;
}

/** The home section routes. The specific routes (`/order`, `/:id/images/order`) come before the ones with an id. */
export const homeSectionRoutes: HttpHandler[] = [
  http.get('*/admin/home-sections', ({ request }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const lookup = await sectionLookup();
      return listAnswer(
        ordered(stores).map((row) => toSection(row, lookup)),
        request,
        ['title'],
      );
    }),
  ),

  http.post('*/admin/home-sections/order', ({ request }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const rows = ordered(stores);
      const ids = readOrder(
        (await bodyOf(request)).ids,
        rows.map((row) => row.id),
        STALE_SECTIONS_WORDS,
      );
      if (!Array.isArray(ids)) return invalid([ids]);
      // Positions become 1, 2, 3; the answer counts the sections that moved.
      let updated = 0;
      ids.forEach((id, place) => {
        if (stores.sections.find(id)?.sort !== place + 1) updated += 1;
        stores.sections.patch(id, { sort: place + 1 });
      });
      return HttpResponse.json({ updated });
    }),
  ),

  http.post('*/admin/home-sections', ({ request }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const lookup = await sectionLookup();
      const made = readNewSection(await bodyOf(request), lookup);
      if ('errors' in made) return invalid(made.errors);
      const now = new Date().toISOString();
      const rows = ordered(stores);
      const created = stores.sections.insert({
        ...made.section,
        isActive: true,
        sort: rows.length === 0 ? 1 : Math.max(...rows.map((row) => row.sort)) + 1,
        images: [],
        createdAt: now,
        updatedAt: now,
      });
      return HttpResponse.json(toSection(created, lookup), { status: 201 });
    }),
  ),

  http.post('*/admin/home-sections/:id/images/order', ({ request, params }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const row = pictureSection(stores, params.id);
      if (!row) return notFound('section', params.id);
      const ids = readOrder(
        (await bodyOf(request)).ids,
        row.images.map((image) => image.id),
        STALE_PICTURES_WORDS,
      );
      if (!Array.isArray(ids)) return invalid([ids]);
      const before = row.images.map((image) => image.id);
      const byId = new Map(row.images.map((image) => [image.id, image]));
      row.images = ids.flatMap((id) => byId.get(id) ?? []);
      return HttpResponse.json({ updated: ids.filter((id, place) => before[place] !== id).length });
    }),
  ),

  http.post('*/admin/home-sections/:id/images', ({ request, params }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const row = stores.sections.find(String(params.id));
      if (!row) return notFound('section', params.id);
      const form = await multipartOf(request);
      const errors: Field[] = [];
      const title = readTitle(form.fields.title, errors);
      const linkUrl = readLink(form.fields.linkUrl, errors);
      // The wrong kind and a full section are refused on the file, whatever else is wrong with the request.
      const refusal = pictureRefusal(row);
      if (refusal) errors.unshift(refusal);
      if (errors.length > 0) return invalid(asSectionCodes(errors));
      const picture = readPicture(form.file);
      if (picture instanceof Response) return picture;
      row.images.push({ id: nextImageId(stores), title: title ?? '', linkUrl: linkUrl ?? null, ...picture });
      stores.sections.patch(row.id, { updatedAt: new Date().toISOString() });
      return HttpResponse.json(toSection(row, await sectionLookup()), { status: 201 });
    }),
  ),

  http.patch('*/admin/home-sections/:id/images/:imageId', ({ request, params }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const row = pictureSection(stores, params.id);
      const image = row?.images.find((item) => item.id === Number(params.imageId));
      if (!row || !image) return notFound('picture', params.imageId);
      const body = await bodyOf(request);
      if (!('title' in body) && !('linkUrl' in body))
        return invalid([{ field: 'body', message: 'Send at least one field to change.' }]);
      const errors: Field[] = [];
      const title = 'title' in body ? readTitle(body.title, errors) : undefined;
      const linkUrl = 'linkUrl' in body ? readLink(body.linkUrl, errors) : undefined;
      if (errors.length > 0) return invalid(asSectionCodes(errors));
      if (title !== undefined) image.title = title;
      if (linkUrl !== undefined) image.linkUrl = linkUrl;
      stores.sections.patch(row.id, { updatedAt: new Date().toISOString() });
      return HttpResponse.json(toSection(row, await sectionLookup()));
    }),
  ),

  http.delete('*/admin/home-sections/:id/images/:imageId', ({ request, params }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const row = pictureSection(stores, params.id);
      const image = row?.images.find((item) => item.id === Number(params.imageId));
      if (!row || !image) return notFound('picture', params.imageId);
      row.images = row.images.filter((item) => item !== image);
      stores.sections.patch(row.id, { updatedAt: new Date().toISOString() });
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  http.patch('*/admin/home-sections/:id', ({ request, params }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      const row = stores.sections.find(String(params.id));
      if (!row) return notFound('section', params.id);
      const lookup = await sectionLookup();
      const change = readChange(row, await bodyOf(request), lookup);
      if ('errors' in change) return invalid(change.errors);
      const saved = stores.sections.patch(row.id, { ...change.changes, updatedAt: new Date().toISOString() });
      return HttpResponse.json(toSection(saved ?? row, lookup));
    }),
  ),

  http.delete('*/admin/home-sections/:id', ({ request, params }) =>
    signedIn(request, async () => {
      const stores = await storefrontStore();
      return stores.sections.remove(String(params.id))
        ? new HttpResponse(null, { status: 204 })
        : notFound('section', params.id);
    }),
  ),
];
