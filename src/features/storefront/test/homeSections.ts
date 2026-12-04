// Helpers for the Home sections tests: the tab opened at its address, the cards of the section list by the title they carry, the titles the
// mock starts with, a section row for the tests that stand in for the server, and the list answer such a test serves. Import them from tests only.
import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { HomeSection } from '../types';
import { dialogOf, openStorefront } from './storefrontPage';

/** The address of the tab. */
export const SECTIONS_ROUTE = '/storefront?tab=sections';

/** The titles of the five sections the mock starts with, in order (ids 1 to 5). */
export const SEED_TITLES = [
  'Featured services',
  'Best sellers',
  'New arrivals',
  'Black discount',
  'Discount pictures',
];

/** The ids of the seed, in the same order: three automatic rows, the hand-picked "Black discount" and the pictures section. */
export const [FEATURED, BEST, NEWEST, BLACK, PICTURES] = [1, 2, 3, 4, 5];

/** Opens the tab at its address (as the Owner, or with these permissions) and waits for the cards. */
export async function openSections(permissions?: string[]) {
  const app = await openStorefront(SECTIONS_ROUTE, { permissions });
  await sectionList();
  return app;
}

/** The list of sections once it has loaded. */
export async function sectionList() {
  return within(await screen.findByRole('list', { name: 'Home sections' }, { timeout: 10_000 }));
}

/** The titles on screen, in order. */
export async function sectionTitles() {
  const list = await sectionList();
  return list.getAllByRole('listitem').map((item) => item.getAttribute('aria-label'));
}

/** The place a card says it has, such as "Position 2". */
export async function placeOf(title: string) {
  return (await cardOf(title)).getByText('Position').parentElement?.textContent;
}

/** One card by its title; it waits a moment for a section that was just added to show in the list. */
export async function cardOf(title: string) {
  return within(await (await sectionList()).findByRole('listitem', { name: title }, { timeout: 5000 }));
}

/** Opens the edit dialog of one section. */
export async function openEdit(user: UserEvent, title: string) {
  await user.click((await cardOf(title)).getByRole('button', { name: `Edit ${title}` }));
  return dialogOf('Edit section');
}

/** A section row as the server sends it, for a test that stands in for the list route. A services section by default. */
export function sectionRow(id: number, overrides: Partial<HomeSection> = {}): HomeSection {
  return {
    id,
    title: `Section ${id}`,
    kind: 'services',
    source: 'featured',
    categoryId: null,
    categoryName: null,
    serviceLimit: 8,
    isActive: true,
    sort: id,
    services: [],
    images: [],
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
    ...overrides,
  };
}

/** A handler that answers the list route with these rows (and their count), as the real list does. */
export function listOf(rows: readonly HomeSection[]) {
  return http.get('*/admin/home-sections', () =>
    HttpResponse.json(rows, {
      headers: { 'x-total-count': String(rows.length), 'access-control-expose-headers': 'x-total-count' },
    }),
  );
}
