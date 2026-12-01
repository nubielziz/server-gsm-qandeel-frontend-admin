// Tests for the mock's reading of a picture's size from its first bytes: the "too small" and "too large" refusals depend on it.
import { describe, expect, it } from 'vitest';
import { imageSize } from './bannerRules';

describe('imageSize', () => {
  it('reads a PNG header', () => {
    const bytes = new Uint8Array(33);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    new DataView(bytes.buffer).setUint32(16, 1400);
    new DataView(bytes.buffer).setUint32(20, 832);
    expect(imageSize(bytes)).toEqual({ width: 1400, height: 832 });
  });

  it('reads the frame header of a JPEG after its other segments', () => {
    // SOI, an APP0 segment of 4 bytes, then SOF0: length 17, precision 8, height 600, width 900.
    const bytes = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0x02, 0x58, 0x03, 0x84, 3, 1, 0x22, 0,
    ]);
    expect(imageSize(bytes)).toEqual({ width: 900, height: 600 });
  });

  it('reads the three kinds of WebP header', () => {
    const riff = (kind: string, size = 40) => {
      const bytes = new Uint8Array(size);
      bytes.set(
        [...'RIFF'].map((c) => c.charCodeAt(0)),
        0,
      );
      bytes.set(
        [...'WEBP'].map((c) => c.charCodeAt(0)),
        8,
      );
      bytes.set(
        [...kind].map((c) => c.charCodeAt(0)),
        12,
      );
      return bytes;
    };
    const extended = riff('VP8X');
    // Width 1400 - 1 = 0x577 and height 832 - 1 = 0x33f, each in three little-endian bytes.
    extended.set([0x77, 0x05, 0x00, 0x3f, 0x03, 0x00], 24);
    expect(imageSize(extended)).toEqual({ width: 1400, height: 832 });
    const lossless = riff('VP8L');
    new DataView(lossless.buffer).setUint32(21, 399 | (299 << 14), true);
    expect(imageSize(lossless)).toEqual({ width: 400, height: 300 });
    const lossy = riff('VP8 ');
    new DataView(lossy.buffer).setUint16(26, 640, true);
    new DataView(lossy.buffer).setUint16(28, 480, true);
    expect(imageSize(lossy)).toEqual({ width: 640, height: 480 });
  });

  it('gives null for bytes that are not a picture', () => {
    expect(imageSize(new Uint8Array(0))).toBeNull();
    expect(imageSize(new Uint8Array(64))).toBeNull();
    expect(imageSize(new TextEncoder().encode('GIF89a and some more text to pass the length'))).toBeNull();
  });
});
