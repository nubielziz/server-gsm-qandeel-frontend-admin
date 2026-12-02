// What the mock server keeps for the services feature: the demo's own numbers (a price as a number, a flag as a boolean), which the
// DTO mappers in dto.ts turn into the API's shapes. The mock plays the server, so it works out the floor (the cost), the margin and "below cost".
import type {
  InventoryStatus,
  PricingRounding,
  PricingRuleKind,
  PricingRuleScope,
  ServiceField,
  ServiceGroupPrice,
  ServiceType,
} from '../types';

/** A service as the mock server keeps it. */
export type MockService = {
  id: number;
  code: string;
  name: string;
  type: ServiceType;
  categoryId: number;
  /** What the supplier link charges (the demo's cost). The cost the service uses is the larger of this and `ownCost` (`costOf`). */
  cost: number;
  /** The service's own cost, typed by staff; 0 when none was set. */
  ownCost: number;
  /** "Delivered from code stock": only such a service holds codes (the import is refused for any other). */
  stockDelivery: boolean;
  /** What the supplier charged before its last change; null when it did not change. */
  costWas: number | null;
  price: number;
  slaMinutes: number;
  /** The quantity rule: with packs, min and max are the smallest and largest pack. */
  minQty: number;
  maxQty: number;
  qtyOptions: number[];
  /** What a merchant may do with an order of the service; the window is in hours, 0 to 720, and 0 means none. */
  allowCancel: boolean;
  allowVerify: boolean;
  verifyWindowH: number;
  status: 'active' | 'disabled';
  auto: boolean;
  /** The clearance switch (decision 083, point 3): while it is on, the floor is 0.0001 whatever the cost. */
  allowBelowCost: boolean;
  fields: ServiceField[];
  groupPrices: ServiceGroupPrice[];
};

/** A category as the mock server keeps it. */
export type MockCategory = {
  id: number;
  name: string;
  type: ServiceType;
  allowedGroupIds: number[];
  sort: number;
  isActive: boolean;
};

/** A rank (the demo's `GROUPS`), with its discount in percent. */
export type MockGroup = { id: number; name: string; kind: string; discountPercent: number };

/** A merchant, only as far as pricing needs it: its name and group. */
export type MockMerchant = { id: number; name: string; groupId: number };

/** A pricing rule as the mock server keeps it; amounts are numbers. */
export type MockRule = {
  id: number;
  scope: PricingRuleScope;
  targetId: number | null;
  groupId: number | null;
  kind: PricingRuleKind;
  percent: number;
  fixed: number;
  rounding: PricingRounding;
  minProfit: number;
  priority: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
};

/** A stock code as the mock server keeps it. */
export type MockCode = {
  id: number;
  serviceId: number;
  /** The whole code; the API only ever sends it masked. */
  code: string;
  status: InventoryStatus;
  orderId: number | null;
  batchRef: string;
  createdAt: string;
};
