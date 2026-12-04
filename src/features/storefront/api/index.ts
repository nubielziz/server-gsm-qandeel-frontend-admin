// Re-exports the storefront API functions and the data-provider registry. The two lookups of the home section dialog (`sectionPickers.ts`)
// read the services feature's routes without tagging them, so no route is claimed twice.
export * from './contentPages';
export * from './helpArticles';
export * from './homeBanners';
export * from './homeSections';
export * from './legalDocuments';
export * from './listings';
export * from './resources';
export * from './search';
export * from './sectionPickers';
