// Tests for how the services feature plugs into the app: it fills the Product / Services page, and the page opens for any role that reads one of its views.
import { describe, expect, it } from 'vitest';
import { hasPermission } from '@/lib/auth/permissions';
import { manifest } from './manifest';

describe('services manifest', () => {
  it('fills the Product / Services page at its own name and heading', () => {
    expect(manifest.id).toBe('services');
    expect(manifest.page).toMatchObject({ name: 'products', heading: 'Product / Services' });
  });

  it('opens the page for any one of the catalog, pricing and inventory read permissions', () => {
    const permission = manifest.page?.permission;
    expect(permission).toEqual(['catalog:read', 'pricing:read', 'inventory:read']);
    for (const held of ['catalog:read', 'pricing:read', 'inventory:read', 'catalog:*', '*']) {
      expect(hasPermission([held], permission ?? [])).toBe(true);
    }
    // storefront:read opens nothing on this page since the publish runs went (decision 047).
    for (const held of [
      'suppliers:read',
      'legal:read',
      'orders:read',
      'storefront:create',
      'storefront:read',
    ]) {
      expect(hasPermission([held], permission ?? [])).toBe(false);
    }
  });

  it('keeps the service search of the command palette', () => {
    expect(manifest.palette?.map((source) => source.id)).toEqual(['services']);
  });
});
