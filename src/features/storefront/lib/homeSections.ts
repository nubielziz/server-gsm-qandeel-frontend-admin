// Pure rules of the Home sections tab: the words of a section card, the hints of the dialog (title, limit, search text), how a hand-picked
// list grows and shrinks, and the request bodies the dialog builds. The server decides every refusal; of these checks only the empty title
// stops a request. The order of a drag and the server's words of a refusal come from `lib/homeBanners.ts`.
import type { Id } from '@/lib/api';
import {
  MAX_HOME_SECTIONS,
  MAX_SECTION_IMAGES,
  MAX_SECTION_SERVICES,
  SECTION_LIMIT_DEFAULT,
  SECTION_TITLE_MAX,
  type CreateHomeSectionBody,
  type HomeSection,
  type HomeSectionKind,
  type HomeSectionService,
  type HomeSectionSource,
  type SectionServiceHit,
  type UpdateHomeSectionBody,
} from '../types';
import type { UploadWords } from './homeBanners';

/** The fewest and the most services a section shows (`serviceLimit`). */
export const SECTION_LIMIT_MIN = 1;
export const SECTION_LIMIT_MAX = 24;

/** How many letters the service search needs before it asks the server. */
export const MIN_SEARCH_LETTERS = 2;

/** The sentence at the top of the tab. */
export const SECTIONS_INTRO = `These sections make up the shop's home page below the hero and the brand tiles, in this order. A section is a row of services or a row of pictures, such as discounts. At most ${MAX_HOME_SECTIONS}.`;

/** What the server says when the home page is full (also the reason the Add section button gives when it is). */
export const SECTIONS_FULL_WORDS = `The home page holds at most ${MAX_HOME_SECTIONS} sections. Delete one first.`;

/** The hint on a card the shop will not show. */
export const LEFT_OUT_WORDS = 'The shop leaves this section out until it has something to show.';

/** What a pictures section says in the create dialog, where its pictures cannot be added yet. */
export const SAVE_FIRST_WORDS = 'Save the section, then add its pictures.';

/** What the server says when a section holds its 6 pictures (also the reason the upload zone gives when it is off). */
export const PICTURES_FULL_WORDS = `A section holds at most ${MAX_SECTION_IMAGES} pictures. Delete one first.`;

/** What the pictures' panel says under its counter: nothing there waits for the dialog's Save button. */
export const PICTURES_SAVED_WORDS = 'Pictures are saved as soon as you add, change, move or delete them.';

/** The words of the upload zone of a pictures section: the banners' zone with its own names. */
export const PICTURE_UPLOAD_WORDS: UploadWords = {
  zone: 'Upload pictures',
  files: 'Picture files',
  button: 'Upload pictures…',
  emptyTitle: 'No pictures yet',
  empty: 'Drop pictures here, or choose them. Each file becomes one picture of the row.',
  drop: 'Drop pictures here to add them',
  hint: 'Each file becomes one picture, titled from its file name. You can change the title and add a link afterwards.',
  full: PICTURES_FULL_WORDS,
};

/** "2 of 6 pictures". */
export function picturesCounterWords(count: number): string {
  return `${count} of ${MAX_SECTION_IMAGES} pictures`;
}

/** The toast's title after a run of uploads: "Picture added" or "3 pictures added". */
export function picturesAddedWords(added: number): string {
  return added === 1 ? 'Picture added' : `${added} pictures added`;
}

/** "3 of 12 sections". */
export function sectionCounterWords(count: number): string {
  return `${count} of ${MAX_HOME_SECTIONS} sections`;
}

/** The badge word of a kind. */
export function kindLabel(kind: HomeSectionKind): string {
  return kind === 'images' ? 'Pictures' : 'Services';
}

/** The choices of "Where the services come from", in the order the dialog offers them. */
export const SOURCE_CHOICES: readonly { value: HomeSectionSource; label: string }[] = [
  { value: 'manual', label: 'Hand-picked' },
  { value: 'featured', label: 'Featured services' },
  { value: 'popular', label: 'Best sellers' },
  { value: 'newest', label: 'New arrivals' },
  { value: 'category', label: 'One group' },
];

/** "4 pictures", "1 picture" or "No pictures". */
export function picturesWords(count: number): string {
  if (count === 0) return 'No pictures';
  return count === 1 ? '1 picture' : `${count} pictures`;
}

/** The services of a hand-picked section in words: "6 services, 1 not on sale", "1 service" or "no services". */
function pickedWords(services: readonly HomeSectionService[]): string {
  if (services.length === 0) return 'no services';
  const count = services.length === 1 ? '1 service' : `${services.length} services`;
  const off = services.filter((service) => !service.onSale).length;
  return off > 0 ? `${count}, ${off} not on sale` : count;
}

/** The one line of a card that says where the services come from, or how many pictures there are. */
export function sourceLine(section: HomeSection): string {
  if (section.kind === 'images') return picturesWords(section.images.length);
  switch (section.source) {
    case 'manual':
      return `Hand-picked: ${pickedWords(section.services)}`;
    case 'featured':
      return 'Automatic: featured services';
    case 'popular':
      return 'Automatic: best sellers';
    case 'newest':
      return 'Automatic: new arrivals';
    case 'category':
      return section.categoryName === null
        ? 'Group: none (the group was deleted)'
        : `Group: ${section.categoryName}`;
    default:
      return 'No source chosen';
  }
}

/** "Shows up to 8" for a services section; `null` for a pictures section. */
export function limitLine(section: HomeSection): string | null {
  return section.kind === 'images' ? null : `Shows up to ${section.serviceLimit ?? SECTION_LIMIT_DEFAULT}`;
}

/**
 * Whether the shop will leave the section out for what the row says: a hand-picked section with no service on sale, a group section
 * whose group is gone, a pictures section with no picture. An automatic source or a group with services can still turn up empty in the
 * shop, which only the server knows.
 */
export function shopLeavesOut(section: HomeSection): boolean {
  if (section.kind === 'images') return section.images.length === 0;
  if (section.source === 'manual') return !section.services.some((service) => service.onSale);
  if (section.source === 'category') return section.categoryName === null;
  return false;
}

/** The text of the confirm step of Delete. */
export function deleteWords(title: string): string {
  return `Delete the section ${title}? Its pictures leave the home page. The services are not changed.`;
}

/** A hint about the title, or `null` when it looks right. The server decides: 1 to 80 characters on one line. */
export function titleProblem(text: string): string | null {
  const title = text.trim();
  if (title === '') return 'Enter a title.';
  if (title.length > SECTION_TITLE_MAX) return `The title can be at most ${SECTION_TITLE_MAX} characters.`;
  if (/[\r\n]/.test(title)) return 'The title must be on one line.';
  return null;
}

/** The words of a limit that is not a whole number from 1 to 24. */
export const LIMIT_WORDS = `Enter a whole number from ${SECTION_LIMIT_MIN} to ${SECTION_LIMIT_MAX}.`;

/** The limit a text holds: a whole number from 1 to 24, or `null`. */
export function limitOf(text: string): number | null {
  const value = text.trim();
  if (!/^\d+$/.test(value)) return null;
  const limit = Number(value);
  return limit >= SECTION_LIMIT_MIN && limit <= SECTION_LIMIT_MAX ? limit : null;
}

/** A hint about the limit box, or `null` when it looks right. */
export function limitProblem(text: string): string | null {
  return limitOf(text) === null ? LIMIT_WORDS : null;
}

/** The text to ask the server for, or `null` while fewer than 2 letters are typed (nothing is asked then). */
export function searchText(text: string): string | null {
  const typed = text.trim();
  return typed.length >= MIN_SEARCH_LETTERS ? typed : null;
}

/**
 * A service of a hand-picked list. `onSale` is only known for a service already saved on the section (the section row says it); a
 * service found by the search has `null`, and no mark is drawn for it.
 */
export type PickedService = {
  id: Id;
  name: string;
  type: HomeSectionService['type'];
  categoryName: string;
  onSale: boolean | null;
};

/** A saved pick as the list holds it. */
export function pickedOf(service: HomeSectionService): PickedService {
  return { ...service };
}

/** A search result as the list holds it: its group's name, or none, and nothing known about the sale. */
export function pickedFromHit(hit: SectionServiceHit): PickedService {
  return { id: hit.id, name: hit.name, type: hit.type, categoryName: hit.category?.name ?? '', onSale: null };
}

/** Whether the list holds the service. */
export function isPicked(list: readonly { id: Id }[], id: Id): boolean {
  return list.some((pick) => pick.id === id);
}

/** Whether the list is at the most a section holds. */
export function pickListFull(list: readonly unknown[]): boolean {
  return list.length >= MAX_SECTION_SERVICES;
}

/** The list with the service added last; the same list when it is already there or the list is full. */
export function addPick(list: readonly PickedService[], pick: PickedService): PickedService[] {
  return isPicked(list, pick.id) || pickListFull(list) ? [...list] : [...list, pick];
}

/** The list without the service. */
export function removePick(list: readonly PickedService[], id: Id): PickedService[] {
  return list.filter((pick) => pick.id !== id);
}

/** "6 of 24". */
export function pickCounterWords(count: number): string {
  return `${count} of ${MAX_SECTION_SERVICES}`;
}

/** Whether two lists of ids are the same, in the same order. */
export function sameIds(a: readonly Id[], b: readonly Id[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

/** What the section dialog holds in its fields. The picked services are kept apart, as a list. */
export type SectionFormValues = {
  title: string;
  kind: HomeSectionKind;
  source: HomeSectionSource;
  /** The text of the limit box. */
  serviceLimit: string;
  categoryId: Id | null;
  /** Never filled: the picks live in a list of their own. The key gives the server's refusal of the picks a place in the form's errors. */
  serviceIds?: Id[];
};

/** The dialog's starting values: a new services section that is hand-picked and shows 8, or the section as it is. */
export function defaultValues(section: HomeSection | null): SectionFormValues {
  if (section === null) {
    return {
      title: '',
      kind: 'services',
      source: 'manual',
      serviceLimit: String(SECTION_LIMIT_DEFAULT),
      categoryId: null,
    };
  }
  return {
    title: section.title,
    kind: section.kind,
    source: section.source ?? 'manual',
    serviceLimit: String(section.serviceLimit ?? SECTION_LIMIT_DEFAULT),
    categoryId: section.categoryId,
  };
}

/**
 * The body of `POST /admin/home-sections`. A pictures section sends the title and the kind only. A services section sends its source and
 * limit, the group for the source `category` and the picks for `manual`; the server refuses what does not fit.
 */
export function createBodyOf(values: SectionFormValues, picks: readonly Id[]): CreateHomeSectionBody {
  const title = values.title.trim();
  if (values.kind === 'images') return { title, kind: 'images' };
  const body: CreateHomeSectionBody = {
    title,
    kind: 'services',
    source: values.source,
    serviceLimit: Number(values.serviceLimit),
  };
  if (values.source === 'category' && values.categoryId !== null) body.categoryId = values.categoryId;
  if (values.source === 'manual') body.serviceIds = [...picks];
  return body;
}

/**
 * The body of `PATCH /admin/home-sections/:id`: only what changed. A pictures section can change its title only here. For a services
 * section, the picks go when the source is `manual` and they changed. The row shows no picks for another source, but the server keeps the
 * stored ones and gives them back when the source returns to `manual`: so when the source just moved to `manual` the picks go only if the
 * list holds some (staff picked afresh, which replaces the stored ones); an empty list sends no `serviceIds`, so the stored picks come back.
 * The group goes when the source is `category` and it is new. An empty object means nothing changed.
 */
export function updateBodyOf(
  section: HomeSection,
  values: SectionFormValues,
  picks: readonly Id[],
): UpdateHomeSectionBody {
  const body: UpdateHomeSectionBody = {};
  const title = values.title.trim();
  if (title !== section.title) body.title = title;
  if (section.kind === 'images') return body;
  const moved = values.source !== section.source;
  if (moved) body.source = values.source;
  const limit = Number(values.serviceLimit);
  if (limit !== section.serviceLimit) body.serviceLimit = limit;
  if (
    values.source === 'category' &&
    values.categoryId !== null &&
    (moved || values.categoryId !== section.categoryId)
  ) {
    body.categoryId = values.categoryId;
  }
  if (values.source === 'manual') {
    // The row holds no picks while the source is another one, so a move to `manual` with nothing picked sends none: the server gives the
    // stored picks back. A move to `manual` with picks replaces the stored ones.
    const shown = section.source === 'manual' ? section.services.map((service) => service.id) : [];
    if (!sameIds(picks, shown)) body.serviceIds = [...picks];
  }
  return body;
}
