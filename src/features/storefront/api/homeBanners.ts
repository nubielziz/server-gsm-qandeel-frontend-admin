// The home banners (`/admin/home-banners*`): the "Home banners" tab of Shop content, the pictures that slide in the middle of the shop's
// home page. The map has no such route: they are a backend addition (contract of the home banners feature), so every function says so
// and the bodies are assumed contracts (listed in HANDOFF.md).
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
  CreateHomeBannerInput,
  HomeBanner,
  HomeBannerOrderBody,
  HomeBannerOrderResult,
  UpdateHomeBannerBody,
} from '../types';

/**
 * The banners, in the order the shop shows them (`sort` ascending, then `id`). At most 12 exist, so one page is the whole list; the
 * total is in `x-total-count`. Filter: `isActive`.
 * Backend addition.
 * @route GET /admin/home-banners
 */
export function listHomeBanners(query: ListQuery = {}, init?: ApiInit): Promise<ListResult<HomeBanner>> {
  return apiList<HomeBanner>('/admin/home-banners', query, undefined, init);
}

/**
 * Adds a banner: one picture and its title, and an optional link. Sent as `multipart/form-data` (the browser sets the boundary). The new
 * banner is shown and goes last. The server reads the type from the content and answers 422 on `file` (`empty`, `unsupported_type`,
 * `corrupt`, `animated`, `too_small`, `too_large_dimensions`, `too_many`), on `title` and on `linkUrl`, or 413 over 2 MiB.
 * Backend addition.
 * @route POST /admin/home-banners
 */
export function createHomeBanner(input: CreateHomeBannerInput, init?: ApiInit): Promise<HomeBanner> {
  const form = new FormData();
  form.append('file', input.file);
  form.append('title', input.title);
  // An empty text part means "no link" to the server, so it is sent only when there is a link.
  if (input.linkUrl) form.append('linkUrl', input.linkUrl);
  return apiPost<HomeBanner>('/admin/home-banners', form, init);
}

/**
 * Changes a banner: the title, the link (`null` or an empty text removes it) and the Shown switch (`isActive`). At least one key. The
 * server refuses a link that is not a site path or an https address (422 on `linkUrl`).
 * Backend addition.
 * @route PATCH /admin/home-banners/:id
 */
export function updateHomeBanner(id: Id, body: UpdateHomeBannerBody, init?: ApiInit): Promise<HomeBanner> {
  return apiPatch<HomeBanner>(pathOf('/admin/home-banners/:id', { id }), body, init);
}

/**
 * Replaces the picture of a banner (title, link, place and switch stay). Sent as `multipart/form-data` with one part `file`; the
 * refusals are the ones of `createHomeBanner` on `file`.
 * Backend addition.
 * @route POST /admin/home-banners/:id/image
 */
export function replaceHomeBannerImage(id: Id, file: File, init?: ApiInit): Promise<HomeBanner> {
  const form = new FormData();
  form.append('file', file);
  return apiPost<HomeBanner>(pathOf('/admin/home-banners/:id/image', { id }), form, init);
}

/**
 * Deletes a banner (404 when it is unknown). The stored picture file is kept: files are named by their content.
 * Backend addition.
 * @route DELETE /admin/home-banners/:id
 */
export function deleteHomeBanner(id: Id, init?: ApiInit): Promise<void> {
  return apiDelete<void>(pathOf('/admin/home-banners/:id', { id }), undefined, init);
}

/**
 * Saves the order: `ids` must be exactly the ids of all banners, each once, in the wanted order. When the banners changed meanwhile the
 * server answers 422 on `ids` ("The banners changed meanwhile. Reload and try again.") and writes nothing.
 * Backend addition.
 * @route POST /admin/home-banners/order
 */
export function saveHomeBannerOrder(
  body: HomeBannerOrderBody,
  init?: ApiInit,
): Promise<HomeBannerOrderResult> {
  return apiPost<HomeBannerOrderResult>('/admin/home-banners/order', body, init);
}
