// The mock's home banners: five rows, so the tab has something to show, hide, move and delete. The pictures are drawn as SVG data
// addresses (the console loads `data:` addresses as they are), so they display in mock mode without a server. One is square and one is
// hidden, to show the "Will be cropped" note and the Hidden state. The real server sends `/store/v1/media/<hash>.<ext>` paths.
import { Collection } from '@/mocks/db';
import type { HomeBanner } from '../types';

const DAY = 86_400_000;

/** A gradient with a headline and a line under it, as a `data:image/svg+xml` address. `size` is the picture's width and height. */
export function bannerArt(
  [from, to]: readonly [string, string],
  headline: string,
  line: string,
  [width, height]: readonly [number, number] = [1400, 832],
): string {
  // `y` is a share of the height; `size` is the font size in pixels.
  const text = (y: number, size: number, weight: number, opacity: number, words: string) =>
    `<text x="${width * 0.08}" y="${height * y}" font-family="Arial,Helvetica,sans-serif" font-size="${size}" font-weight="${weight}" fill="#fff" fill-opacity="${opacity}">${words}</text>`;
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>`,
    `<rect width="${width}" height="${height}" fill="url(#g)"/>`,
    `<circle cx="${width * 0.82}" cy="${height * 0.28}" r="${height * 0.42}" fill="#fff" fill-opacity=".1"/>`,
    `<circle cx="${width * 0.68}" cy="${height * 0.96}" r="${height * 0.5}" fill="#fff" fill-opacity=".08"/>`,
    text(0.5, width * 0.06, 700, 1, headline),
    text(0.62, width * 0.027, 400, 0.85, line),
    '</svg>',
  ].join('');
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** The seed banners, in their stored order. */
export function buildBannerStore(now: number): Collection<HomeBanner> {
  const row = (
    id: number,
    title: string,
    linkUrl: string | null,
    isActive: boolean,
    colors: readonly [string, string],
    line: string,
    size: readonly [number, number] = [1400, 832],
  ): HomeBanner => ({
    id,
    title,
    linkUrl,
    imageUrl: bannerArt(colors, title, line, size),
    imageWidth: size[0],
    imageHeight: size[1],
    isActive,
    sort: id - 1,
    createdAt: new Date(now - (30 - id) * DAY).toISOString(),
    updatedAt: new Date(now - (10 - id) * DAY).toISOString(),
  });
  return new Collection<HomeBanner>([
    row(
      1,
      'Unlock any iPhone',
      '/services',
      true,
      ['#0f3d6e', '#1e7bd8'],
      'Any carrier, any country, done for you',
    ),
    row(2, 'Pay with crypto', '/help', true, ['#3b1f6e', '#8a4fd8'], 'Fast confirmation, no card needed'),
    row(
      3,
      'Spring sale',
      'https://example.com/spring',
      false,
      ['#7a2e0e', '#e0792b'],
      'Lower prices on carrier unlocks',
    ),
    row(4, 'Check any IMEI', null, true, ['#0d5a4a', '#20b08a'], 'Know the status before you buy'),
    row(
      5,
      'Samsung FRP removal',
      '/services',
      true,
      ['#4a1530', '#d1456f'],
      'Back into the phone, fast',
      [1000, 1000],
    ),
  ]);
}
