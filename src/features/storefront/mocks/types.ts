// What the storefront mock server keeps. Content pages, help articles and legal documents are stored in the shape the
// API sends them (the console types), the listings as rows that are joined with their service when they are read. There are no publish
// runs and no shop price rules (decision 047): the shop price is what staff typed, or nothing.
import type { Collection } from '@/mocks/db';
import type {
  ContentPage,
  HelpArticle,
  HomeBanner,
  HomeSectionImage,
  HomeSectionKind,
  HomeSectionSource,
  LegalDocument,
  SearchIndexStatus,
} from '../types';

/** A service the listings point at: the fields the listings table joins. Prices are in dollars, as the demo kept them. */
export type MockService = {
  id: number;
  name: string;
  code: string;
  status: 'active' | 'disabled';
  basePrice: number;
  cost: number;
};

/** A listing row before the join with its service and the retail price. */
export type MockListing = {
  id: number;
  serviceId: number;
  slug: string;
  publicTitle: string;
  summary: string;
  descriptionMd: string;
  requirementsMd: string;
  etaText: string;
  seoTitle: string;
  seoDescription: string;
  brand: string;
  carrier: string;
  country: string;
  sort: number;
  isListed: boolean;
  isFeatured: boolean;
  /** When the listing first went on the site; `null` until then. */
  listedAt: string | null;
  updatedAt: string;
  /** The picture's address: an object URL in the browser, a made-up media path in tests. */
  imageUrl: string | null;
  /** Why the service can never go on the public site; `null` when it can. */
  lockedReason: string | null;
};

/** Orders from the storefront in the last 30 days, per service. */
export type MockSales = { orders: number; revenue: number };

/**
 * The search engine's state in the mock: the status the index route sends, plus when the running rebuild started (a number, so
 * the route can tell when it is over). `status` of the engine can be switched by a test.
 */
export type MockIndex = {
  status: SearchIndexStatus;
  rebuildStartedAt: number | null;
};

/** What the Search tab's mock routes keep. */
export type SearchStores = {
  index: MockIndex;
};

/**
 * The latest automatic publish that did not put a service on the shop (what the server calls `publishFailure`), kept per service while the
 * service has no shop page. The mock writes none by itself; a test or a seed may set one. The reason is one of the server's words.
 */
export type MockPublishFailure = { runId: number; reason: string; detail: string | null; at: string };

/**
 * A home section as the mock server keeps it. The services it names are joined at read time (name, type, group, whether the shop can sell
 * them), so a service deleted since drops out of the picks and a group deleted since shows as none, as on the server.
 */
export type MockSection = {
  id: number;
  title: string;
  kind: HomeSectionKind;
  source: HomeSectionSource | null;
  categoryId: number | null;
  serviceLimit: number | null;
  isActive: boolean;
  /** The stored position: 1, 2, 3 and so on. */
  sort: number;
  /** The picked service ids in staff's order. They stay when the source moves away from `manual`, as on the server. */
  serviceIds: number[];
  /** The pictures in staff's order, in the type the API sends. */
  images: HomeSectionImage[];
  createdAt: string;
  updatedAt: string;
};

/** Everything the mock server keeps for this feature. */
export type Stores = {
  listings: Collection<MockListing>;
  /** The demo's services the listings join. A listing of a service this map lacks (one made after the seed) joins a stand-in (`dto.ts`). */
  services: ReadonlyMap<number, MockService>;
  /** Storefront price by service id, in dollars. */
  retail: Map<number, number>;
  sales: ReadonlyMap<number, MockSales>;
  pages: Collection<ContentPage>;
  help: Collection<HelpArticle>;
  /** The home banners, in the type the API sends; `sort` is their stored place. */
  banners: Collection<HomeBanner>;
  /** The home sections. */
  sections: Collection<MockSection>;
  legal: Collection<LegalDocument>;
  search: SearchStores;
  /** The failed automatic publishes by service id; a service that gets a shop page has none (the shop facts read it that way). */
  failures: Map<number, MockPublishFailure>;
  /** The services whose clearance switch is on (the services mock tells it through `setClearance`): their shop price may be under the cost. */
  clearance: Set<number>;
};
