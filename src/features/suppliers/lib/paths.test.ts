// Tests for the addresses of the Suppliers page (decisions 046 and 047): the deep link, the view links and what the address is read as.
import { describe, expect, it } from 'vitest';
import { isSuppliersView, parseKindParam, parseSupplierParam, supplierPath, suppliersPath } from './paths';

describe('supplierPath and suppliersPath', () => {
  it('keeps the deep link other pages use', () => {
    expect(supplierPath(4)).toBe('/suppliers?supplier=4');
  });

  it('writes the supplier, the view and the kind in one order, and leaves out what is not given', () => {
    expect(suppliersPath()).toBe('/suppliers');
    expect(suppliersPath({ view: 'add' })).toBe('/suppliers?view=add');
    expect(suppliersPath({ kind: 'server', view: 'services', supplier: 2 })).toBe(
      '/suppliers?supplier=2&view=services&kind=server',
    );
    expect(suppliersPath({ kind: 'file', view: 'groups', supplier: 3 })).toBe(
      '/suppliers?supplier=3&view=groups&kind=file',
    );
  });
});

describe('reading the address', () => {
  it('reads a whole-number supplier id, and nothing else', () => {
    expect(parseSupplierParam(new URLSearchParams('supplier=12'))).toBe(12);
    expect(parseSupplierParam(new URLSearchParams('supplier=1.5'))).toBeNull();
    expect(parseSupplierParam(new URLSearchParams('supplier=x'))).toBeNull();
    expect(parseSupplierParam(new URLSearchParams(''))).toBeNull();
  });

  it('knows the five views', () => {
    for (const view of ['add', 'health', 'connection', 'services', 'groups'])
      expect(isSuppliersView(view)).toBe(true);
    expect(isSuppliersView('log')).toBe(false);
    expect(isSuppliersView(null)).toBe(false);
  });

  it('reads the kind, and IMEI for a missing or unknown one', () => {
    expect(parseKindParam(new URLSearchParams('kind=remote'))).toBe('remote');
    expect(parseKindParam(new URLSearchParams('kind=robot'))).toBe('imei');
    // A supplier has no rent kind (decision 049).
    expect(parseKindParam(new URLSearchParams('kind=rent'))).toBe('imei');
    expect(parseKindParam(new URLSearchParams(''))).toBe('imei');
  });
});
