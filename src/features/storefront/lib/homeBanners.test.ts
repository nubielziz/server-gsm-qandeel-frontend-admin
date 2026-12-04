// Tests for the pure rules of the Home banners tab: the default title from a file name, the shape and link hints, the server's words of a
// refusal, and the order of a drop.
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api';
import {
  BANNER_UPLOAD_WORDS,
  BANNERS_INTRO,
  dropIndexes,
  FULL_WORDS,
  holdOver,
  linkProblem,
  moveWithin,
  ratioIsOff,
  refusalWords,
  titleFromFileName,
} from './homeBanners';
import type { HomeBanner } from '../types';

const banner = (id: number, title = `Banner ${id}`): HomeBanner => ({
  id,
  title,
  linkUrl: null,
  imageUrl: `/store/v1/media/${id}.png`,
  imageWidth: 1400,
  imageHeight: 832,
  isActive: true,
  sort: id,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
});

describe('the words', () => {
  it('say the size, the types, the limit and how many banners fit', () => {
    expect(BANNERS_INTRO).toBe(
      "These pictures slide in the middle of the shop's home page. Recommended 1400 x 832 pixels; JPEG, PNG or WebP, up to 2 MiB. At most 12.",
    );
    expect(FULL_WORDS).toBe('The home page already has 12 banners. Delete one first.');
  });
});

describe('titleFromFileName', () => {
  it.each([
    ['summer_sale-2026.final.jpg', 'Summer sale 2026 final'],
    ['IMG_0042.PNG', 'IMG 0042'],
    ['  spaced   out .webp', 'Spaced out'],
    ['plain', 'Plain'],
    ['.png', 'Banner'],
    ['___.jpg', 'Banner'],
  ])('turns %s into "%s"', (name, title) => {
    expect(titleFromFileName(name)).toBe(title);
  });

  it('keeps at most 120 characters', () => {
    expect(titleFromFileName(`${'a'.repeat(300)}.png`)).toHaveLength(120);
  });

  it('falls back to the word the caller gives when the name leaves nothing, "Banner" by default', () => {
    expect(titleFromFileName('.png', 'Picture')).toBe('Picture');
    expect(titleFromFileName('___.jpg', 'Picture')).toBe('Picture');
    expect(titleFromFileName('sale.png', 'Picture')).toBe('Sale');
  });
});

describe('BANNER_UPLOAD_WORDS', () => {
  it('are the words the banners’ zone has always had, so the tab reads the same', () => {
    expect(BANNER_UPLOAD_WORDS).toMatchObject({
      zone: 'Upload banners',
      files: 'Banner pictures',
      button: 'Upload banners…',
      emptyTitle: 'No banners yet',
      drop: 'Drop pictures here to add banners',
      full: FULL_WORDS,
    });
  });
});

describe('ratioIsOff', () => {
  it('is false for the recommended shape and the shapes near it', () => {
    expect(ratioIsOff(1400, 832)).toBe(false);
    expect(ratioIsOff(1920, 1080)).toBe(false);
    expect(ratioIsOff(1500, 1000)).toBe(false);
    expect(ratioIsOff(2800, 1664)).toBe(false);
  });

  it('is true for a square, a tall or a very wide picture', () => {
    expect(ratioIsOff(1000, 1000)).toBe(true);
    expect(ratioIsOff(800, 1200)).toBe(true);
    expect(ratioIsOff(2400, 600)).toBe(true);
    expect(ratioIsOff(1200, 900)).toBe(true);
  });

  it('says nothing about a size it cannot use', () => {
    expect(ratioIsOff(0, 100)).toBe(false);
  });
});

describe('linkProblem', () => {
  it.each([
    '',
    '   ',
    '/',
    '/services',
    '/services?x=1#top',
    'https://example.com',
    'HTTPS://example.com/a b'.replace(' ', '%20'),
  ])('accepts %j', (link) => expect(linkProblem(link)).toBeNull());

  it.each([
    'javascript:alert(1)',
    'data:text/html,hi',
    'http://example.com',
    '//evil.example',
    '/\\evil.example',
    'services',
    '/a b',
    'https://user:pass@example.com',
    'https://',
  ])('has a hint for %j', (link) => expect(linkProblem(link)).not.toBeNull());

  it('says the link is too long past 500 characters', () => {
    expect(linkProblem(`/${'a'.repeat(500)}`)).toBe('The link can be at most 500 characters.');
  });
});

describe('refusalWords', () => {
  it('gives the message of each field and of the form', () => {
    const error = new ApiError({
      status: 422,
      code: 'VALIDATION_FAILED',
      title: 'Check the form',
      detail: 'Some fields need attention.',
      fieldErrors: { file: ['The picture is too small.'], title: ['Enter a title.'] },
    });
    expect(refusalWords(error)).toBe('The picture is too small. Enter a title.');
  });

  it('falls back to the detail, and to a plain error', () => {
    expect(
      refusalWords(
        new ApiError({ status: 413, title: 'Too large', detail: 'A picture can be at most 2 MiB.' }),
      ),
    ).toBe('A picture can be at most 2 MiB.');
    expect(refusalWords(new Error('Boom'))).toBe('Boom');
  });
});

describe('moving and holding', () => {
  const list = [banner(1), banner(2), banner(3), banner(4)];

  it('moves one banner to a new place', () => {
    expect(moveWithin(list, 3, 0).map((b) => b.id)).toEqual([4, 1, 2, 3]);
    expect(moveWithin(list, 0, 2).map((b) => b.id)).toEqual([2, 3, 1, 4]);
  });

  it('finds the two indexes of a drop, and none for a drop on itself or on nothing', () => {
    expect(dropIndexes(list, 4, 1)).toEqual({ from: 3, to: 0 });
    expect(dropIndexes(list, 2, 2)).toBeNull();
    expect(dropIndexes(list, 2, null)).toBeNull();
    expect(dropIndexes(list, 2, 99)).toBeNull();
    expect(dropIndexes(list, 99, 1)).toBeNull();
  });

  it('shows the held order with the stored fields, drops what is gone and puts what is new last', () => {
    const held = moveWithin(list, 3, 0);
    const stored = [banner(1, 'Renamed'), banner(2), banner(4), banner(5)];
    expect(holdOver(stored, held).map((b) => [b.id, b.title])).toEqual([
      [4, 'Banner 4'],
      [1, 'Renamed'],
      [2, 'Banner 2'],
      [5, 'Banner 5'],
    ]);
    expect(holdOver(stored, null)).toBe(stored);
  });
});
