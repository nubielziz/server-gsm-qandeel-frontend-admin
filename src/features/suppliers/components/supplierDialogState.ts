// Which dialog of the Suppliers page is open and what it was opened for. One value, so only one dialog is open at a time and
// the row or supplier it acts on travels with it. Connecting, editing the connection and adding services are views of the page, not
// dialogs (decisions 046 and 047); what is left asks before it acts.
import type { Supplier, SupplierLink } from '../types';

/** The dialog that is open and what it was opened for. */
export type SupplierDialogState =
  /** `links` are the services the supplier serves, for the "N services go to their fallback" sentence; unknown until loaded. */
  | { kind: 'disable'; supplier: Supplier; links: readonly SupplierLink[] | undefined }
  | { kind: 'delete'; supplier: Supplier }
  | { kind: 'reroute'; supplier: Supplier };
