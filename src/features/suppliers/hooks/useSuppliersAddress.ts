// Which supplier and which view of the Suppliers page are on screen, kept in the address (`?supplier=4&view=connection`, decisions 046 and 047). An
// unknown or missing supplier is the first one; a view that is unknown, that the role may not use, or that needs a supplier when there is
// none falls back to the first view it may use (the supplier's health, else +Add Supplier). Every address is written by `suppliersPath`.
import { useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  isSuppliersView,
  parseKindParam,
  parseSupplierParam,
  suppliersPath,
  VIEW_PARAM,
  type SuppliersLink,
  type SuppliersViewId,
} from '../lib/paths';
import { defaultSupplierView, usableSupplierViews, type SuppliersViewSpec } from '../lib/suppliersViews';
import type { Supplier } from '../types';
import type { SupplierGrants } from './useSupplierGrants';

/**
 * `suppliers` is the list once read (undefined while it loads or failed). `view` is undefined until the list and the permissions are known, and
 * null when the role may use no view. `usable` are the views the row of links offers. `open` goes to an address of the page.
 */
export function useSuppliersAddress(suppliers: readonly Supplier[] | undefined, grants: SupplierGrants) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const wanted = parseSupplierParam(params);
  const selected = suppliers?.find((supplier) => supplier.id === wanted) ?? suppliers?.[0];
  const kind = parseKindParam(params);
  const rawView = params.get(VIEW_PARAM);

  const usable: SuppliersViewSpec[] | undefined =
    suppliers === undefined || !grants.ready
      ? undefined
      : usableSupplierViews(grants, selected !== undefined);
  const view: SuppliersViewId | null | undefined =
    usable === undefined
      ? undefined
      : isSuppliersView(rawView) && usable.some((spec) => spec.id === rawView)
        ? rawView
        : defaultSupplierView(usable);

  const open = useCallback(
    (link: SuppliersLink, options?: { replace?: boolean }) => void navigate(suppliersPath(link), options),
    [navigate],
  );

  return { selected, view, kind, usable, open };
}
