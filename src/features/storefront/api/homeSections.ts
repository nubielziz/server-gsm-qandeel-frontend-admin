// The home sections (`/admin/home-sections*`): the "Home sections" tab of Shop content, the rows of services and the rows of pictures that
// staff build the shop's home page from, below the hero and the brand tiles. The map has no such route: they are a backend addition
// (decision 089), so every function says so and the bodies are the written wire contract (listed in HANDOFF.md).
import {
  apiDelete,
  apiList,
  apiPatch,
  apiPost,
  pathOf,
  type ApiInit,
  type Id,
  type ListQuery,
  type ListResult,
} from '@/lib/api';
import type {
  AddHomeSectionImageInput,
  CreateHomeSectionBody,
  HomeSection,
  HomeSectionOrderBody,
  HomeSectionOrderResult,
  UpdateHomeSectionBody,
  UpdateHomeSectionImageBody,
} from '../types';

/**
 * The sections, in the order the shop shows them (`sort` ascending, then `id`). At most 12 exist, so one page is the whole list; the
 * total is in `x-total-count`. Sorts: `sort`, `id`. Filter: `isActive`. Each row carries its picked services and its pictures.
 * Backend addition.
 * @route GET /admin/home-sections
 */
export function listHomeSections(query: ListQuery = {}, init?: ApiInit): Promise<ListResult<HomeSection>> {
  return apiList<HomeSection>('/admin/home-sections', query, undefined, init);
}

/**
 * Adds a section: it is shown and goes last. A `services` section takes a `source` (default `manual`), a `serviceLimit` (default 8), a
 * `categoryId` for the source `category` and `serviceIds` for `manual`; an `images` section takes only the title and the kind, and its
 * pictures are added afterwards. The server answers 422 on `title` (also the code `too_many` at 12 sections), `source`, `categoryId`,
 * `serviceLimit` or `serviceIds`, each with a sentence to act on.
 * Backend addition.
 * @route POST /admin/home-sections
 */
export function createHomeSection(body: CreateHomeSectionBody, init?: ApiInit): Promise<HomeSection> {
  return apiPost<HomeSection>('/admin/home-sections', body, init);
}

/**
 * Changes a section: the title, the Shown switch (`isActive`) and, for a services section, the source, the group, the limit and the
 * picks. At least one key; `kind` never changes. The rules of create hold for the section as it will be after the change. A pictures
 * section takes only `title` and `isActive`.
 * Backend addition.
 * @route PATCH /admin/home-sections/:id
 */
export function updateHomeSection(id: Id, body: UpdateHomeSectionBody, init?: ApiInit): Promise<HomeSection> {
  return apiPatch<HomeSection>(pathOf('/admin/home-sections/:id', { id }), body, init);
}

/**
 * Deletes a section with its picks and its picture rows (404 when it is unknown). The services stay as they are and the stored picture
 * files are kept: files are named by their content.
 * Backend addition.
 * @route DELETE /admin/home-sections/:id
 */
export function deleteHomeSection(id: Id, init?: ApiInit): Promise<void> {
  return apiDelete<void>(pathOf('/admin/home-sections/:id', { id }), undefined, init);
}

/**
 * Saves the order: `ids` must be exactly the ids of all sections, each once, in the wanted order. When the sections changed meanwhile
 * the server answers 422 on `ids` with the code `stale` and writes nothing. The answer counts the sections that moved.
 * Backend addition.
 * @route POST /admin/home-sections/order
 */
export function saveHomeSectionOrder(
  body: HomeSectionOrderBody,
  init?: ApiInit,
): Promise<HomeSectionOrderResult> {
  return apiPost<HomeSectionOrderResult>('/admin/home-sections/order', body, init);
}

/**
 * Adds a picture to a pictures section: the file, its title and an optional link, sent as `multipart/form-data` (the browser sets the
 * boundary). It goes last, and the answer is the whole section. The refusals are a home banner's: 422 on `file` (`empty`,
 * `unsupported_type`, `corrupt`, `animated`, `too_small`, `too_large_dimensions`, `rotated`, and `too_many` at 6 pictures), on `title`
 * and on `linkUrl`, or 413 over 2 MiB. A section of another kind answers 422 on `file`.
 * Backend addition.
 * @route POST /admin/home-sections/:id/images
 */
export function addHomeSectionImage(
  id: Id,
  input: AddHomeSectionImageInput,
  init?: ApiInit,
): Promise<HomeSection> {
  const form = new FormData();
  form.append('file', input.file);
  form.append('title', input.title);
  // An empty text part means "no link" to the server, so it is sent only when there is a link.
  if (input.linkUrl) form.append('linkUrl', input.linkUrl);
  return apiPost<HomeSection>(pathOf('/admin/home-sections/:id/images', { id }), form, init);
}

/**
 * Changes a picture's title or link (`null` or an empty text removes the link). At least one key; the answer is the whole section.
 * The server refuses a link that is not a site path or an https address (422 on `linkUrl`). An unknown section or picture is 404.
 * Backend addition.
 * @route PATCH /admin/home-sections/:id/images/:imageId
 */
export function updateHomeSectionImage(
  id: Id,
  imageId: Id,
  body: UpdateHomeSectionImageBody,
  init?: ApiInit,
): Promise<HomeSection> {
  return apiPatch<HomeSection>(
    pathOf('/admin/home-sections/:id/images/:imageId', { id, imageId }),
    body,
    init,
  );
}

/**
 * Deletes a picture of a section (404 when the section or the picture is unknown). The stored file is kept.
 * Backend addition.
 * @route DELETE /admin/home-sections/:id/images/:imageId
 */
export function deleteHomeSectionImage(id: Id, imageId: Id, init?: ApiInit): Promise<void> {
  return apiDelete<void>(
    pathOf('/admin/home-sections/:id/images/:imageId', { id, imageId }),
    undefined,
    init,
  );
}

/**
 * Saves the order of a section's pictures: `ids` must be exactly the ids of all its pictures, each once. When they changed meanwhile the
 * server answers 422 on `ids` with the code `stale` and writes nothing. The answer counts the pictures that moved.
 * Backend addition.
 * @route POST /admin/home-sections/:id/images/order
 */
export function saveHomeSectionImageOrder(
  id: Id,
  body: HomeSectionOrderBody,
  init?: ApiInit,
): Promise<HomeSectionOrderResult> {
  return apiPost<HomeSectionOrderResult>(pathOf('/admin/home-sections/:id/images/order', { id }), body, init);
}
