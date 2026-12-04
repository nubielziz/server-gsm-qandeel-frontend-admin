// Public surface of the storefront feature: the `/admin/service-listings`, content-pages, home-banners, home-sections, help-articles and legal-documents
// API functions, their types, the data-provider registry, the link builder `storefrontListPath` for Shop content, `lossWords` (the red
// "Loss of $X per order" line the services pages show while clearance is on) and the one component the Product / Services page mounts:
// the edit view's Retail Purchase part (`RetailPurchasePart`: whether the service is on the shop and why not, the typed shop price and the
// shop page, each section saved on its own). The shop publishes by itself (decision 047), so the publish runs and the shop price rules
// have no screens, hooks or functions here any more. The Shop content page itself is not re-exported here: it loads lazily from `./pages`.
export * from './api';
export type { ShopPublishFailure } from './components/shop/types';
export { RetailPurchasePart } from './components/retailPurchase/RetailPurchasePart';
export type { RetailPurchasePartProps } from './components/retailPurchase/types';
export { useStorefrontGrants, type StorefrontGrants } from './hooks/useStorefrontGrants';
export { lossWords } from './lib/money';
export { storefrontListPath, type StorefrontLink } from './lib/paths';
export * from './types';
