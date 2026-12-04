// The storefront feature's dev mocks (`mocks: FeatureMocks`, found by src/mocks/handlers/index.ts): the listing, content page, help
// article, home banner, home section, legal document and Search tab routes, seeded from the demo. There are no publish run and no shop price rule routes:
// the shop publishes by itself (decision 047), which the suppliers and services mocks play through `autoPublish`. Deletable with the rest
// of the mock layer; the feature's own code never imports it.
import type { FeatureMocks } from '@/mocks/featureMocks';
import { helpRoutes } from './helpRoutes';
import { homeBannerRoutes } from './homeBannerRoutes';
import { homeSectionRoutes } from './homeSectionRoutes';
import { legalRoutes } from './legalRoutes';
import { listingRoutes } from './listingRoutes';
import { pageRoutes } from './pageRoutes';
import { searchRoutes } from './searchRoutes';
import { resetStorefrontStore } from './store';

export { autoPublish, setClearance } from './handOver';
export { shopFactsReader, type MockPublishFailure, type ShopFacts } from './shopFacts';

/** What the mock layer finds: the routes and how to reset them. */
export const mocks: FeatureMocks = {
  // Each file lists its specific routes (`:id/image`) before the generic ones.
  handlers: [
    ...listingRoutes,
    ...pageRoutes,
    ...helpRoutes,
    ...homeBannerRoutes,
    ...homeSectionRoutes,
    ...legalRoutes,
    ...searchRoutes,
  ],
  reset: resetStorefrontStore,
};
