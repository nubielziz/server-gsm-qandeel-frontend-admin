// Tests for the mock's home section rules: the create rule, the change rule, the order rule and the picture refusals. They are the
// contract's rules written down, so the API tests and the page tests can lean on them.
import { describe, expect, it } from 'vitest';
import {
  asSectionCodes,
  pictureRefusal,
  readChange,
  readNewSection,
  readOrder,
  readPicks,
  readSectionTitle,
  SECTIONS_FULL_WORDS,
  STALE_SECTIONS_WORDS,
  type SectionWorld,
} from './sectionRules';
import type { Field } from './bannerRules';
import type { MockSection } from './types';

/** Services 1 to 30 and groups 1 to 3 exist; there are 5 sections. */
const world = (overrides: Partial<SectionWorld> = {}): SectionWorld => ({
  sectionCount: 5,
  hasService: (id) => id >= 1 && id <= 30,
  hasCategory: (id) => id >= 1 && id <= 3,
  ...overrides,
});

const section = (overrides: Partial<MockSection> = {}): MockSection => ({
  id: 1,
  title: 'Black discount',
  kind: 'services',
  source: 'manual',
  categoryId: null,
  serviceLimit: 8,
  isActive: true,
  sort: 1,
  serviceIds: [4, 5],
  images: [],
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  ...overrides,
});

const errorsOf = (answer: { errors: Field[] } | object): Field[] => ('errors' in answer ? answer.errors : []);
const fieldsOf = (answer: { errors: Field[] } | object) => errorsOf(answer).map((error) => error.field);

describe('readSectionTitle', () => {
  it('trims a title of 1 to 80 characters', () => {
    const errors: Field[] = [];
    expect(readSectionTitle('  Black discount ', errors)).toBe('Black discount');
    expect(readSectionTitle('x'.repeat(80), errors)).toHaveLength(80);
    expect(errors).toEqual([]);
  });

  it('refuses an empty title, one over 80 characters and one on two lines', () => {
    const errors: Field[] = [];
    expect(readSectionTitle('   ', errors)).toBeUndefined();
    expect(readSectionTitle('x'.repeat(81), errors)).toBeUndefined();
    expect(readSectionTitle('one\ntwo', errors)).toBeUndefined();
    expect(errors.map((error) => error.message)).toEqual([
      'Enter a title.',
      'The title can be at most 80 characters.',
      'The title must be on one line.',
    ]);
  });
});

describe('readPicks', () => {
  it('takes up to 24 existing services, each once, in the order sent', () => {
    const errors: Field[] = [];
    expect(readPicks([3, 1, 2], world(), errors)).toEqual([3, 1, 2]);
    expect(readPicks([], world(), errors)).toEqual([]);
    expect(
      readPicks(
        Array.from({ length: 24 }, (_, index) => index + 1),
        world(),
        errors,
      ),
    ).toHaveLength(24);
    expect(errors).toEqual([]);
  });

  it('tells the first problem: a list that is too long, a repeat, or the first service that does not exist', () => {
    const say = (value: unknown) => {
      const errors: Field[] = [];
      expect(readPicks(value, world(), errors)).toBeUndefined();
      return errors.map((error) => `${error.field}: ${error.message}`);
    };
    expect(say(Array.from({ length: 25 }, (_, index) => index + 1))).toEqual([
      'serviceIds: Pick at most 24 services.',
    ]);
    expect(say([1, 2, 1])).toEqual(['serviceIds: Pick a service only once.']);
    expect(say([2, 31, 40])).toEqual(['serviceIds: Service 31 does not exist.']);
    expect(say('1,2')).toEqual(['serviceIds: Send a list of service ids.']);
    expect(say([1, 'x'])).toEqual(['serviceIds: Send a list of service ids.']);
  });
});

describe('readNewSection', () => {
  it('makes a hand-picked section that shows 8 when only the title and the kind are sent', () => {
    expect(readNewSection({ title: ' Deals ', kind: 'services' }, world())).toEqual({
      section: {
        title: 'Deals',
        kind: 'services',
        source: 'manual',
        categoryId: null,
        serviceLimit: 8,
        serviceIds: [],
      },
    });
  });

  it('takes the source, the limit, the group of a group section and the picks of a hand-picked one', () => {
    expect(
      readNewSection(
        { title: 'Apple', kind: 'services', source: 'category', categoryId: 2, serviceLimit: 12 },
        world(),
      ),
    ).toMatchObject({ section: { source: 'category', categoryId: 2, serviceLimit: 12, serviceIds: [] } });
    expect(
      readNewSection({ title: 'Picks', kind: 'services', source: 'manual', serviceIds: [7, 3] }, world()),
    ).toMatchObject({ section: { source: 'manual', serviceIds: [7, 3] } });
    expect(readNewSection({ title: 'Best', kind: 'services', source: 'popular' }, world())).toMatchObject({
      section: { source: 'popular', categoryId: null, serviceIds: [] },
    });
  });

  it('refuses a missing or unknown kind, a bad source and a limit outside 1 to 24, each on its field', () => {
    expect(fieldsOf(readNewSection({ title: 'x' }, world()))).toEqual(['kind']);
    expect(fieldsOf(readNewSection({ title: 'x', kind: 'banner' }, world()))).toEqual(['kind']);
    expect(fieldsOf(readNewSection({ title: 'x', kind: 'services', source: 'random' }, world()))).toEqual([
      'source',
    ]);
    for (const limit of [0, 25, 2.5, 'many']) {
      expect(
        fieldsOf(readNewSection({ title: 'x', kind: 'services', serviceLimit: limit }, world())),
      ).toEqual(['serviceLimit']);
    }
    expect(readNewSection({ title: 'x', kind: 'services', serviceLimit: 24 }, world())).toHaveProperty(
      'section',
    );
  });

  it('needs a group that exists for the source category, and refuses a group for any other source', () => {
    const answer = (body: object) => readNewSection({ title: 'x', kind: 'services', ...body }, world());
    expect(errorsOf(answer({ source: 'category' }))).toEqual([
      { field: 'categoryId', message: 'Choose a group.', code: 'required' },
    ]);
    expect(errorsOf(answer({ source: 'category', categoryId: 9 }))).toEqual([
      { field: 'categoryId', message: 'Choose a group that exists.', code: 'not_found' },
    ]);
    expect(fieldsOf(answer({ source: 'featured', categoryId: 1 }))).toEqual(['categoryId']);
    expect(fieldsOf(answer({ categoryId: 1 }))).toEqual(['categoryId']);
  });

  it('allows picks only for the source manual, and checks them', () => {
    const answer = (body: object) => readNewSection({ title: 'x', kind: 'services', ...body }, world());
    expect(fieldsOf(answer({ source: 'newest', serviceIds: [1] }))).toEqual(['serviceIds']);
    expect(errorsOf(answer({ serviceIds: [1, 1] }))[0].message).toBe('Pick a service only once.');
    expect(errorsOf(answer({ serviceIds: [1, 99] }))[0].message).toBe('Service 99 does not exist.');
  });

  it('makes a pictures section from the title alone and refuses the keys of a services section', () => {
    expect(readNewSection({ title: 'Pictures', kind: 'images' }, world())).toEqual({
      section: {
        title: 'Pictures',
        kind: 'images',
        source: null,
        categoryId: null,
        serviceLimit: null,
        serviceIds: [],
      },
    });
    const body = {
      title: 'Pictures',
      kind: 'images',
      source: 'manual',
      categoryId: 1,
      serviceLimit: 8,
      serviceIds: [1],
    };
    expect(fieldsOf(readNewSection(body, world()))).toEqual([
      'source',
      'categoryId',
      'serviceLimit',
      'serviceIds',
    ]);
  });

  it('refuses a thirteenth section on the title with the code too_many', () => {
    expect(
      errorsOf(readNewSection({ title: 'One more', kind: 'services' }, world({ sectionCount: 12 }))),
    ).toEqual([{ field: 'title', message: SECTIONS_FULL_WORDS, code: 'too_many' }]);
    expect(
      readNewSection({ title: 'The twelfth', kind: 'services' }, world({ sectionCount: 11 })),
    ).toHaveProperty('section');
  });
});

describe('readChange', () => {
  const change = (row: MockSection, body: Record<string, unknown>) => readChange(row, body, world());

  it('takes the title and the Shown switch, and refuses an empty body and the kind', () => {
    expect(change(section(), { title: ' New ', isActive: false })).toEqual({
      changes: { title: 'New', isActive: false },
    });
    expect(errorsOf(change(section(), {}))).toEqual([
      { field: 'body', message: 'Send at least one field to change.' },
    ]);
    expect(fieldsOf(change(section(), { kind: 'images' }))).toEqual(['kind']);
    expect(fieldsOf(change(section(), { isActive: 'yes' }))).toEqual(['isActive']);
  });

  it('gives a pictures section its title and switch only', () => {
    const pictures = section({ kind: 'images', source: null, serviceLimit: null, serviceIds: [] });
    expect(change(pictures, { title: 'Discounts', isActive: true })).toEqual({
      changes: { title: 'Discounts', isActive: true },
    });
    expect(fieldsOf(change(pictures, { source: 'featured', serviceLimit: 4 }))).toEqual([
      'source',
      'serviceLimit',
    ]);
  });

  it('moving the source to category needs a group in the same request, and moving away clears the group', () => {
    expect(errorsOf(change(section(), { source: 'category' }))).toEqual([
      { field: 'categoryId', message: 'Choose a group.', code: 'required' },
    ]);
    expect(change(section(), { source: 'category', categoryId: 3 })).toEqual({
      changes: { source: 'category', categoryId: 3 },
    });
    const grouped = section({ source: 'category', categoryId: 2, serviceIds: [] });
    expect(change(grouped, { source: 'featured' })).toEqual({
      changes: { source: 'featured', categoryId: null },
    });
    expect(change(grouped, { categoryId: 1 })).toEqual({ changes: { categoryId: 1 } });
    expect(fieldsOf(change(grouped, { categoryId: null }))).toEqual(['categoryId']);
    expect(errorsOf(change(grouped, { categoryId: 9 }))[0].message).toBe('Choose a group that exists.');
    expect(fieldsOf(change(section(), { source: 'popular', categoryId: 1 }))).toEqual(['categoryId']);
  });

  it('replaces the picks only while the source after the change is manual, and keeps them when the source moves away', () => {
    expect(change(section(), { serviceIds: [9, 8] })).toEqual({ changes: { serviceIds: [9, 8] } });
    expect(change(section(), { source: 'newest' })).toEqual({ changes: { source: 'newest' } });
    expect(fieldsOf(change(section(), { source: 'newest', serviceIds: [1] }))).toEqual(['serviceIds']);
    const automatic = section({ source: 'featured', serviceIds: [4, 5] });
    expect(fieldsOf(change(automatic, { serviceIds: [1] }))).toEqual(['serviceIds']);
    expect(change(automatic, { source: 'manual', serviceIds: [1] })).toEqual({
      changes: { source: 'manual', serviceIds: [1] },
    });
  });

  it('checks the limit', () => {
    expect(change(section(), { serviceLimit: 24 })).toEqual({ changes: { serviceLimit: 24 } });
    expect(fieldsOf(change(section(), { serviceLimit: 0 }))).toEqual(['serviceLimit']);
  });
});

describe('readOrder', () => {
  it('takes the ids of every item once, in the order sent', () => {
    expect(readOrder([3, 1, 2], [1, 2, 3], STALE_SECTIONS_WORDS)).toEqual([3, 1, 2]);
  });

  it('answers stale for a short, long or repeated list and an unknown id', () => {
    for (const ids of [[1, 2], [1, 2, 3, 4], [1, 1, 2], [1, 2, 9], 'all', undefined]) {
      expect(readOrder(ids, [1, 2, 3], STALE_SECTIONS_WORDS), String(ids)).toEqual({
        field: 'ids',
        message: 'The sections changed meanwhile. Reload and try again.',
        code: 'stale',
      });
    }
  });
});

describe('pictureRefusal', () => {
  it('refuses a services section on the file with the code wrong_kind, and a pictures section that holds 6 pictures with the code too_many', () => {
    expect(pictureRefusal({ kind: 'services', images: [] })).toEqual({
      field: 'file',
      message: 'Pictures can only be added to a pictures section.',
      code: 'wrong_kind',
    });
    const image = { id: 1, title: 'x', linkUrl: null, imageUrl: 'x', imageWidth: 1400, imageHeight: 832 };
    expect(pictureRefusal({ kind: 'images', images: Array.from({ length: 5 }, () => image) })).toBeNull();
    expect(pictureRefusal({ kind: 'images', images: Array.from({ length: 6 }, () => image) })).toEqual({
      field: 'file',
      message: 'A section holds at most 6 pictures. Delete one first.',
      code: 'too_many',
    });
  });
});

describe('the codes of the refusals', () => {
  const codes = (answer: { errors: Field[] } | object) =>
    errorsOf(answer).map((error) => `${error.field}:${error.code}`);

  it('are the real server’s: required, too_long, one_line, out_of_range, not_allowed, not_found, duplicate and too_many', () => {
    const say = (value: unknown) => {
      const errors: Field[] = [];
      readSectionTitle(value, errors);
      return errors.map((error) => error.code);
    };
    expect(say(' ')).toEqual(['required']);
    expect(say('x'.repeat(81))).toEqual(['too_long']);
    expect(say('a\nb')).toEqual(['one_line']);
    const create = (body: object) => readNewSection({ title: 'x', kind: 'services', ...body }, world());
    expect(codes(create({ serviceLimit: 25 }))).toEqual(['serviceLimit:out_of_range']);
    expect(codes(create({ categoryId: 1 }))).toEqual(['categoryId:not_allowed']);
    expect(codes(create({ source: 'featured', serviceIds: [1] }))).toEqual(['serviceIds:not_allowed']);
    expect(codes(create({ serviceIds: [1, 1] }))).toEqual(['serviceIds:duplicate']);
    expect(codes(create({ serviceIds: [1, 99] }))).toEqual(['serviceIds:not_found']);
    expect(codes(create({ serviceIds: Array.from({ length: 25 }, (_, index) => index + 1) }))).toEqual([
      'serviceIds:too_many',
    ]);
    expect(codes(readNewSection({ title: 'x' }, world()))).toEqual(['kind:required']);
    expect(codes(readNewSection({ title: 'x', kind: 'banner' }, world()))).toEqual(['kind:invalid']);
  });

  it('refuse a kind key on a change as an unrecognized key, and the keys a pictures section does not take as not_allowed', () => {
    expect(codes(readChange(section(), { kind: 'images' }, world()))).toEqual(['kind:unrecognized_keys']);
    const pictures = section({ kind: 'images', source: null, serviceLimit: null, serviceIds: [] });
    expect(codes(readChange(pictures, { source: 'featured' }, world()))).toEqual(['source:not_allowed']);
  });

  it('turn the banner rules’ link code into custom for the pictures of a section', () => {
    expect(
      asSectionCodes([
        { field: 'linkUrl', message: 'Use a site path.', code: 'invalid_link' },
        { field: 'file', message: 'Too small.', code: 'too_small' },
        { field: 'title', message: 'Enter a title.' },
      ]),
    ).toEqual([
      { field: 'linkUrl', message: 'Use a site path.', code: 'custom' },
      { field: 'file', message: 'Too small.', code: 'too_small' },
      { field: 'title', message: 'Enter a title.' },
    ]);
  });
});
