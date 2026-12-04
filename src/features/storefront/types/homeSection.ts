// Types of the "Home sections" tab: a section as `GET /admin/home-sections` sends it, its picked services and pictures, the limits and the
// bodies of its endpoints. The map has no such route (backend addition, 2026-12-04, decision 089); the shapes are the written wire contract
// of the three repositories, typed by hand.
import type { Id, IsoDateTime } from '@/lib/api';
import type { ServiceType } from '@/lib/serviceTypes';

/** How many sections the home page holds (the server's limit). */
export const MAX_HOME_SECTIONS = 12;

/** The longest section title, on one line. */
export const SECTION_TITLE_MAX = 80;

/** The most services a hand-picked section holds. */
export const MAX_SECTION_SERVICES = 24;

/** The most pictures a pictures section holds. */
export const MAX_SECTION_IMAGES = 6;

/** How many services the shop shows at most when staff do not say (a services section's `serviceLimit` runs from 1 to `MAX_SECTION_SERVICES`). */
export const SECTION_LIMIT_DEFAULT = 8;

/** `services` is a row of service cards, `images` a row of promotion pictures. It is fixed when the section is created. */
export type HomeSectionKind = 'services' | 'images';

/** Where the services of a `services` section come from: staff's picks, the featured, best-selling or newest services, or one group. */
export type HomeSectionSource = 'manual' | 'featured' | 'popular' | 'newest' | 'category';

/** One service picked on a hand-picked section. `onSale` is true when the shop can sell it now; the shop leaves the others out. */
export type HomeSectionService = {
  id: Id;
  name: string;
  type: ServiceType;
  /** The service's group. */
  categoryName: string;
  onSale: boolean;
};

/** One picture of a pictures section, as a home banner's picture: `imageUrl` is a `/store/v1/media/<hash>.<ext>` path of the API. */
export type HomeSectionImage = {
  id: Id;
  /** 1 to 120 characters; it is also the picture's alternative text on the shop. */
  title: string;
  /** A site path or an absolute https address; `null` means the picture links nowhere. */
  linkUrl: string | null;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
};

/** One section of the shop's home page. The list is read in staff's order (`sort`, then `id`). */
export type HomeSection = {
  id: Id;
  /** 1 to 80 characters on one line. */
  title: string;
  kind: HomeSectionKind;
  /** `null` when the kind is `images`. */
  source: HomeSectionSource | null;
  /** Set only when the source is `category`; `null` when that group was deleted. */
  categoryId: Id | null;
  /** The name of that group; `null` when there is none. */
  categoryName: string | null;
  /** How many services the shop shows at most; `null` when the kind is `images`. */
  serviceLimit: number | null;
  /** Shown on the shop when true. */
  isActive: boolean;
  /** The stored position; the screen shows the place in the list instead. */
  sort: number;
  /** The picked services in staff's order; empty unless the source is `manual`. */
  services: HomeSectionService[];
  /** The pictures in staff's order; empty when the kind is `services`. */
  images: HomeSectionImage[];
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
};

/**
 * Body of `POST /admin/home-sections`. A `services` section: `source` defaults to `manual` and `serviceLimit` to 8, `categoryId` is
 * needed when the source is `category` (and refused otherwise) and `serviceIds` is allowed only for `manual`. An `images` section sends
 * only the title and the kind.
 */
export type CreateHomeSectionBody = {
  title: string;
  kind: HomeSectionKind;
  source?: HomeSectionSource;
  categoryId?: Id;
  serviceLimit?: number;
  serviceIds?: Id[];
};

/**
 * Body of `PATCH /admin/home-sections/:id`: at least one key, never `kind`. A pictures section takes only `title` and `isActive`.
 * `serviceIds` replaces the whole list of picks, in the order sent.
 */
export type UpdateHomeSectionBody = {
  title?: string;
  source?: HomeSectionSource;
  categoryId?: Id;
  serviceLimit?: number;
  serviceIds?: Id[];
  isActive?: boolean;
};

/** Body of `POST /admin/home-sections/order` and of `POST /admin/home-sections/:id/images/order`: every item once, in the wanted order. */
export type HomeSectionOrderBody = { ids: Id[] };

/** Answer of both order routes: how many rows moved. */
export type HomeSectionOrderResult = { updated: number };

/** What `POST /admin/home-sections/:id/images` takes: the picture and its title, and a link when there is one. Sent as multipart. */
export type AddHomeSectionImageInput = {
  file: File;
  title: string;
  linkUrl?: string;
};

/** Body of `PATCH /admin/home-sections/:id/images/:imageId`: at least one key; an empty or null `linkUrl` removes the link. */
export type UpdateHomeSectionImageBody = {
  title?: string;
  linkUrl?: string | null;
};

/**
 * A service found by the picker's search: the few fields of a row of `GET /admin/services` the picker shows. `category` is the service's
 * group, `null` when the row has none.
 */
export type SectionServiceHit = {
  id: Id;
  name: string;
  type: ServiceType;
  category: { id: Id; name: string } | null;
};

/** A group found by the group field's search: the few fields of a row of `GET /admin/service-categories` the field shows. */
export type SectionGroup = {
  id: Id;
  name: string;
  type: ServiceType;
};
