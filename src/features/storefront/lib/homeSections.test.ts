// Tests for the pure rules of the Home sections tab: the card words (source line, limit, the hint that the shop leaves a section out, the
// delete question), the hints of the dialog (title, limit, search text), the picked list and the request bodies the dialog builds.
import { describe, expect, it } from 'vitest';
import {
  addPick,
  createBodyOf,
  defaultValues,
  deleteWords,
  isPicked,
  kindLabel,
  LEFT_OUT_WORDS,
  limitLine,
  limitOf,
  limitProblem,
  pickCounterWords,
  pickedFromHit,
  pickedOf,
  pickListFull,
  PICTURE_UPLOAD_WORDS,
  picturesAddedWords,
  picturesCounterWords,
  PICTURES_FULL_WORDS,
  PICTURES_SAVED_WORDS,
  picturesWords,
  removePick,
  SAVE_FIRST_WORDS,
  searchText,
  sectionCounterWords,
  SECTIONS_FULL_WORDS,
  SECTIONS_INTRO,
  shopLeavesOut,
  SOURCE_CHOICES,
  sourceLine,
  titleProblem,
  updateBodyOf,
  type SectionFormValues,
} from './homeSections';
import type { HomeSection, HomeSectionImage, HomeSectionService, SectionServiceHit } from '../types';

const service = (id: number, onSale = true): HomeSectionService => ({
  id,
  name: `Service ${id}`,
  type: 'imei',
  categoryName: 'Carrier unlock',
  onSale,
});

const image = (id: number): HomeSectionImage => ({
  id,
  title: `Picture ${id}`,
  linkUrl: null,
  imageUrl: `/store/v1/media/${id}.png`,
  imageWidth: 1400,
  imageHeight: 832,
});

const section = (overrides: Partial<HomeSection> = {}): HomeSection => ({
  id: 1,
  title: 'Black discount',
  kind: 'services',
  source: 'manual',
  categoryId: null,
  categoryName: null,
  serviceLimit: 8,
  isActive: true,
  sort: 1,
  services: [service(5), service(14, false)],
  images: [],
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  ...overrides,
});

const values = (overrides: Partial<SectionFormValues> = {}): SectionFormValues => ({
  ...defaultValues(section()),
  ...overrides,
});

describe('the words', () => {
  it('say how many sections fit, why Add is off, what a card hints and what the create dialog says of pictures', () => {
    expect(SECTIONS_INTRO).toContain('At most 12.');
    expect(SECTIONS_FULL_WORDS).toBe('The home page holds at most 12 sections. Delete one first.');
    expect(LEFT_OUT_WORDS).toBe('The shop leaves this section out until it has something to show.');
    expect(SAVE_FIRST_WORDS).toBe('Save the section, then add its pictures.');
    expect(sectionCounterWords(3)).toBe('3 of 12 sections');
    expect(pickCounterWords(6)).toBe('6 of 24');
    expect(kindLabel('services')).toBe('Services');
    expect(kindLabel('images')).toBe('Pictures');
    expect(picturesWords(0)).toBe('No pictures');
    expect(picturesWords(1)).toBe('1 picture');
    expect(picturesWords(4)).toBe('4 pictures');
  });

  it('count the pictures of a section out of 6 and sum up a run of uploads', () => {
    expect(picturesCounterWords(0)).toBe('0 of 6 pictures');
    expect(picturesCounterWords(2)).toBe('2 of 6 pictures');
    expect(picturesAddedWords(1)).toBe('Picture added');
    expect(picturesAddedWords(3)).toBe('3 pictures added');
    expect(PICTURES_FULL_WORDS).toBe('A section holds at most 6 pictures. Delete one first.');
    expect(PICTURES_SAVED_WORDS).toBe('Pictures are saved as soon as you add, change, move or delete them.');
  });

  it('name the upload zone of the pictures, apart from the banners’ zone, with the full words as the reason it is off', () => {
    expect(PICTURE_UPLOAD_WORDS).toMatchObject({
      zone: 'Upload pictures',
      files: 'Picture files',
      button: 'Upload pictures…',
      emptyTitle: 'No pictures yet',
      drop: 'Drop pictures here to add them',
      full: PICTURES_FULL_WORDS,
    });
    for (const word of Object.values(PICTURE_UPLOAD_WORDS)) expect(word).not.toMatch(/banner/i);
  });

  it('ask before a delete, naming the section', () => {
    expect(deleteWords('BLACK DISCOUNT')).toBe(
      'Delete the section BLACK DISCOUNT? Its pictures leave the home page. The services are not changed.',
    );
  });

  it('offer the five sources in the dialog order', () => {
    expect(SOURCE_CHOICES.map((choice) => choice.label)).toEqual([
      'Hand-picked',
      'Featured services',
      'Best sellers',
      'New arrivals',
      'One group',
    ]);
    expect(SOURCE_CHOICES.map((choice) => choice.value)).toEqual([
      'manual',
      'featured',
      'popular',
      'newest',
      'category',
    ]);
  });
});

describe('sourceLine', () => {
  it('counts the picks of a hand-picked section and the ones that are not on sale', () => {
    expect(sourceLine(section())).toBe('Hand-picked: 2 services, 1 not on sale');
    expect(sourceLine(section({ services: [service(1)] }))).toBe('Hand-picked: 1 service');
    expect(sourceLine(section({ services: [] }))).toBe('Hand-picked: no services');
  });

  it('names the automatic sources and the group', () => {
    expect(sourceLine(section({ source: 'featured', services: [] }))).toBe('Automatic: featured services');
    expect(sourceLine(section({ source: 'popular', services: [] }))).toBe('Automatic: best sellers');
    expect(sourceLine(section({ source: 'newest', services: [] }))).toBe('Automatic: new arrivals');
    expect(
      sourceLine(section({ source: 'category', categoryId: 2, categoryName: 'Apple', services: [] })),
    ).toBe('Group: Apple');
    expect(sourceLine(section({ source: 'category', services: [] }))).toBe(
      'Group: none (the group was deleted)',
    );
  });

  it('counts the pictures of a pictures section', () => {
    const pictures = section({ kind: 'images', source: null, serviceLimit: null, services: [] });
    expect(sourceLine(pictures)).toBe('No pictures');
    expect(sourceLine({ ...pictures, images: [image(1), image(2)] })).toBe('2 pictures');
  });
});

describe('limitLine', () => {
  it('says how many services a section shows, and nothing for pictures', () => {
    expect(limitLine(section())).toBe('Shows up to 8');
    expect(limitLine(section({ serviceLimit: 24 }))).toBe('Shows up to 24');
    expect(limitLine(section({ serviceLimit: null }))).toBe('Shows up to 8');
    expect(limitLine(section({ kind: 'images', serviceLimit: null }))).toBeNull();
  });
});

describe('shopLeavesOut', () => {
  it('is true for a hand-picked section with no service on sale', () => {
    expect(shopLeavesOut(section({ services: [] }))).toBe(true);
    expect(shopLeavesOut(section({ services: [service(1, false)] }))).toBe(true);
    expect(shopLeavesOut(section())).toBe(false);
  });

  it('is true for a group section whose group is gone, and for a pictures section with no picture', () => {
    expect(shopLeavesOut(section({ source: 'category', services: [] }))).toBe(true);
    expect(
      shopLeavesOut(section({ source: 'category', categoryId: 2, categoryName: 'Apple', services: [] })),
    ).toBe(false);
    const pictures = section({ kind: 'images', source: null, services: [] });
    expect(shopLeavesOut(pictures)).toBe(true);
    expect(shopLeavesOut({ ...pictures, images: [image(1)] })).toBe(false);
  });

  it('is false for an automatic source, which only the server can tell is empty', () => {
    expect(shopLeavesOut(section({ source: 'featured', services: [] }))).toBe(false);
  });
});

describe('titleProblem', () => {
  it('accepts 1 to 80 characters on one line and says what is wrong otherwise', () => {
    expect(titleProblem('Black discount')).toBeNull();
    expect(titleProblem('x'.repeat(80))).toBeNull();
    expect(titleProblem('   ')).toBe('Enter a title.');
    expect(titleProblem('x'.repeat(81))).toBe('The title can be at most 80 characters.');
    expect(titleProblem('one\ntwo')).toBe('The title must be on one line.');
  });
});

describe('the limit', () => {
  it('reads a whole number from 1 to 24', () => {
    expect(limitOf('8')).toBe(8);
    expect(limitOf(' 24 ')).toBe(24);
    for (const text of ['', '0', '25', '2.5', '-1', 'many', '08x']) expect(limitOf(text), text).toBeNull();
  });

  it('hints at what is wrong, and says nothing for a good number', () => {
    expect(limitProblem('8')).toBeNull();
    expect(limitProblem('30')).toBe('Enter a whole number from 1 to 24.');
  });
});

describe('searchText', () => {
  it('asks the server from 2 letters, trimmed', () => {
    expect(searchText('')).toBeNull();
    expect(searchText(' a ')).toBeNull();
    expect(searchText('  at ')).toBe('at');
  });
});

describe('the picked list', () => {
  const hit: SectionServiceHit = {
    id: 9,
    name: 'EE UK Unlock',
    type: 'imei',
    category: { id: 3, name: 'Carrier unlock' },
  };

  it('keeps a saved pick as it is and a search result with its group and no sale mark', () => {
    expect(pickedOf(service(5, false))).toEqual({
      id: 5,
      name: 'Service 5',
      type: 'imei',
      categoryName: 'Carrier unlock',
      onSale: false,
    });
    expect(pickedFromHit(hit)).toEqual({
      id: 9,
      name: 'EE UK Unlock',
      type: 'imei',
      categoryName: 'Carrier unlock',
      onSale: null,
    });
    expect(pickedFromHit({ ...hit, category: null }).categoryName).toBe('');
  });

  it('adds last, never twice, and never past 24', () => {
    const one = [pickedOf(service(1))];
    expect(addPick(one, pickedFromHit(hit)).map((pick) => pick.id)).toEqual([1, 9]);
    expect(addPick(one, pickedOf(service(1))).map((pick) => pick.id)).toEqual([1]);
    const full = Array.from({ length: 24 }, (_, index) => pickedOf(service(index + 1)));
    expect(pickListFull(full)).toBe(true);
    expect(pickListFull(full.slice(1))).toBe(false);
    expect(addPick(full, pickedFromHit(hit))).toHaveLength(24);
    expect(isPicked(full, 24)).toBe(true);
    expect(isPicked(full, 99)).toBe(false);
  });

  it('removes one and leaves the others in order', () => {
    const list = [1, 2, 3].map((id) => pickedOf(service(id)));
    expect(removePick(list, 2).map((pick) => pick.id)).toEqual([1, 3]);
    expect(removePick(list, 99)).toHaveLength(3);
  });
});

describe('defaultValues', () => {
  it('starts a new section hand-picked, showing 8, with no group', () => {
    expect(defaultValues(null)).toEqual({
      title: '',
      kind: 'services',
      source: 'manual',
      serviceLimit: '8',
      categoryId: null,
    });
  });

  it('starts an edit with the section as it is', () => {
    expect(
      defaultValues(section({ source: 'category', categoryId: 2, categoryName: 'Apple', serviceLimit: 12 })),
    ).toEqual({
      title: 'Black discount',
      kind: 'services',
      source: 'category',
      serviceLimit: '12',
      categoryId: 2,
    });
  });
});

describe('createBodyOf', () => {
  it('sends the title and the kind only for a pictures section', () => {
    expect(createBodyOf(values({ title: ' Discounts ', kind: 'images' }), [1, 2])).toEqual({
      title: 'Discounts',
      kind: 'images',
    });
  });

  it('sends the picks of a hand-picked section, in order, with the source and the limit', () => {
    expect(createBodyOf(values({ title: 'Picks', serviceLimit: '6' }), [14, 5])).toEqual({
      title: 'Picks',
      kind: 'services',
      source: 'manual',
      serviceLimit: 6,
      serviceIds: [14, 5],
    });
  });

  it('sends the group only for the source category and no picks for an automatic source', () => {
    expect(createBodyOf(values({ source: 'category', categoryId: 2 }), [1])).toEqual({
      title: 'Black discount',
      kind: 'services',
      source: 'category',
      serviceLimit: 8,
      categoryId: 2,
    });
    expect(createBodyOf(values({ source: 'popular', categoryId: 2 }), [1])).toEqual({
      title: 'Black discount',
      kind: 'services',
      source: 'popular',
      serviceLimit: 8,
    });
    expect(createBodyOf(values({ source: 'category', categoryId: null }), [])).not.toHaveProperty(
      'categoryId',
    );
  });
});

describe('updateBodyOf', () => {
  const ids = [5, 14];

  it('is empty when nothing changed', () => {
    expect(updateBodyOf(section(), values(), ids)).toEqual({});
  });

  it('sends only the title when only the title changed, and trims it', () => {
    expect(updateBodyOf(section(), values({ title: ' New title ' }), ids)).toEqual({ title: 'New title' });
  });

  it('sends the picks when their order or their members changed', () => {
    expect(updateBodyOf(section(), values(), [14, 5])).toEqual({ serviceIds: [14, 5] });
    expect(updateBodyOf(section(), values(), [5])).toEqual({ serviceIds: [5] });
    expect(updateBodyOf(section(), values(), [])).toEqual({ serviceIds: [] });
  });

  it('sends the limit when it changed', () => {
    expect(updateBodyOf(section(), values({ serviceLimit: '12' }), ids)).toEqual({ serviceLimit: 12 });
  });

  it('sends the source and the new group when the source moves to category', () => {
    expect(updateBodyOf(section(), values({ source: 'category', categoryId: 3 }), ids)).toEqual({
      source: 'category',
      categoryId: 3,
    });
  });

  it('sends only the new group while the source stays category', () => {
    const grouped = section({ source: 'category', categoryId: 2, categoryName: 'Apple', services: [] });
    expect(updateBodyOf(grouped, values({ source: 'category', categoryId: 2 }), [])).toEqual({});
    expect(updateBodyOf(grouped, values({ source: 'category', categoryId: 3 }), [])).toEqual({
      categoryId: 3,
    });
  });

  it('sends the source alone when it moves to an automatic one, and the picks with it when it moves back to manual', () => {
    expect(updateBodyOf(section(), values({ source: 'newest' }), ids)).toEqual({ source: 'newest' });
    const automatic = section({ source: 'newest', services: [] });
    expect(updateBodyOf(automatic, values({ source: 'manual' }), [7])).toEqual({
      source: 'manual',
      serviceIds: [7],
    });
  });

  it('sends no picks when the source moves back to manual with nothing picked, so the stored ones come back', () => {
    const automatic = section({ source: 'newest', services: [] });
    expect(updateBodyOf(automatic, values({ source: 'manual' }), [])).toEqual({ source: 'manual' });
    // Picks given while it stays hand-picked are the list as staff left it, even when it is empty.
    expect(updateBodyOf(section(), values({ source: 'manual' }), [])).toEqual({ serviceIds: [] });
  });

  it('changes only the title of a pictures section', () => {
    const pictures = section({ kind: 'images', source: null, serviceLimit: null, services: [] });
    const form = values({ title: 'Renamed', kind: 'images', source: 'manual', serviceLimit: '8' });
    expect(updateBodyOf(pictures, form, [])).toEqual({ title: 'Renamed' });
    expect(updateBodyOf(pictures, { ...form, title: 'Black discount' }, [])).toEqual({});
  });
});
