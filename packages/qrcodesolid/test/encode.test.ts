import { describe, expect, it } from 'vitest';
import { QRCapacityError, Region, encode, isDark } from '../src/core/encode';
import qrcodegen from '../src/core/qrcodegen';

const { QrCode, QrSegment } = qrcodegen;

describe('encode', () => {
  it('empty string gives version 1', () => {
    const m = encode('');
    expect(m.version).toBe(1);
    expect(m.size).toBe(21);
  });

  it('matches the reference encoder row by row', () => {
    const m = encode('HELLO WORLD', { level: 'Q' });
    const ref = QrCode.encodeText('HELLO WORLD', QrCode.Ecc.QUARTILE);
    expect(m.version).toBe(1);
    for (let y = 0; y < m.size; y++)
      for (let x = 0; x < m.size; x++) expect(isDark(m, x, y)).toBe(ref.getModule(x, y));
  });

  it('concatenates the strings of an array', () => {
    const ref = QrCode.encodeSegments(
      [...QrSegment.makeSegments('ABC'), ...QrSegment.makeSegments('123')],
      QrCode.Ecc.LOW,
    );
    expect(encode(['ABC', '123']).version).toBe(ref.version);
  });

  it('honours minVersion and mask', () => {
    expect(encode('a', { minVersion: 5 }).version).toBeGreaterThanOrEqual(5);
    expect(encode('a', { mask: 3 }).mask).toBe(3);
  });

  it('boosts level by default only', () => {
    expect(encode('a', { level: 'L', boostLevel: false }).level).toBe('L');
    expect(encode('a', { level: 'L' }).level).toBe('H');
  });

  it('throws QRCapacityError when data is too long', () => {
    try {
      encode('x'.repeat(3000), { maxVersion: 10 });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(QRCapacityError);
      expect((e as QRCapacityError).version).toBe(10);
    }
  });

  it('isDark is false outside bounds', () => {
    const m = encode('a');
    expect(isDark(m, -1, 0)).toBe(false);
    expect(isDark(m, 0, m.size)).toBe(false);
  });
});

describe('errors and edges', () => {
  it('reports level, dataLength and default max version', () => {
    try {
      encode('x'.repeat(3000), { level: 'H' });
      expect.unreachable();
    } catch (e) {
      const err = e as QRCapacityError;
      expect(err).toBeInstanceOf(QRCapacityError);
      expect(err.version).toBe(40);
      expect(err.level).toBe('H');
      expect(err.dataLength).toBe(3000);
    }
  });

  it('rejects bad mask and version ranges', () => {
    expect(() => encode('a', { mask: -2 })).toThrow(RangeError);
    expect(() => encode('a', { mask: 8 })).toThrow(RangeError);
    expect(() => encode('a', { minVersion: 5, maxVersion: 4 })).toThrow(RangeError);
    expect(() => encode('a', { minVersion: 5, maxVersion: 4 })).toThrow(
      'minVersion (5) must not exceed maxVersion (4)',
    );
  });

  it('marks version 7 finders and dark module', () => {
    const m = encode('a', { minVersion: 7 });
    expect(m.finders).toEqual([
      [0, 0],
      [m.size - 7, 0],
      [0, m.size - 7],
    ]);
    expect(m.region[(m.size - 8) * m.size + 8]).toBe(Region.Format);
  });

  it('keeps timing modules beside format strips', () => {
    const m = encode('a');
    expect(m.region[8 * m.size + 6]).toBe(Region.Timing);
    expect(m.region[6 * m.size + 8]).toBe(Region.Timing);
  });
});

describe('regions', () => {
  const at = (m: ReturnType<typeof encode>, x: number, y: number) => m.region[y * m.size + x];

  it('classifies a version 1 symbol', () => {
    const m = encode('a', { boostLevel: false });
    const s = m.size;
    expect(m.finders).toEqual([
      [0, 0],
      [s - 7, 0],
      [0, s - 7],
    ]);
    for (const [x, y] of [
      [0, 0],
      [7, 7],
      [s - 8, 0],
      [s - 1, 7],
      [0, s - 1],
      [7, s - 8],
    ])
      expect(at(m, x, y)).toBe(Region.Finder);
    expect(at(m, 10, 6)).toBe(Region.Timing);
    expect(at(m, 6, 12)).toBe(Region.Timing);
    expect(at(m, 8, 0)).toBe(Region.Format);
    expect(at(m, 0, 8)).toBe(Region.Format);
    expect(at(m, s - 1, 8)).toBe(Region.Format);
    expect(at(m, 8, s - 8)).toBe(Region.Format);
    expect(at(m, 8, s - 1)).toBe(Region.Format);
    expect(at(m, 10, 10)).toBe(Region.Data);
    expect(m.region.includes(Region.Alignment)).toBe(false);
  });

  it('classifies alignment and version info on version 7', () => {
    const m = encode('a', { minVersion: 7 });
    const s = m.size;
    const pos = QrCode.encodeSegments([], QrCode.Ecc.LOW, 7, 7).getAlignmentPatternPositions();
    const last = pos.length - 1;
    pos.forEach((cy, i) =>
      pos.forEach((cx, j) => {
        const overlap = (i === 0 && (j === 0 || j === last)) || (i === last && j === 0);
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++)
            expect(at(m, cx + dx, cy + dy) === Region.Alignment).toBe(!overlap);
      }),
    );
    expect(at(m, 0, s - 11)).toBe(Region.Format);
    expect(at(m, 5, s - 9)).toBe(Region.Format);
    expect(at(m, s - 11, 0)).toBe(Region.Format);
    expect(at(m, s - 9, 5)).toBe(Region.Format);
    expect(at(m, 6, 30)).toBe(Region.Timing);
  });
});

describe('encode cache', () => {
  it('returns the same frozen matrix for the same input', () => {
    const a = encode('cache hit', { level: 'M' });
    expect(encode('cache hit', { level: 'M' })).toBe(a);
    expect(Object.isFrozen(a)).toBe(true);
    expect(Object.isFrozen(a.finders)).toBe(true);
    expect(a.finders.every(Object.isFrozen)).toBe(true);
  });

  it('misses when any option or the value differs', () => {
    const a = encode('cache miss');
    expect(encode('cache miss', { level: 'H' })).not.toBe(a);
    expect(encode('cache miss', { mask: 2 })).not.toBe(a);
    expect(encode('cache miss', { minVersion: 3 })).not.toBe(a);
    expect(encode('cache miss', { boostLevel: false })).not.toBe(a);
    expect(encode(['cache miss'])).not.toBe(a);
    expect(encode('cache miss', { level: 'L' })).toBe(a);
  });

  it('evicts the least recently used entry past 16', () => {
    const matrices = Array.from({ length: 16 }, (_, i) => encode(`evict ${i}`));
    expect(encode('evict 0')).toBe(matrices[0]);
    encode('evict 16');
    expect(encode('evict 0')).toBe(matrices[0]);
    expect(encode('evict 1')).not.toBe(matrices[1]);
  });
});
