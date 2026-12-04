// The Refine resources of the storefront feature after decision 025 (Shop content trimmed), the Home banners and Home sections tabs and
// decision 047 (the retail price rules and changes are gone): which ones are registered and with which operations. The TAC catalogue, the three search tool lists and the
// two retail pricing lists are gone.
import { describe, expect, it } from 'vitest';
import { storefrontResources } from './resources';

describe('storefrontResources', () => {
  it('registers the six resources and none of the retired ones', () => {
    expect(Object.keys(storefrontResources).sort()).toEqual([
      'content-pages',
      'help-articles',
      'home-banners',
      'home-sections',
      'legal-documents',
      'service-listings',
    ]);
  });

  it('gives each resource only the operations its endpoints offer', () => {
    // Legal documents are written and published, never edited or deleted.
    expect(Object.keys(storefrontResources['legal-documents'] ?? {}).sort()).toEqual([
      'create',
      'list',
      'show',
    ]);
    // The shop price rules and their price changes are gone (decision 047).
    expect(storefrontResources['retail-price-rules']).toBeUndefined();
    expect(storefrontResources['retail-price-changes']).toBeUndefined();
    // So is the home banners list; the banners are added, changed, replaced, deleted and ordered through the typed functions.
    expect(Object.keys(storefrontResources['home-banners'] ?? {})).toEqual(['list']);
    // The home sections are the same: a list, and every write through the typed functions.
    expect(Object.keys(storefrontResources['home-sections'] ?? {})).toEqual(['list']);
    for (const name of ['service-listings', 'content-pages', 'help-articles']) {
      expect(Object.keys(storefrontResources[name] ?? {}).sort(), name).toEqual([
        'create',
        'list',
        'show',
        'update',
      ]);
    }
  });
});
