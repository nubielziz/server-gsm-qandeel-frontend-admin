// The home banners contract as the mock server plays it: the title, the link and the picture rules, and the size read from a picture's first
// bytes. Split from the routes (homeBannerRoutes.ts) so each file stays small. Mocks fake answers only (decision 014).
import { problem } from '@/mocks/problem';
import { invalid } from './http';

/** How many banners the home page holds. */
export const MAX_BANNERS = 12;
const MIN_SIDE = 400;
const MAX_SIDE = 4096;
const PICTURE_MAX_BYTES = 2 * 1024 * 1024;
const PICTURE_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

export type Field = { field: string; message: string; code?: string };

/** The width and height written in the first bytes of a PNG, JPEG or WebP file, or null when they cannot be read. */
export function imageSize(bytes: Uint8Array): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (at: number, length: number) => String.fromCharCode(...bytes.slice(at, at + length));
  if (bytes.length >= 24 && ascii(1, 3) === 'PNG')
    return { width: view.getUint32(16), height: view.getUint32(20) };
  if (bytes.length >= 30 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    const kind = ascii(12, 4);
    if (kind === 'VP8X') {
      return {
        width: 1 + (view.getUint16(24, true) | (bytes[26] << 16)),
        height: 1 + (view.getUint16(27, true) | (bytes[29] << 16)),
      };
    }
    if (kind === 'VP8L') {
      const bits = view.getUint32(21, true);
      return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
    }
    if (kind === 'VP8 ')
      return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    return null;
  }
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let at = 2; at + 9 < bytes.length;) {
      if (bytes[at] !== 0xff) return null;
      const marker = bytes[at + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
      }
      at += 2 + view.getUint16(at + 2);
    }
  }
  return null;
}

/** An address for an uploaded picture: an object URL in the browser, a made-up media path where there is none (tests). */
function pictureUrl(file: { type: string; bytes: Uint8Array }): string {
  if (typeof URL.createObjectURL === 'function')
    return URL.createObjectURL(new Blob([file.bytes as BlobPart], { type: file.type }));
  return `/store/v1/media/mock-banner-${Date.now()}.${PICTURE_TYPES.get(file.type) ?? 'png'}`;
}

/** The server's rule for a link: a site path, or an absolute https address without credentials; at most 500 characters. */
function linkIsValid(link: string): boolean {
  // No space or control character anywhere in it.
  if (
    link.length > 500 ||
    /\s/.test(link) ||
    [...link].some((char) => char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f)
  ) {
    return false;
  }
  if (link.startsWith('/')) return /^\/(?![/\\])/.test(link);
  try {
    const url = new URL(link);
    return (
      url.protocol === 'https:' && link.toLowerCase().startsWith('https://') && !url.username && !url.password
    );
  } catch {
    return false;
  }
}

/** A title from a body or a form: 1 to 120 characters once trimmed. */
export function readTitle(value: unknown, errors: Field[]): string | undefined {
  const title = typeof value === 'string' ? value.trim() : '';
  if (title === '') errors.push({ field: 'title', message: 'Enter a title.' });
  else if (title.length > 120)
    errors.push({ field: 'title', message: 'The title can be at most 120 characters.' });
  else return title;
  return undefined;
}

/** A link from a body or a form: empty or null is no link; `undefined` when it is refused (an error was added). */
export function readLink(value: unknown, errors: Field[]): string | null | undefined {
  if (value === null || value === undefined) return null;
  const link = typeof value === 'string' ? value.trim() : '';
  if (link === '') return null;
  if (linkIsValid(link)) return link;
  errors.push({
    field: 'linkUrl',
    message: 'Use a site path such as /services, or an address that starts with https://.',
    code: 'invalid_link',
  });
  return undefined;
}

/** The picture of a request: its address and size, or the refusal. */
export function readPicture(
  file: { type: string; bytes: Uint8Array } | null,
): { imageUrl: string; imageWidth: number; imageHeight: number } | Response {
  if (!file) return invalid([{ field: 'file', message: 'Choose a picture to upload.', code: 'empty' }]);
  if (file.bytes.length > PICTURE_MAX_BYTES) {
    return problem(413, 'PAYLOAD_TOO_LARGE', 'Picture too large', 'A picture can be at most 2 MiB.');
  }
  if (!PICTURE_TYPES.has(file.type)) {
    return invalid([
      { field: 'file', message: 'Use a JPEG, PNG or WebP picture.', code: 'unsupported_type' },
    ]);
  }
  // A file whose size cannot be read is taken at the recommended size: only a real picture has a header to read.
  const { width, height } = imageSize(file.bytes) ?? { width: 1400, height: 832 };
  if (Math.min(width, height) < MIN_SIDE) {
    return invalid([
      {
        field: 'file',
        message: `The picture is too small: use at least ${MIN_SIDE} pixels on each side.`,
        code: 'too_small',
      },
    ]);
  }
  if (Math.max(width, height) > MAX_SIDE) {
    return invalid([
      {
        field: 'file',
        message: `The picture is too large: use at most ${MAX_SIDE} pixels on each side.`,
        code: 'too_large_dimensions',
      },
    ]);
  }
  return { imageUrl: pictureUrl(file), imageWidth: width, imageHeight: height };
}
