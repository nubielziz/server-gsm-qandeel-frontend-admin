// The views of the Suppliers page (decisions 046 and 047), in the order of their links: +Add Supplier, Health & API Log, Connection, +Add Services and
// +Add Group, and which of them a staff member may use. The page draws the one the address names, or the first it may use; the server still checks every call.
import type { SupplierGrants } from '../hooks/useSupplierGrants';
import type { SuppliersViewId } from './paths';

/**
 * One view of the page. `add` draws a "+" before the label. `needsSupplier`: the view is about the supplier chosen on the strip, so it is only
 * offered while there is one. `permission` opens the view at all; the controls inside keep their own locks.
 */
export type SuppliersViewSpec = {
  id: SuppliersViewId;
  label: string;
  add?: boolean;
  needsSupplier: boolean;
  permission: string;
};

/**
 * The views in the order of their links (the owner's order: add a supplier, its log and health, its connection, adding its single services, adding
 * its whole groups). The two last are the only places on this page that add services (decision 047).
 */
export const SUPPLIERS_VIEW_SPECS: readonly SuppliersViewSpec[] = [
  { id: 'add', label: 'Add Supplier', add: true, needsSupplier: false, permission: 'suppliers:create' },
  { id: 'health', label: 'Health & API Log', needsSupplier: true, permission: 'suppliers:read' },
  { id: 'connection', label: 'Connection', needsSupplier: true, permission: 'suppliers:read' },
  { id: 'services', label: 'Add Services', add: true, needsSupplier: true, permission: 'suppliers:read' },
  { id: 'groups', label: 'Add Group', add: true, needsSupplier: true, permission: 'suppliers:read' },
];

/** The views the staff member may use now: the permission is held, and a view about one supplier needs a supplier on the strip. */
export function usableSupplierViews(
  grants: Pick<SupplierGrants, 'can'>,
  hasSupplier: boolean,
  specs: readonly SuppliersViewSpec[] = SUPPLIERS_VIEW_SPECS,
): SuppliersViewSpec[] {
  return specs.filter((spec) => grants.can(spec.permission) && (hasSupplier || !spec.needsSupplier));
}

/** Where the bare page opens: the first view about a supplier (its health), else the first view at all (+Add Supplier), else none. */
export function defaultSupplierView(usable: readonly SuppliersViewSpec[]): SuppliersViewId | null {
  return (usable.find((spec) => spec.needsSupplier) ?? usable[0])?.id ?? null;
}
