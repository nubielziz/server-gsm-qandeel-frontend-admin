# 047: the shop publishes by itself, at the cost; no shop price rules; a clearance switch (console side)

Status: accepted, 2026-12-02 (the owner's order). The rule is the backend's decision 083 (read it in the backend repository: docs/decisions/083-automatic-shop-publish-and-cost-prices.md). This file is the screens.

## Suppliers page (decision 046 changes)
- Row of views: **+Add Supplier | Health & API Log | Connection | +Add Services | +Add Group** (view ids add, health, connection, services,
  groups; the two last labels are "Add Services" and "Add Group" with the "+"). +Add Services adds single services, +Add Group whole groups.
- Each of the two views: heading "Add services from <name>" (or "Add groups from <name>"), the kind switch, then the add-from-supplier form
  with the supplier fixed and the way fixed (new prop `way` of AddFromSupplierForm: the "Add: Whole groups | Single services" row is not drawn).
- Gone from the Suppliers page: the Services table (the services the supplier already feeds) with its Publish and Edit links buttons.
- Gone from the add-from-supplier form EVERYWHERE (the Suppliers page and Product / Services +Add Service): the notes list ("Price for
  merchants…", "Shop price…", "Order fields…", "Services already…") and the "Last quick add …" line; the "Put on the shop" row (publishing is
  automatic now); the Progress / result section (counts, groups created, the publishing line, "Open the run", "See them in All"). In its place:
  a toast when a whole-groups run starts ("Adding 15 services in the background") and one when it ends ("15 services added", or the
  server's words when it failed); single services keep the button's progress ("Adding 500 of 1,132…") and end with a toast; when an import
  stops part-way only a short error line with Continue stays. The Quick add request sends no `publish` key any more.

## Product / Services
- Gone: the Shop Publish view and every publish-run screen, hook, API function, type and mock; an old `/products?view=publish…` address goes
  to All. Gone from Price Rules: the shop price rules sub-view and the price changes (proposals) with their counts, and the attention reason
  `price_proposal` (its chip and filter).
- All view: one **Active** column (the status switch) replaces Status and Shop; switching it on puts the service on the shop too (the server
  does it). The shop switch, its hook and any bulk shop action go.
- Set Pricing: the shop price box reads "Empty: sold at the cost ($X)" when nothing is typed (source `'manual' | null`, no rule words).
  New switch **"Allow selling below the cost (clearance)"** (`allowBelowCost`, `PATCH /admin/services/:id`): only an Owner can change it
  (`isOwnerRole` in src/lib/auth/permissions.ts; others see it disabled with the title "Only an Owner can change this"). While it is on,
  a price box whose value is under the cost shows a red "Loss of $X per order"; the floor hints use the server's `floorPrice`.
- Retail Purchase part: no rule or proposal UI and no shop switch: it says "On the shop" or "Not on the shop" and, when the server sent
  `publishFailure`, the reason in words (no link to a run). Making the shop page by hand stays.
- Emptying a shop price box (Retail Purchase, or the Pricing grid) removes the typed price: the console sends `retailPrice: null` (the
  grid: the shop row with `price: null`) and the shop sells at the cost again. A Save that turns clearance OFF goes alone (the server raises
  every price under the cost in that call; mixing it with other price edits would send stale figures), and the rank boxes reload after it.

## Mocks
They follow the server: no publish-run and no shop-rule routes; a Quick add run and an import put the active services they create on the shop
(listings in the storefront mock store); a service switched on gets its listing switched on (or made); `allowBelowCost` answers 403 for a
non-Owner. `src/mocks/liveRoutes.gen.ts` is regenerated with `node scripts/gen-live-routes.mjs`.
