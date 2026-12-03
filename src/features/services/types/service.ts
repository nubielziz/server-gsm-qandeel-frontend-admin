// Types of the services catalog (the rows of the services lists): a service as the API sends it, its detail with the custom
// fields and group prices, and the bodies of the catalog endpoints. The map gives the tables but no bodies
// (MISMATCHES M10), so every shape below is an assumed contract, narrowed from the generated rows in `schema.gen.ts`.
import type { NamedRef, ServiceType } from '@/features/orders';
import type { RetailPriceSource } from '@/features/storefront';
import type { Decimal, Id, IsoDateTime, Money } from '@/lib/api';
import type { ServiceGroupPriceRow, ServiceRow } from '@/lib/api/schema.gen';

// The orders feature's id-and-name join and service type, re-exported so this feature's types read as one set.
export type { NamedRef, ServiceType };

/** Merchants can order an `active` service; a `disabled` one is hidden from them while its open orders continue. */
export type ServiceStatus = 'active' | 'disabled';

/** `auto` sends new orders to the supplier at once; `manual` makes them wait for an operator to dispatch them. */
export type ExecutionMode = 'auto' | 'manual';

/**
 * Why a live service needs a person, in the order the server lists them. `no_supplier`: an automatic service with no active
 * supplier link. `below_floor`: the base price is under the cost. `publish_failed`: the latest automatic publish attempt for the
 * service did not put it on the shop and it has no shop page at all. The server sends `publish_failed` only with `storefront:read`.
 * (`price_proposal` went with the shop price rules, decision 083.)
 */
export const ATTENTION_REASONS = ['no_supplier', 'below_floor', 'publish_failed'] as const;
export type AttentionReason = (typeof ATTENTION_REASONS)[number];

/**
 * Why a service cannot be put on the shop, in the order the publish rules check them: the service is switched off, its
 * category is switched off, the category is not open to shop buyers, or the type cannot be sold there (a file service).
 */
export const SHOP_BLOCK_REASONS = [
  'service_disabled',
  'category_inactive',
  'b2b_only',
  'not_orderable',
] as const;
export type ShopBlockReason = (typeof SHOP_BLOCK_REASONS)[number];

/**
 * The latest automatic publish attempt that did not put a service on the shop, for a service that still has no shop page: the run it
 * came from (not shown: there is no run screen), why (the blocking reason or the first flag that needs a person, sent as text), the
 * server's detail when it has one, and when. It clears by itself once the service gets a shop page or is switched off.
 */
export type PublishFailure = { runId: Id; reason: string; detail: string | null; at: IsoDateTime };

/**
 * One service, as `GET /admin/services` sends it (assumed contract). The price figures are worked out by the server:
 * `floorPrice` is the lowest price there is: the effective cost (0.0001 for a service with no cost, and 0.0001 whatever the cost
 * while `allowBelowCost` is on), `minProfit` is always `'0.0000'` (decision 081), `marginPct` the margin of the base price over the
 * cost and `belowFloor` says the base price is under the cost (never while `allowBelowCost` is on). `allowBelowCost` is the clearance
 * switch (decision 083, point 3): only an Owner can change it. The console computes none of the figures. `code`, `slaMinutes` and
 * `executionMode` are the demo's columns; the supplier names are joins. `minQty`, `maxQty` and `qtyOptions` are the quantity
 * rule: with pack sizes the buyer picks one of them (and `minQty`/`maxQty` are the smallest and largest pack), without them any
 * whole quantity from `minQty` to `maxQty`. `allowCancel` says a merchant may cancel an order of the service that was never sent,
 * `allowVerify` that a merchant may ask for the verification of a completed order, and `verifyWindowH` for how many hours after
 * completion (0 to 720; `0` means no window). The server always sends the three.
 *
 * `stockDelivery` is "Delivered from code stock": only such a service holds codes, and only its orders take a code from stock first
 * (gift cards and other codes, never unlocks). `stockAvailable` is how many of its codes are `available` now (0 for a service with no
 * codes). `ownCost` is the service's own cost; `cost` stays the cost the server uses, the larger of `ownCost` and the cost of the
 * first usable supplier link. The server always sends the three.
 *
 * The shop and attention keys at the end are optional: the server leaves a key out (it is never `null` or `false` instead) when the session
 * may not read it, so a missing key means "not allowed", not "none". `attention` lists the reasons this session may see.
 * `retailPrice` and `retailPriceSource` go to everyone: the price staff typed for the shop and `manual`, or `null` for both when
 * nothing is typed (the shop then sells at the cost). `listingId`, `isListed` and `shopBlocked` need `storefront:read`.
 * `shopBlocked` is `null` when nothing stops the service from going on the shop.
 */
export type Service = Pick<
  ServiceRow,
  | 'id'
  | 'name'
  | 'basePrice'
  | 'cost'
  | 'minQty'
  | 'maxQty'
  | 'qtyOptions'
  | 'allowCancel'
  | 'allowVerify'
  | 'verifyWindowH'
> & {
  code: string;
  type: ServiceType;
  status: ServiceStatus;
  executionMode: ExecutionMode;
  categoryId: Id;
  category: NamedRef | null;
  /** What the supplier charged before its last change, when the cost changed since the price was set. */
  costChangedFrom: Money | null;
  /** What one unit costs the owner, typed by staff (`0.0000` when none was set); `cost` is the larger of this and the supplier's. */
  ownCost: Money;
  /** "Delivered from code stock": the service holds codes and its orders take one from stock first. */
  stockDelivery: boolean;
  /** How many of the service's codes are `available` now. */
  stockAvailable: number;
  minProfit: Money;
  floorPrice: Money;
  marginPct: Decimal;
  belowFloor: boolean;
  /** The clearance switch: while it is on, any price above zero may be saved, even under the cost. Only an Owner can change it. */
  allowBelowCost: boolean;
  slaMinutes: number;
  supplier: NamedRef | null;
  fallbackSupplier: NamedRef | null;
  attention?: AttentionReason[];
  retailPrice?: Money | null;
  retailPriceSource?: RetailPriceSource | null;
  listingId?: Id | null;
  isListed?: boolean;
  shopBlocked?: ShopBlockReason | null;
};

/**
 * The kinds of custom field a buyer fills in: fifteen. The list is an assumption; the map only has the column. The first four are free
 * text, a number, a choice and long text. The other eleven are the kinds the server checks and cleans itself (decisions 031 and 034): `imei`
 * holds one IMEI (15 digits, a valid check digit), `imei_bulk` up to 30 IMEIs one per line, `imeisv` 16 digits, `serial` a serial number,
 * `iccid` a SIM number, `eid` an eSIM id (32 digits), `meid`, `ecid`, `mac_address`, `mi_lock_code` and `box_sn` (a box serial number).
 * Each is a kind of field for any service type, and the console only names it: the server judges the answers of an order.
 */
export type ServiceFieldType =
  | 'text'
  | 'number'
  | 'select'
  | 'textarea'
  | 'imei'
  | 'imei_bulk'
  | 'imeisv'
  | 'serial'
  | 'iccid'
  | 'eid'
  | 'meid'
  | 'ecid'
  | 'mac_address'
  | 'mi_lock_code'
  | 'box_sn';

/**
 * One custom field of a service (`service_fields`), as the server sends it. Its position in the list is its `sort`. `name` is the
 * field's one visible name: what a supplier receives, unique in the service without regard to letter case. `key` is a hidden
 * identifier the server makes from the name when the field is created; nobody types it and it never changes (the shop and merchant
 * forms send their answers under it). `label` is the text buyers read. `isMainInput` marks the one box that travels as the
 * order's own input (an IMEI, an account, a serial number); a service has at most one. `regex` is the answer pattern the supplier import
 * made from the supplier's lengths; the console shows no input for it and sends a saved field's pattern back untouched (decision 030).
 * The wire is not in the generated map rows
 * (they come from the read-only map), so this type is an assumed contract (MISMATCHES M368).
 */
export type ServiceField = {
  key: string;
  name: string;
  label: string;
  fieldType: ServiceFieldType;
  required: boolean;
  options: string[];
  regex: string;
  isMainInput: boolean;
};

/**
 * One row of the body of `PUT /admin/services/:id/fields`. A row with the `key` of a saved field is that field; a row without a
 * key is a new field and the server makes its key from the name. `label` left out keeps the saved label of a saved field (a new
 * field gets its name), an empty text stores the name. `isMainInput` left out keeps the saved value (false for a new field).
 */
export type ServiceFieldInput = {
  key?: string;
  name: string;
  label?: string;
  fieldType: ServiceFieldType;
  required: boolean;
  options: string[];
  regex: string;
  isMainInput?: boolean;
};

/** The fixed price of a service for one rank; a group with no entry pays the base price less its discount. */
export type ServiceGroupPrice = Pick<ServiceGroupPriceRow, 'groupId' | 'price'>;

/**
 * `GET /admin/services/:id` (assumed contract): the list row plus the parts the editing dialogs start from. There is
 * no read route for the parts alone, so the server is assumed to embed them. The server still sends `options` (the old model,
 * network and MEP lists, decision 030): the console does not read it, and the mock sends it empty so the two answers keep one shape. `publishFailure` needs `storefront:read` (left out
 * without it) and is `null` when the service has no refused publish attempt to show.
 */
export type ServiceDetail = Service & {
  fields: ServiceField[];
  /** The stored option lists, still part of the server's answer; nothing in the console reads them (decision 030). */
  options: readonly unknown[];
  groupPrices: ServiceGroupPrice[];
  publishFailure?: PublishFailure | null;
};

// ---- Bodies ----

/** Body of `POST /admin/services` (assumed contract). Supplier links are made on the Suppliers page. */
export type CreateServiceBody = {
  name: string;
  /**
   * Left out by the console: the server makes the code, `<PREFIX>-<id>` (imei IMEI, server SRV, remote RMT, file FILE, rent RENT; `-2`, `-3` when
   * taken). A code sent with the create is kept, and a taken one is refused (`CODE_TAKEN`).
   */
  code?: string;
  categoryId: Id;
  type: ServiceType;
  slaMinutes: number;
  basePrice: Money;
  /** The quantity rule; leave all three out for one per order. With `qtyOptions` the server derives the smallest and largest. */
  minQty?: number;
  maxQty?: number;
  qtyOptions?: number[];
  /** What a merchant may do with an order of the service; all three start off (`false`, `false`, `0`) when left out. */
  allowCancel?: boolean;
  allowVerify?: boolean;
  /** Hours after completion that a merchant may ask for verification, 0 to 720 on the wire; the console sends 1 to 720 (with 0 the button never shows on the website). */
  verifyWindowH?: number;
  /** "Delivered from code stock"; a new service starts with `false`. The server refuses `false` while codes are in stock (`codes_in_stock`). */
  stockDelivery?: boolean;
  /** The service's own cost, 0 or more; a new service starts at `0.0000`. */
  ownCost?: Money;
};

/**
 * Body of `PATCH /admin/services/:id` (assumed contract): only the fields that change. Switching `status` to `active` also puts the
 * service on the shop (the server does it, decision 083). `allowBelowCost` needs an Owner: anyone else gets `403 FORBIDDEN`.
 */
export type UpdateServiceBody = Partial<CreateServiceBody> & {
  minProfit?: Money;
  status?: ServiceStatus;
  executionMode?: ExecutionMode;
  allowBelowCost?: boolean;
};

/** Body of `PUT /admin/services/:id/fields` (assumed contract): the whole list, in order. */
export type ReplaceFieldsBody = { fields: ServiceFieldInput[] };

/**
 * Body of `PUT /admin/services/:id/group-prices`: one entry per group that has a fixed price, and `retailPriceSeen`, the
 * storefront retail price the form loaded (`null` when it had none). The server keeps the stored retail price when the retail
 * row sent is that same figure, so a price that changed after the form opened is not taken for a typed one.
 * The form always sends the key.
 */
/** A row of the replace: `price: null` gives the group no fixed price; for the shop group it removes the typed shop price (decision 083). */
export type GroupPriceInput = { groupId: Id; price: Money | null };

export type ReplaceGroupPricesBody = { prices: GroupPriceInput[]; retailPriceSeen: Money | null };

/**
 * What `GET /admin/services` filters by (simple-rest field filters plus `q`). `belowFloor` asks for the services
 * priced under their floor; the server decides which ones those are. The shop and attention filters (boolean ones take only `eq`):
 * `needsAttention` is any of the reasons this session may see; `hasSupplier` is an active supplier link; `supplierId` is the
 * primary supplier (the first active link by priority); `isListed` is a shop page that is switched on; `notOnShop` is an active
 * service that is not listed and that nothing blocks. `isListed` and `notOnShop` need `storefront:read`: without it the server
 * answers 403 instead of ignoring them. `stockDelivery` keeps the services that are (or are not) delivered from code stock.
 */
export type ServiceListFilters = {
  q?: string;
  stockDelivery?: boolean;
  type?: ServiceType;
  status?: ServiceStatus;
  belowFloor?: boolean;
  categoryId?: Id;
  needsAttention?: boolean;
  hasSupplier?: boolean;
  supplierId?: Id;
  isListed?: boolean;
  notOnShop?: boolean;
};

/**
 * The columns `GET /admin/services` sorts by (`_sort`): `retailPrice` is the shop price, with services that have none last; `sort` is the stored
 * order merchants see (the group's position, then the service's own position, then the name), the All view's order.
 */
export const SERVICE_SORT_FIELDS = [
  'name',
  'type',
  'cost',
  'basePrice',
  'retailPrice',
  'sort',
  'id',
] as const;
export type ServiceSortField = (typeof SERVICE_SORT_FIELDS)[number];
