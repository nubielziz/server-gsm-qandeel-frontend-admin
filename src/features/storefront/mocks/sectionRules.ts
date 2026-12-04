// The home sections contract as the mock server plays it: the create and change rules, the limits, the order rule and the picture refusals.
// Pure: what the rules need to know (how many sections, which services and groups exist) comes in as an object, so they are tested alone.
// The picture rules are the home banners' (bannerRules.ts). The codes of the refusals are the real server's (`required`, `too_long`,
// `one_line`, `out_of_range`, `not_allowed`, `not_found`, `duplicate`, `too_many`, `wrong_kind`, `stale`, `unrecognized_keys`); the
// console shows the sentences and reads no code. Mocks fake answers only (decision 014).
import {
  MAX_HOME_SECTIONS,
  MAX_SECTION_IMAGES,
  MAX_SECTION_SERVICES,
  SECTION_LIMIT_DEFAULT,
  SECTION_TITLE_MAX,
  type HomeSectionSource,
} from '../types';
import type { Field } from './bannerRules';
import type { MockSection } from './types';

/** The kinds and sources the contract names. */
const KINDS = ['services', 'images'];
const SOURCES: readonly string[] = ['manual', 'featured', 'popular', 'newest', 'category'];

/** The words of the contract's refusals that a person acts on. */
export const SECTIONS_FULL_WORDS = `The home page holds at most ${MAX_HOME_SECTIONS} sections. Delete one first.`;
export const PICTURES_FULL_WORDS = `A section holds at most ${MAX_SECTION_IMAGES} pictures. Delete one first.`;
export const STALE_SECTIONS_WORDS = 'The sections changed meanwhile. Reload and try again.';
export const STALE_PICTURES_WORDS = 'The pictures changed meanwhile. Reload and try again.';
export const LIMIT_WORDS = 'Enter a whole number from 1 to 24.';
const CHOOSE_GROUP = 'Choose a group.';
const NO_SUCH_GROUP = 'Choose a group that exists.';
/** The refusal of a key the section's kind or source does not take. */
const NOT_ALLOWED = 'not_allowed';

/** What the rules need to know about the world around the section. */
export type SectionWorld = {
  /** How many sections exist now. */
  sectionCount: number;
  hasService: (id: number) => boolean;
  hasCategory: (id: number) => boolean;
};

/** A new section as the rules hand it over: every key the row needs, ready to store. */
export type NewSection = Pick<
  MockSection,
  'title' | 'kind' | 'source' | 'categoryId' | 'serviceLimit' | 'serviceIds'
>;

type Body = Record<string, unknown>;

/** A whole number from a body, or null (`5` and `"5"` are numbers; `5.5`, `true` and `""` are not). */
function wholeNumber(value: unknown): number | null {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isInteger(number) ? number : null;
}

/** The title of a section: 1 to 80 characters on one line once trimmed. */
export function readSectionTitle(value: unknown, errors: Field[]): string | undefined {
  const title = typeof value === 'string' ? value.trim() : '';
  if (title === '') errors.push({ field: 'title', message: 'Enter a title.', code: 'required' });
  else if (title.length > SECTION_TITLE_MAX)
    errors.push({
      field: 'title',
      message: `The title can be at most ${SECTION_TITLE_MAX} characters.`,
      code: 'too_long',
    });
  else if (/[\r\n]/.test(title))
    errors.push({ field: 'title', message: 'The title must be on one line.', code: 'one_line' });
  else return title;
  return undefined;
}

/** `serviceLimit` from a body: a whole number from 1 to 24, or an error on the field. */
function readLimit(value: unknown, errors: Field[]): number | undefined {
  const limit = wholeNumber(value);
  if (limit !== null && limit >= 1 && limit <= MAX_SECTION_SERVICES) return limit;
  errors.push({ field: 'serviceLimit', message: LIMIT_WORDS, code: 'out_of_range' });
  return undefined;
}

/** `source` from a body: one of the five, or an error on the field. */
function readSource(value: unknown, errors: Field[]): HomeSectionSource | undefined {
  if (typeof value === 'string' && SOURCES.includes(value)) return value as HomeSectionSource;
  errors.push({ field: 'source', message: 'Choose where the services come from.', code: 'invalid' });
  return undefined;
}

/**
 * `serviceIds` from a body: a list of at most 24 ids, no repeats, each an existing service. Only the first problem is told, as the
 * contract's sentences name it ("Service 31 does not exist.").
 */
export function readPicks(value: unknown, world: SectionWorld, errors: Field[]): number[] | undefined {
  const ids = Array.isArray(value) ? value.map(wholeNumber) : null;
  const fail = (message: string, code: string) => {
    errors.push({ field: 'serviceIds', message, code });
    return undefined;
  };
  if (ids === null || ids.some((id) => id === null || id < 1))
    return fail('Send a list of service ids.', 'invalid');
  const picks = ids as number[];
  if (picks.length > MAX_SECTION_SERVICES) {
    return fail(`Pick at most ${MAX_SECTION_SERVICES} services.`, 'too_many');
  }
  if (new Set(picks).size !== picks.length) return fail('Pick a service only once.', 'duplicate');
  const missing = picks.find((id) => !world.hasService(id));
  return missing === undefined ? picks : fail(`Service ${missing} does not exist.`, 'not_found');
}

/** The group of a body for a `category` source: an existing group, or an error on the field. */
function readGroup(value: unknown, world: SectionWorld, errors: Field[]): number | undefined {
  const id = wholeNumber(value);
  if (id === null || id < 1) {
    errors.push({ field: 'categoryId', message: CHOOSE_GROUP, code: 'required' });
    return undefined;
  }
  if (!world.hasCategory(id)) {
    errors.push({ field: 'categoryId', message: NO_SUCH_GROUP, code: 'not_found' });
    return undefined;
  }
  return id;
}

/** Refuses each key of the body that the section's kind does not take (a pictures section has no source, group, limit or picks). */
function refuseKeys(body: Body, keys: readonly string[], message: string, errors: Field[]): void {
  for (const key of keys) if (key in body) errors.push({ field: key, message, code: NOT_ALLOWED });
}

/**
 * The create rule. A new section is shown and goes last (the route adds both). `services`: `source` defaults to `manual` and
 * `serviceLimit` to 8; `categoryId` is needed when the source is `category` and refused otherwise; `serviceIds` only for `manual`.
 * `images`: the source, group, limit and picks are refused. With 12 sections the answer is `too_many` on `title`.
 */
export function readNewSection(
  body: Body,
  world: SectionWorld,
): { errors: Field[] } | { section: NewSection } {
  const errors: Field[] = [];
  const title = readSectionTitle(body.title, errors);
  if (world.sectionCount >= MAX_HOME_SECTIONS) {
    errors.push({ field: 'title', message: SECTIONS_FULL_WORDS, code: 'too_many' });
  }
  const kind = typeof body.kind === 'string' && KINDS.includes(body.kind) ? body.kind : undefined;
  if (kind === undefined) {
    errors.push({
      field: 'kind',
      message: 'Choose Services or Pictures.',
      code: 'kind' in body ? 'invalid' : 'required',
    });
  }
  const section: NewSection = {
    title: title ?? '',
    kind: kind === 'images' ? 'images' : 'services',
    source: null,
    categoryId: null,
    serviceLimit: null,
    serviceIds: [],
  };
  if (kind === 'images') {
    const words = 'A pictures section has only a title.';
    refuseKeys(body, ['source', 'categoryId', 'serviceLimit', 'serviceIds'], words, errors);
  } else if (kind === 'services') {
    section.source = 'source' in body ? (readSource(body.source, errors) ?? 'manual') : 'manual';
    section.serviceLimit =
      'serviceLimit' in body ? (readLimit(body.serviceLimit, errors) ?? 1) : SECTION_LIMIT_DEFAULT;
    if (section.source === 'category') {
      section.categoryId = readGroup(body.categoryId, world, errors) ?? null;
    } else {
      refuseKeys(body, ['categoryId'], 'A group is only used when the services come from one group.', errors);
    }
    if ('serviceIds' in body) {
      if (section.source === 'manual') section.serviceIds = readPicks(body.serviceIds, world, errors) ?? [];
      else refuseKeys(body, ['serviceIds'], 'Picks are only used for hand-picked services.', errors);
    }
  }
  return errors.length > 0 ? { errors } : { section };
}

/** The keys a change takes. A pictures section takes only the first and the last. */
const CHANGE_KEYS = ['title', 'source', 'categoryId', 'serviceLimit', 'serviceIds', 'isActive'];

/**
 * The change rule, for the section as it will be after the change. `kind` is refused. A pictures section takes `title` and `isActive`
 * only. Moving the source to `category` needs a `categoryId` in the same request; moving away from `category` clears the group;
 * `serviceIds` is refused unless the source after the change is `manual`, and replaces the picks; moving away from `manual` keeps the
 * stored picks. A `categoryId` of `null` is refused while the source is `category`. Answers the fields to store.
 */
export function readChange(
  row: MockSection,
  body: Body,
  world: SectionWorld,
): { errors: Field[] } | { changes: Partial<MockSection> } {
  const errors: Field[] = [];
  const changes: Partial<MockSection> = {};
  // The real server's body is strict: a `kind` key is an unrecognized key.
  if ('kind' in body) {
    errors.push({
      field: 'kind',
      message: 'The kind of a section cannot change.',
      code: 'unrecognized_keys',
    });
  }
  if (!CHANGE_KEYS.some((key) => key in body) && errors.length === 0) {
    return { errors: [{ field: 'body', message: 'Send at least one field to change.' }] };
  }
  if ('title' in body) changes.title = readSectionTitle(body.title, errors);
  if ('isActive' in body) {
    if (typeof body.isActive === 'boolean') changes.isActive = body.isActive;
    else errors.push({ field: 'isActive', message: 'Send true or false.', code: 'invalid' });
  }
  if (row.kind === 'images') {
    const words = 'A pictures section has only a title and the Shown switch.';
    refuseKeys(body, ['source', 'categoryId', 'serviceLimit', 'serviceIds'], words, errors);
    return errors.length > 0 ? { errors } : { changes };
  }
  if ('serviceLimit' in body) changes.serviceLimit = readLimit(body.serviceLimit, errors);
  const source = 'source' in body ? readSource(body.source, errors) : (row.source ?? 'manual');
  if (source !== undefined) {
    if ('source' in body) changes.source = source;
    if (source === 'category') {
      if ('categoryId' in body) changes.categoryId = readGroup(body.categoryId, world, errors);
      else if (row.source !== 'category') {
        errors.push({ field: 'categoryId', message: CHOOSE_GROUP, code: 'required' });
      }
    } else {
      // Moving away from `category` clears the stored group.
      if (row.categoryId !== null) changes.categoryId = null;
      if (body.categoryId !== undefined && body.categoryId !== null) {
        errors.push({
          field: 'categoryId',
          message: 'A group is only used when the services come from one group.',
          code: NOT_ALLOWED,
        });
      }
    }
    if ('serviceIds' in body) {
      if (source === 'manual') changes.serviceIds = readPicks(body.serviceIds, world, errors);
      else {
        errors.push({
          field: 'serviceIds',
          message: 'Picks are only used for hand-picked services.',
          code: NOT_ALLOWED,
        });
      }
    }
  }
  return errors.length > 0 ? { errors } : { changes };
}

/**
 * The order rule of both order routes: `ids` names every item (every section, or every picture of the section) once. Anything else is
 * `stale`. Answers the ids as numbers, or the refusal.
 */
export function readOrder(raw: unknown, wanted: readonly number[], words: string): number[] | Field {
  const ids = Array.isArray(raw) ? raw.map(Number) : [];
  const all = new Set(wanted);
  const ok =
    ids.length === wanted.length && new Set(ids).size === ids.length && ids.every((id) => all.has(id));
  return ok ? ids : { field: 'ids', message: words, code: 'stale' };
}

/** The picture refusals that come before the file is read: a section of another kind, or a section that holds 6 pictures. */
export function pictureRefusal(row: Pick<MockSection, 'kind' | 'images'>): Field | null {
  if (row.kind !== 'images') {
    return {
      field: 'file',
      message: 'Pictures can only be added to a pictures section.',
      code: 'wrong_kind',
    };
  }
  if (row.images.length >= MAX_SECTION_IMAGES) {
    return { field: 'file', message: PICTURES_FULL_WORDS, code: 'too_many' };
  }
  return null;
}

/** The picture refusals of the banner rules, worded as the sections' server words them: a link that is no site path or https address is `custom` there. */
export function asSectionCodes(errors: readonly Field[]): Field[] {
  return errors.map((error) => (error.code === 'invalid_link' ? { ...error, code: 'custom' } : error));
}
