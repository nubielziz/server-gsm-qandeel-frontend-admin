// Tests for the tab list: ids, the address helper, and the page permission.
import { describe, expect, it } from 'vitest';
import { isSettingsTab, PAGE_PERMISSIONS, settingsPath, SETTINGS_TABS } from './tabs';

describe('the tabs', () => {
  it('has the demo’s four tabs, the Shop tab after Policies, and the two the map adds last', () => {
    expect(SETTINGS_TABS.map((tab) => tab.id)).toEqual([
      'payments',
      'tax',
      'policies',
      'shop',
      'notifications',
      'log',
      'system',
    ]);
  });

  it('opens the Shop tab with settings:read, the same as Policies', () => {
    const shop = SETTINGS_TABS.find((tab) => tab.id === 'shop');
    expect(shop).toEqual({ id: 'shop', label: 'Shop', permissions: ['settings:read'] });
    expect(SETTINGS_TABS.find((tab) => tab.id === 'policies')?.permissions).toEqual(shop?.permissions);
  });

  it('opens the page for any one of the four read permissions, and every tab needs one of them or settings:update', () => {
    expect(PAGE_PERMISSIONS).toEqual([
      'settings:read',
      'payments:gateways',
      'tax:read',
      'notifications:read',
    ]);
    const allowed: readonly string[] = [...PAGE_PERMISSIONS, 'settings:update'];
    for (const tab of SETTINGS_TABS)
      expect(tab.permissions.some((permission) => allowed.includes(permission))).toBe(true);
  });

  it('knows its own ids, and not the id of the retired webhook tab', () => {
    expect(isSettingsTab('tax')).toBe(true);
    expect(isSettingsTab('shop')).toBe(true);
    expect(isSettingsTab('webhooks')).toBe(false);
    expect(isSettingsTab('nope')).toBe(false);
    expect(isSettingsTab(null)).toBe(false);
  });

  it('builds the address of a tab, leaving the default tab bare', () => {
    expect(settingsPath()).toBe('/settings');
    expect(settingsPath('payments')).toBe('/settings');
    expect(settingsPath('tax')).toBe('/settings?tab=tax');
    expect(settingsPath('shop')).toBe('/settings?tab=shop');
  });
});
