// The addresses of the Suppliers page: `/suppliers?supplier=<id>&view=<view>`. `/suppliers?supplier=<id>` is the deep link other pages use (the
// dashboard's supplier rows and alerts, ARCHITECTURE §5.2) and opens the supplier's first view; `view` names one of the page's views (decision
// 046: a strip of suppliers, then a row of views, like the Product / Services page), and `kind` the kind of service the two add views add
// (decision 047: +Add Services adds single services, +Add Group whole groups).
import type { Id } from '@/lib/api';
import { SUPPLIER_KINDS, type ServiceType } from '@/lib/serviceTypes';

/** The query parameter that holds the selected supplier. */
export const SUPPLIER_PARAM = 'supplier';

/** The query parameter that holds the view. */
export const VIEW_PARAM = 'view';

/** The query parameter that holds the kind of service of the Add Services and Add Group views. */
export const KIND_PARAM = 'kind';

/** The views of the page, in the order of their links: +Add Supplier, then the four views of one supplier (the last two add services). */
export const SUPPLIERS_VIEWS = ['add', 'health', 'connection', 'services', 'groups'] as const;

/** One view of the page. */
export type SuppliersViewId = (typeof SUPPLIERS_VIEWS)[number];

/** Where a link of the page goes: a supplier, a view of it, and the kind the Add Services and Add Group views start on. */
export type SuppliersLink = { supplier?: Id; view?: SuppliersViewId; kind?: ServiceType };

/** The address that opens the Suppliers page with this supplier selected (its first view). */
export function supplierPath(id: Id): string {
  return `/suppliers?${SUPPLIER_PARAM}=${id}`;
}

/** The address of a view of the page; the keys are written in one order, and a key left out is not written. */
export function suppliersPath(link: SuppliersLink = {}): string {
  const params = new URLSearchParams();
  if (link.supplier !== undefined) params.set(SUPPLIER_PARAM, String(link.supplier));
  if (link.view !== undefined) params.set(VIEW_PARAM, link.view);
  if (link.kind !== undefined) params.set(KIND_PARAM, link.kind);
  const query = params.toString();
  return query === '' ? '/suppliers' : `/suppliers?${query}`;
}

/** The supplier id in the address, or null when it is missing or not a whole number. */
export function parseSupplierParam(params: URLSearchParams): Id | null {
  const raw = params.get(SUPPLIER_PARAM);
  return raw !== null && /^\d+$/.test(raw) ? Number(raw) : null;
}

/** Whether a text names a view of the page. */
export function isSuppliersView(value: string | null): value is SuppliersViewId {
  return value !== null && (SUPPLIERS_VIEWS as readonly string[]).includes(value);
}

/** The kind of service in the address; an unknown or missing one is IMEI, the first kind. Rent is not a kind a supplier has (decision 049). */
export function parseKindParam(params: URLSearchParams): ServiceType {
  const raw = params.get(KIND_PARAM);
  return (SUPPLIER_KINDS as readonly string[]).includes(raw ?? '')
    ? (raw as ServiceType)
    : SUPPLIER_KINDS[0]!;
}
