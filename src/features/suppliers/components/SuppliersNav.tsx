// SuppliersNav: the two rows of links under the Suppliers page's title (decision 046), as on the Product / Services page: the strip of
// suppliers (one tab each, with a dot for its health) and the row of views. It only draws what `lib/suppliersNav` works out.
import { StatusDot, StripTabs, ViewLinks } from '@/components/ui';
import type { SuppliersViewId } from '../lib/paths';
import { currentTab, supplierTabs, supplierViewLinks } from '../lib/suppliersNav';
import type { SuppliersViewSpec } from '../lib/suppliersViews';
import { STATE_BADGE, supplierState } from '../lib/state';
import type { Supplier } from '../types';

export interface SuppliersNavProps {
  suppliers: readonly Supplier[];
  /** The supplier on screen, if any. */
  selectedId: number | undefined;
  view: SuppliersViewId;
  /** The views the role may use now. */
  usable: readonly SuppliersViewSpec[];
}

/** The strip of suppliers (left out when there is none yet), then the row of views. */
export function SuppliersNav({ suppliers, selectedId, view, usable }: SuppliersNavProps) {
  const tabs = supplierTabs(suppliers, view).map((tab) => ({
    ...tab,
    // The dot is decorative; the state in words is the link's description.
    marker: <StatusDot tone={STATE_BADGE[supplierState(tab.supplier)].tone} />,
    description: STATE_BADGE[supplierState(tab.supplier)].label,
  }));
  return (
    <>
      {tabs.length > 0 && (
        <StripTabs items={tabs} current={currentTab(view, selectedId)} ariaLabel="Suppliers" />
      )}
      <ViewLinks items={supplierViewLinks(usable, selectedId)} current={view} ariaLabel="Views" />
    </>
  );
}
