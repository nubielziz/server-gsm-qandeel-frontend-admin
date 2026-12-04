# 051 Home sections

**Context.** On 2026-12-04 the owner asked that the shop's home page keep the hero and the brand strip, and that the other blocks give way to
horizontal sections that staff control: "I create a section named BLACK DISCOUNT and choose which services appear in it and how many. Also the
ability to add pictures, like the banner: horizontal pictures that are discounts." The map has no such route: the backend adds `home_sections`
and nine admin routes (backend decision 089), and the shop reads a public route (shop decision 019). The three repositories work against one
written contract, so no screen waits for another.

**Decision.**

1. **A fifth tab on Shop content: "Home sections"** (`/storefront?tab=sections`), right after Home banners. It opens for `storefront:read`
   like Home banners, Help centre and Search. The page's own permission gate is unchanged.
2. **Nine routes, one typed function each** (`api/homeSections.ts`, every one tagged `@route` and "Backend addition"): `GET` and `POST
   /admin/home-sections`, `PATCH` and `DELETE /admin/home-sections/:id`, `POST /admin/home-sections/order` (`{ ids }`, every section once),
   and the four picture routes `POST /admin/home-sections/:id/images` (multipart), `PATCH` and `DELETE /admin/home-sections/:id/images/:imageId`,
   `POST /admin/home-sections/:id/images/order`. Adding a section needs `storefront:create`; every other change needs `storefront:update`: the
   Shown switch, Edit, Delete, the order, and all four picture routes (a picture is a change of its section, so adding one does not need
   `storefront:create`). The two reads of the picker (a search over `GET /admin/services`, a list of `GET /admin/service-categories`) are
   `api/sectionPickers.ts`, untagged: a feature may not import another, and a second tag on a route would count it twice. They need
   `catalog:read` as the services feature's own lists do; without it the search shows the server's refusal with a Retry.
3. **A section is a title and a kind.** The title is 1 to 80 characters on one line. The kind is "Services" (a row of service cards) or
   "Pictures" (a row of promotion pictures); it is chosen when the section is created and is shown read only afterwards. At most 12 sections:
   the tab shows "n of 12 sections", turns Add section off at 12 and says why, and the server still refuses a thirteenth (422 on `title`, code
   `too_many`) in the dialog.
4. **Where the services come from** (a services section): Hand-picked, Featured services, Best sellers, New arrivals or One group, and "How
   many services to show" (1 to 24, default 8). A card says it in one line ("Hand-picked: 2 services, 1 not on sale", "Automatic: best
   sellers", "Group: Apple", "Group: none (the group was deleted)", "2 pictures"), the limit ("Shows up to 8"), and, for a section the shop
   will leave out (a hand-picked section with no service on sale, a group section whose group is gone, a pictures section with no picture), the
   hint "The shop leaves this section out until it has something to show." An automatic source that turns up empty is only known to the server.
5. **One dialog for Add and Edit.** The server's refusals show under the field they name (`title`, `kind`, `categoryId`, `serviceLimit`,
   `serviceIds`); the console's own checks are hints, and only an empty title stops a request. On Edit only what changed is sent, and nothing is
   sent when nothing did. Moving away from Hand-picked keeps the stored picks on the server (they come back when Hand-picked is chosen again):
   the row shows no picks for another source, so a move back to Hand-picked with an empty list sends no `serviceIds` and the stored picks
   return; picking afresh replaces them. A refusal of the group or of the picks (fields with no input of their own) is cleared before the next
   send, so one refusal never holds the form back.
6. **The picker.** The group field is a searchable list (a button and a floating panel with a search box, built from the kit's parts like the
   country field), not a select: groups can number hundreds. The service search asks the server 300 ms after the last keystroke, from 2
   letters, 20 rows a time with "n more matches"; a click adds the service, a service already picked is marked "Picked", adding is off at 24
   with the reason on the rows, and the picked list is dragged into order (the banners' drag kit) and removed with a button. "Not on sale"
   shows on a saved pick the shop cannot sell now (`onSale` comes with the section row); a service just found by the search has no mark.
   The whole list is sent as `serviceIds` when the dialog is saved.
7. **The pictures of a pictures section** are in its Edit dialog (no second page). A new section is saved first ("Save the section, then add
   its pictures."), then opened with Edit; the dialog is not opened for staff by itself. The panel has the counter "2 of 6 pictures", the
   banners' upload zone (drop files or choose them, several at once, one line per file with the server's words), and the pictures as cards in
   the staff's order: thumbnail, title, link or "No link", size, Edit (the banners' title and link form), Delete (asks first) and a grip to
   drag. Each action is saved at once and the dialog's own Save keeps only the title. The zone is off at 6 pictures and says why. No
   "Will be cropped" note: the shop draws a row of pictures at the shape of the first one, not at the banners' 1400 x 832.
8. **Order.** The sections and the pictures drag like the banners (one call with every id, drops in turn, a refusal such as `stale` gives the
   order back, shows the server's words and reads the list again). `useSavedOrder` is that one rule, now shared by the banners, the sections
   and the pictures of a section.
9. **What is reused from the banners, not copied.** `BannerUpload` takes its limit and its words as props (`UploadWords`; the banners' words are
   the default and read as before); the run of files is `useUploadRun`, and `useBannerUploads` and `useSectionPictureUploads` bring only what
   differs (the send, the fallback title, the toast, the cropping note); `TitleLinkDialog` is the form of both "Edit banner" and "Edit picture";
   `BannerThumb`, `BannerUploadList`, `DragHandle`, `SortableList` and `dragSupport` are used as they are. The banners tab's behaviour and tests
   did not change.
10. **Mocks play the contract** (`mocks/homeSectionRoutes.ts`, `sectionRules.ts`, `sectionDto.ts`, `sectionSeed.ts`): the three sections of the
    backend's migration, a hand-picked "Black discount" (the demo's services 5, on sale, and 14, switched off) and a "Discount pictures" section
    with two pictures; every refusal of the contract with the real server's codes (`required`, `too_long`, `one_line`, `out_of_range`,
    `not_allowed`, `not_found`, `duplicate`, `too_many`, `wrong_kind`, `stale`, `unrecognized_keys`). The service search and the group list are
    the services mock's own routes.

**Consequences.**
- The nine routes are beyond the map. Like the home banners, their `@route` tags show under "Tags that match no manifest endpoint" in
  `npm run routes:coverage` until the manifest is built again with the backend's additions, and `src/mocks/liveRoutes.gen.ts` is not
  regenerated by this feature. MISMATCHES M378 records the routes; the assumed contracts go to `docs/ASSUMED_CONTRACTS.md` at merge time
  (HANDOFF.md, SHARED-NEEDS).
- The Shop content page now has five tabs; the tests that listed four were updated.
- The shop reads the public `GET /store/v1/home-sections?currency=` (active sections only, in order, at most 12, cached for 30 seconds), and
  leaves out a services section with no card to show and a pictures section with no picture, so a change here shows within a minute.
- The tests of this feature were written and not run here (GitHub runs them).
