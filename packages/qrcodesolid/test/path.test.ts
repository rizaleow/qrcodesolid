import { describe, expect, it } from 'vitest';
import { translatePath } from '../src/core/path';

describe('translatePath', () => {
  it('moves absolute commands and keeps relative ones', () => {
    expect(translatePath('M0 0h10v10h-10z M1 1h8v8h-8z', 2, 3)).toBe(
      'M2 3h10v10h-10z M3 4h8v8h-8z',
    );
    expect(translatePath('M0,0L5,5 6,6H1V2', 1, 2)).toBe('M1 2L6 7 7 8H2V4');
    expect(translatePath('C1 2 3 4 5 6S1 2 3 4Q1 2 3 4T1 2', 1, 1)).toBe(
      'C2 3 4 5 6 7S2 3 4 5Q2 3 4 5T2 3',
    );
  });

  it('moves only the end point of an arc, with compact flags', () => {
    expect(translatePath('M1 0a1 1 0 0 1 1 1A2 2 30 011 7', 2, 3)).toBe(
      'M3 3a1 1 0 0 1 1 1A2 2 30 0 1 3 10',
    );
  });

  it('moves only the first pair of a leading m', () => {
    expect(translatePath('m1 1 2 2l3 3', 10, 10)).toBe('m11 11 2 2l3 3');
  });

  it('reads exponents, compact negatives and leading dots as numbers', () => {
    expect(translatePath('M1e-7 2E1L1-2L.5.5', 1, 1)).toBe('M1 21L2 -1L1.5 1.5');
  });

  it('returns the same string for no move', () => {
    const d = 'M0 0L1 1';
    expect(translatePath(d, 0, 0)).toBe(d);
  });
});
