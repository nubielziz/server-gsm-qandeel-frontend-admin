// The actions the Suppliers page itself runs, outside any view: the connection test offered by the toast after +Add Supplier saved a supplier.
import { useTestSupplier } from './useSupplierMutations';

/** `test` checks a supplier's connection (the toast's "Test connection" button). */
export function useSupplierPageActions() {
  return { test: useTestSupplier() };
}
