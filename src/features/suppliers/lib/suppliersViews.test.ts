// Tests for the views of the Suppliers page (decisions 046 and 047): which views a role may use, with and without a supplier, and where the page opens.
import { describe, expect, it } from 'vitest';
import { defaultSupplierView, SUPPLIERS_VIEW_SPECS, usableSupplierViews } from './suppliersViews';

const grantsOf = (...held: string[]) => ({ can: (permission: string) => held.includes(permission) });
const ids = (specs: readonly { id: string }[]) => specs.map((spec) => spec.id);

describe('the views of the Suppliers page', () => {
  it("are in the owner's order: add a supplier, its health and log, its connection, adding its services, adding its groups", () => {
    expect(SUPPLIERS_VIEW_SPECS.map((spec) => spec.label)).toEqual([
      'Add Supplier',
      'Health & API Log',
      'Connection',
      'Add Services',
      'Add Group',
    ]);
  });

  it('draw a plus on the three that add something: a supplier, services and a group', () => {
    expect(SUPPLIERS_VIEW_SPECS.filter((spec) => spec.add).map((spec) => spec.id)).toEqual([
      'add',
      'services',
      'groups',
    ]);
  });

  it('offers every view to a role that may read and create, with a supplier on the strip', () => {
    const usable = usableSupplierViews(grantsOf('suppliers:read', 'suppliers:create'), true);
    expect(ids(usable)).toEqual(['add', 'health', 'connection', 'services', 'groups']);
    expect(defaultSupplierView(usable)).toBe('health');
  });

  it('offers only +Add Supplier while there is no supplier, and opens it', () => {
    const usable = usableSupplierViews(grantsOf('suppliers:read', 'suppliers:create'), false);
    expect(ids(usable)).toEqual(['add']);
    expect(defaultSupplierView(usable)).toBe('add');
  });

  it('leaves +Add Supplier out for a role that may only read, and has nothing to open without a supplier', () => {
    expect(ids(usableSupplierViews(grantsOf('suppliers:read'), true))).toEqual([
      'health',
      'connection',
      'services',
      'groups',
    ]);
    expect(defaultSupplierView(usableSupplierViews(grantsOf('suppliers:read'), false))).toBeNull();
  });
});
