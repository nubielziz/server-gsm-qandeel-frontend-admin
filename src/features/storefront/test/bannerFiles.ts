// Helpers for the Home banners tests: picture files with a PNG header, the tab opened at its address, and the cards of the banner list by the title they carry. The
// test environment hands the mock an empty file body, so a test that needs a size the server would refuse or flag answers it itself.
// Import them from tests only.
import { screen, within } from '@testing-library/react';
import { openStorefront } from './storefrontPage';

/**
 * A PNG-looking file of `width` x `height` pixels: only the signature and the header chunk are real. `extra` pads the file with that
 * many bytes, to make one over 2 MiB.
 */
export function pngFile(
  name = 'banner.png',
  width = 1400,
  height = 832,
  extra = 0,
  type = 'image/png',
): File {
  const bytes = new Uint8Array(33 + extra);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return new File([bytes], name, { type });
}

/** The titles of the five banners the mock starts with, in order. */
export const SEED_TITLES = [
  'Unlock any iPhone',
  'Pay with crypto',
  'Spring sale',
  'Check any IMEI',
  'Samsung FRP removal',
];

/** The address of the tab. */
export const BANNERS_ROUTE = '/storefront?tab=banners';

/** Opens the tab at its address (as the Owner, or with these permissions) and waits for the cards. */
export async function openBanners(permissions?: string[]) {
  const app = await openStorefront(BANNERS_ROUTE, { permissions });
  await bannerList();
  return app;
}

/** The list of banners once it has loaded. */
export async function bannerList() {
  return within(await screen.findByRole('list', { name: 'Home banners' }, { timeout: 10_000 }));
}

/** The titles on screen, in order. */
export async function bannerTitles() {
  const list = await bannerList();
  return list.getAllByRole('listitem').map((item) => item.getAttribute('aria-label'));
}

/** The place a card says it has, such as "Position 2". */
export async function placeOf(title: string) {
  return (await cardOf(title)).getByText('Position').parentElement?.textContent;
}

/** One card by its title. */
export async function cardOf(title: string) {
  return within((await bannerList()).getByRole('listitem', { name: title }));
}
