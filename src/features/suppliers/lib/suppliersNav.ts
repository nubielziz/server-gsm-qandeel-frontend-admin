// The two rows of links of the Suppliers page, as data (decision 046): the strip of suppliers (one tab each) and the row of views (+Add Supplier |
// Health & API Log | Connection | +Add Services | +Add Group). Pure, so each rule is a test row; the page hands the items to the kit's StripTabs and ViewLinks.
import type { Supplier } from '../types';
import { suppliersPath, type SuppliersViewId } from './paths';
import type { SuppliersViewSpec } from './suppliersViews';

/** One tab of the strip. */
export type SupplierTabItem = { id: string; label: string; to: string; supplier: Supplier };

/** One link of the row of views. */
export type SupplierViewItem = { id: SuppliersViewId; label: string; to: string; add?: boolean };

/**
 * The strip: every supplier in the list's order, each linking to the same view of that supplier. From +Add Supplier, which is about no
 * supplier, a tab opens the supplier's health.
 */
export function supplierTabs(suppliers: readonly Supplier[], view: SuppliersViewId): SupplierTabItem[] {
  const target: SuppliersViewId = view === 'add' ? 'health' : view;
  return suppliers.map((supplier) => ({
    id: String(supplier.id),
    label: supplier.name,
    to: suppliersPath({ supplier: supplier.id, view: target }),
    supplier,
  }));
}

/** The row of views the staff member may use; each link keeps the supplier on the strip. */
export function supplierViewLinks(
  usable: readonly SuppliersViewSpec[],
  supplierId: number | undefined,
): SupplierViewItem[] {
  return usable.map((spec) => ({
    id: spec.id,
    label: spec.label,
    to: suppliersPath({ ...(supplierId === undefined ? {} : { supplier: supplierId }), view: spec.id }),
    ...(spec.add ? { add: true } : {}),
  }));
}

/** The tab to raise: the supplier on screen, or none while +Add Supplier is open (it is about no supplier). */
export function currentTab(view: SuppliersViewId, supplierId: number | undefined): string {
  return view === 'add' || supplierId === undefined ? '' : String(supplierId);
}
