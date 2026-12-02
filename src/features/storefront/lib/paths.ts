// Addresses of the pages this feature links to. Shop content (`/storefront?tab=help&q=refund`) is built with
// `storefrontListPath`; the page reads the same parameters. The shop publishes by itself (decision 047), so there are no publish or shop
// price rule addresses any more.
import { DEFAULT_TAB, type StorefrontTab } from './tabs';

/** What a link into the Shop content page can set. */
export type StorefrontLink = {
  tab?: StorefrontTab;
  /** The search text of a list tab. */
  q?: string;
};

/**
 * The address of the Shop content page with some state set: `storefrontListPath({ tab: 'help', q: 'refund' })` searches the help
 * articles. The tab is always written when the link sets any state (a search text means the default tab when no tab is named), so an
 * address with a search or a page number never reads as one of the old listing links. `storefrontListPath()` is the bare page. The
 * retired tabs (`landing`, `tac`) cannot be named any more; their old addresses still open the first tab (decision 025).
 */
export function storefrontListPath(link: StorefrontLink = {}): string {
  const tab = link.tab ?? (link.q ? DEFAULT_TAB : undefined);
  const params = new URLSearchParams();
  if (tab) params.set('tab', tab);
  if (link.q) params.set('q', link.q);
  const query = params.toString();
  return query ? `/storefront?${query}` : '/storefront';
}
