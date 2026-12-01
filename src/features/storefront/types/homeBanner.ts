// Types of the "Home banners" tab: a banner as `GET /admin/home-banners` sends it and the bodies of its endpoints. The map has no such
// route (backend addition, 2026-12-01); the shapes are the contract of the home banners feature, typed by hand.
import type { Id, IsoDateTime } from '@/lib/api';

/** One picture that slides in the middle of the shop's home page. `imageUrl` is a `/store/v1/media/<hash>.<ext>` path of the API. */
export type HomeBanner = {
  id: number;
  /** 1 to 120 characters; it is also the picture's alternative text on the shop. */
  title: string;
  /** A site path (`/services`) or an absolute https address; `null` means the picture links nowhere. */
  linkUrl: string | null;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  /** Shown on the shop when true. */
  isActive: boolean;
  /** The stored position (the list is read in this order); the screen shows the place in the list instead. */
  sort: number;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
};

/** What `POST /admin/home-banners` takes: the picture and its title, and a link when there is one. Sent as multipart text parts and one `file`. */
export type CreateHomeBannerInput = {
  file: File;
  title: string;
  linkUrl?: string;
};

/** Body of `PATCH /admin/home-banners/:id`: at least one key; an empty or null `linkUrl` removes the link. */
export type UpdateHomeBannerBody = {
  title?: string;
  linkUrl?: string | null;
  isActive?: boolean;
};

/** Body of `POST /admin/home-banners/order`: the ids of all banners, each once, in the wanted order. */
export type HomeBannerOrderBody = { ids: Id[] };

/** Answer of `POST /admin/home-banners/order`: how many banners were written. */
export type HomeBannerOrderResult = { updated: number };
