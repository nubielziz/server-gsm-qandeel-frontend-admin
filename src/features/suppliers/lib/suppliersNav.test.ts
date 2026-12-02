// Tests for the two rows of links of the Suppliers page (decisions 046 and 047): the strip of suppliers and the row of views.
import { describe, expect, it } from 'vitest';
import type { Supplier } from '../types';
import { currentTab, supplierTabs, supplierViewLinks } from './suppliersNav';
import { SUPPLIERS_VIEW_SPECS } from './suppliersViews';

const supplier = (id: number, name: string) => ({ id, name }) as Supplier;
const suppliers = [supplier(1, 'Atlas'), supplier(2, 'Borealis')];

describe('supplierTabs', () => {
  it('links every supplier, in the list order, to the same view', () => {
    expect(supplierTabs(suppliers, 'connection').map(({ id, label, to }) => ({ id, label, to }))).toEqual([
      { id: '1', label: 'Atlas', to: '/suppliers?supplier=1&view=connection' },
      { id: '2', label: 'Borealis', to: '/suppliers?supplier=2&view=connection' },
    ]);
  });

  it('opens the health of a supplier from +Add Supplier, which is about no supplier', () => {
    expect(supplierTabs(suppliers, 'add')[1]!.to).toBe('/suppliers?supplier=2&view=health');
  });
});

describe('supplierViewLinks', () => {
  it('keeps the supplier on the strip in every link, and marks the three that add something with a plus', () => {
    expect(supplierViewLinks(SUPPLIERS_VIEW_SPECS, 2)).toEqual([
      { id: 'add', label: 'Add Supplier', to: '/suppliers?supplier=2&view=add', add: true },
      { id: 'health', label: 'Health & API Log', to: '/suppliers?supplier=2&view=health' },
      { id: 'connection', label: 'Connection', to: '/suppliers?supplier=2&view=connection' },
      { id: 'services', label: 'Add Services', to: '/suppliers?supplier=2&view=services', add: true },
      { id: 'groups', label: 'Add Group', to: '/suppliers?supplier=2&view=groups', add: true },
    ]);
  });

  it('writes no supplier when there is none', () => {
    expect(supplierViewLinks(SUPPLIERS_VIEW_SPECS.slice(0, 1), undefined)[0]!.to).toBe('/suppliers?view=add');
  });
});

describe('currentTab', () => {
  it('raises the supplier on screen, and none on +Add Supplier', () => {
    expect(currentTab('health', 2)).toBe('2');
    expect(currentTab('add', 2)).toBe('');
    expect(currentTab('health', undefined)).toBe('');
  });
});
