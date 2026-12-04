// Pure rules of the Home banners tab: the limits and the words the tab prints, a default title from a file name, the checks that are only
// hints (the link text, a picture far from the recommended shape), and the order of a drag. The server decides every refusal; nothing
// here blocks a request except what `imageProblem` (lib/listingForm.ts) already stops: a wrong type or a file over 2 MiB.
import { errorText } from '@/components/ui';
import { isApiError } from '@/lib/api';

/** How many banners the home page holds (the server's limit). */
export const MAX_BANNERS = 12;

/** The picture size the home page is designed for, in pixels. */
export const RECOMMENDED_WIDTH = 1400;
export const RECOMMENDED_HEIGHT = 832;

/** The longest title and link the server takes. */
export const TITLE_MAX = 120;
export const LINK_MAX = 500;

/** The sentence at the top of the tab. */
export const BANNERS_INTRO = `These pictures slide in the middle of the shop's home page. Recommended ${RECOMMENDED_WIDTH} x ${RECOMMENDED_HEIGHT} pixels; JPEG, PNG or WebP, up to 2 MiB. At most ${MAX_BANNERS}.`;

/** What the server says when the home page is full (also the words of the zone when it is). */
export const FULL_WORDS = `The home page already has ${MAX_BANNERS} banners. Delete one first.`;

/**
 * The words of an upload zone: its names for assistive technology, its button, what it says while empty and while it has room, and why it
 * is off when full. The banners' zone and the pictures of a section are the same component and bring their own words.
 */
export type UploadWords = {
  /** The zone's accessible name. */
  zone: string;
  /** The file input's accessible name. */
  files: string;
  /** The button's text. */
  button: string;
  /** The empty state's title and its text, shown while nothing has been added. */
  emptyTitle: string;
  empty: string;
  /** The zone's line while it has room, and the line under it. */
  drop: string;
  hint: string;
  /** Why the zone is off when it is full. */
  full: string;
};

/** The words of the Home banners tab's upload zone. */
export const BANNER_UPLOAD_WORDS: UploadWords = {
  zone: 'Upload banners',
  files: 'Banner pictures',
  button: 'Upload banners…',
  emptyTitle: 'No banners yet',
  empty:
    'Drop pictures here, or choose them. Each picture becomes one banner, and the first one starts the slider on the home page.',
  drop: 'Drop pictures here to add banners',
  hint: 'Each picture becomes one banner, titled from its file name. You can change the title afterwards.',
  full: FULL_WORDS,
};

/**
 * A title made from a file name: no extension, separators (`_`, `-`, `.`) turned to spaces, spaces collapsed, the first letter in capitals
 * and at most `TITLE_MAX` characters. `summer_sale-2026.final.jpg` is "Summer sale 2026 final". A name with nothing to make a title from
 * (`.png`) gives `fallback`.
 */
export function titleFromFileName(name: string, fallback = 'Banner'): string {
  const base = name.replace(/\.[A-Za-z0-9]{1,5}$/, '');
  const words = base
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const title = (words.charAt(0).toUpperCase() + words.slice(1)).slice(0, TITLE_MAX).trim();
  return title || fallback;
}

/** Whether the picture's shape is far from the recommended one (more than 15% wider or taller), so the shop will crop it a lot. */
export function ratioIsOff(width: number, height: number): boolean {
  if (width <= 0 || height <= 0) return false;
  const wanted = RECOMMENDED_WIDTH / RECOMMENDED_HEIGHT;
  return Math.abs(width / height / wanted - 1) > 0.15;
}

/** The words for a picture whose shape is far from the recommended one. */
export const CROPPED_WORDS = `Will be cropped: ${RECOMMENDED_WIDTH} x ${RECOMMENDED_HEIGHT} fits best.`;

/** True when the text holds a space, a tab, a new line or any other control character (a link never does). */
function hasBlankOrControl(text: string): boolean {
  return (
    /\s/.test(text) || [...text].some((char) => char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f)
  );
}

/**
 * A hint about the link text, or `null` when it looks right (or is empty, which means no link). The server decides: a site path starts with
 * one `/`, an address starts with `https://` and has no user name or password.
 */
export function linkProblem(text: string): string | null {
  const link = text.trim();
  if (link === '') return null;
  const hint = 'Use a site path such as /services, or an address that starts with https://.';
  if (link.length > LINK_MAX) return `The link can be at most ${LINK_MAX} characters.`;
  if (hasBlankOrControl(link)) return hint;
  if (link.startsWith('/')) return /^\/(?![/\\])/.test(link) ? null : hint;
  if (!/^https:\/\//i.test(link)) return hint;
  try {
    const url = new URL(link);
    return url.username || url.password ? 'The link cannot hold a user name or password.' : null;
  } catch {
    return hint;
  }
}

/**
 * The server's own words for a refusal, for a line or a toast: the message of each field and of the form, or the problem's detail when
 * it named none. "The banners changed meanwhile. Reload and try again." says more than the title "Check the form".
 */
export function refusalWords(error: unknown): string {
  if (!isApiError(error)) return errorText(error);
  const messages = [...error.formErrors, ...Object.values(error.fieldErrors).flat()].filter(Boolean);
  const unique = [...new Set(messages)];
  return unique.length > 0 ? unique.join(' ') : errorText(error);
}

/** A copy of the list with the item at `from` taken out and put at `to`. */
export function moveWithin<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Where a drop took an item (a banner, a section, a picked service): the indexes of the dragged one and of the one it was dropped on, or null for a drop on itself or on nothing. */
export function dropIndexes(
  list: readonly { id: number }[],
  activeId: number,
  overId: number | null | undefined,
): { from: number; to: number } | null {
  if (overId === null || overId === undefined || overId === activeId) return null;
  const from = list.findIndex((item) => item.id === activeId);
  const to = list.findIndex((item) => item.id === overId);
  return from < 0 || to < 0 ? null : { from, to };
}

/**
 * The list shown while a drop is being saved: the held order, with every other field read from the stored list (so a title or a switch
 * changed meanwhile shows). An item the stored list no longer has is dropped, and one the held list never had goes last. It works on
 * banners, sections and any row with a numeric `id`.
 */
export function holdOver<T extends { id: number }>(
  stored: readonly T[],
  held: readonly T[] | null,
): readonly T[] {
  if (held === null) return stored;
  const byId = new Map(stored.map((item) => [item.id, item]));
  const kept = held.flatMap((item) => byId.get(item.id) ?? []);
  const heldIds = new Set(held.map((item) => item.id));
  return [...kept, ...stored.filter((item) => !heldIds.has(item.id))];
}
