// The mock's home sections: the three the backend's migration inserts (Featured services, Best sellers, New arrivals, each up to 8), a
// hand-picked one with two services (the demo's 5, on the shop, and 14, not listed, so it shows "Not on sale") and a pictures section
// with two pictures drawn like the banners.
import { Collection } from '@/mocks/db';
import type { HomeSectionImage } from '../types';
import { bannerArt } from './bannerSeed';
import type { MockSection } from './types';

const DAY = 86_400_000;

/** The two pictures of the seed pictures section: the banners' art at the banners' shape. */
function pictures(): HomeSectionImage[] {
  const picture = (
    id: number,
    title: string,
    linkUrl: string | null,
    colors: readonly [string, string],
    line: string,
  ): HomeSectionImage => ({
    id,
    title,
    linkUrl,
    imageUrl: bannerArt(colors, title, line),
    imageWidth: 1400,
    imageHeight: 832,
  });
  return [
    picture(1, 'Black discount', '/services', ['#1c1c24', '#5a5a6e'], 'Lower prices on carrier unlocks'),
    picture(
      2,
      'Spring sale',
      'https://example.com/spring',
      ['#7a2e0e', '#e0792b'],
      'Fresh offers every week',
    ),
  ];
}

/** The seed sections, in their stored order (positions 1 to 5). */
export function buildSectionStore(now: number): Collection<MockSection> {
  const row = (
    id: number,
    title: string,
    values: Pick<MockSection, 'kind' | 'source' | 'categoryId' | 'serviceLimit'> &
      Partial<Pick<MockSection, 'serviceIds' | 'images'>>,
  ): MockSection => ({
    id,
    title,
    ...values,
    isActive: true,
    sort: id,
    serviceIds: values.serviceIds ?? [],
    images: values.images ?? [],
    createdAt: new Date(now - (30 - id) * DAY).toISOString(),
    updatedAt: new Date(now - (10 - id) * DAY).toISOString(),
  });
  const automatic = (source: 'featured' | 'popular' | 'newest') => ({
    kind: 'services' as const,
    source,
    categoryId: null,
    serviceLimit: 8,
  });
  return new Collection<MockSection>([
    row(1, 'Featured services', automatic('featured')),
    row(2, 'Best sellers', automatic('popular')),
    row(3, 'New arrivals', automatic('newest')),
    row(4, 'Black discount', {
      kind: 'services',
      source: 'manual',
      categoryId: null,
      serviceLimit: 8,
      serviceIds: [5, 14],
    }),
    row(5, 'Discount pictures', {
      kind: 'images',
      source: null,
      categoryId: null,
      serviceLimit: null,
      images: pictures(),
    }),
  ]);
}
