import { describe, expect, it } from 'vitest';
import { encode } from '../src/core/encode';
import type { Paint } from '../src/core/paint';
import { devWarnings, applyEncodingDefaults, applyLevelDefault } from '../src/core/guard';

describe('applyLevelDefault and applyEncodingDefaults', () => {
  it('raises an unset level to Q with an image', () => {
    expect(applyLevelDefault(undefined, true)).toBe('Q');
    expect(applyLevelDefault('L', true)).toBe('L');
    expect(applyLevelDefault(undefined, false)).toBe('M');
  });

  it('lifts the version to 2 with an image unless minVersion is set', () => {
    expect(applyEncodingDefaults({}, true)).toMatchObject({ level: 'Q', minVersion: 2 });
    expect(applyEncodingDefaults({}, false).minVersion).toBeUndefined();
    expect(applyEncodingDefaults({ encoding: { minVersion: 1, mask: 3 } }, true)).toMatchObject({
      minVersion: 1,
      mask: 3,
    });
  });

  it('keeps an image code within maxVersion 1', () => {
    const encoding = applyEncodingDefaults({ encoding: { maxVersion: 1 } }, true);
    expect(encoding.minVersion).toBe(1);
    const matrix = encode('hi', encoding);
    expect(matrix.version).toBe(1);
    const warnings = devWarnings({
      fg: '#000',
      bg: '#fff',
      margin: 4,
      image: { src: 'x' },
      matrix,
    });
    expect(warnings).toEqual([expect.stringContaining('dropped')]);
  });
});

describe('devWarnings', () => {
  const base = {
    fg: '#000',
    bg: '#fff',
    margin: 4,
    matrix: encode('hello', { level: 'H', minVersion: 5 }),
  };

  it('is quiet for safe options', () => {
    expect(devWarnings(base)).toEqual([]);
  });

  it('warns on low contrast between named or hsl() colours', () => {
    expect(devWarnings({ ...base, fg: 'gray', bg: 'darkgray' }).join()).toContain('contrast');
    expect(devWarnings({ ...base, fg: 'hsl(0, 0%, 45%)', bg: 'hsl(0 0% 55%)' }).join()).toContain(
      'contrast',
    );
    expect(devWarnings({ ...base, fg: 'black', bg: 'white' })).toEqual([]);
  });

  it('warns on low contrast', () => {
    expect(devWarnings({ ...base, fg: '#777', bg: '#888' }).join()).toContain('contrast');
    expect(devWarnings({ ...base, fg: 'rgb(119, 119, 119)', bg: '#888888' }).join()).toContain(
      'contrast',
    );
  });

  it('warns when fg is lighter than bg', () => {
    const inverted = devWarnings({ ...base, fg: '#fff', bg: 'rgb(0, 0, 0)' });
    expect(inverted).toEqual([expect.stringContaining('light-on-dark')]);
    expect(devWarnings({ ...base, fg: 'white', bg: 'black' })).toEqual([
      expect.stringContaining('light-on-dark'),
    ]);
    expect(devWarnings({ ...base, fg: 'hsl(0, 0%, 100%)', bg: 'navy' }).join()).toContain(
      'light-on-dark',
    );
    const faint = devWarnings({ ...base, fg: '#888', bg: '#777' });
    expect(faint).toEqual([expect.stringContaining('Low contrast')]);
  });

  it('warns only when the caption overflows at the minimum fontSize', () => {
    // Version 5 is 37 modules; with margin 4 the code is 45 wide. At fontSize 1, 75 chars fit.
    expect(devWarnings({ ...base, caption: { text: 'x'.repeat(38) } })).toEqual([]);
    expect(devWarnings({ ...base, caption: { text: 'x'.repeat(75) } })).toEqual([]);
    const long = devWarnings({ ...base, caption: { text: 'x'.repeat(80) } }).join();
    expect(long).toContain(
      'caption was shrunk to fontSize 1, the minimum, and is still about 48 modules wide, wider than the code with its margin (45 modules)',
    );
  });

  it('warns on a small quiet zone', () => {
    expect(devWarnings({ ...base, margin: 1 }).join()).toContain('quiet zone');
  });

  it('skips contrast for gradients and unparsed colours', () => {
    const fg: Paint = { type: 'linear', stops: ['#777', '#888'] };
    expect(devWarnings({ ...base, fg, bg: '#888' }).join()).not.toContain('contrast');
    expect(devWarnings({ ...base, fg: 'var(--qr-fg, #777)', bg: '#888' })).toEqual([]);
  });

  it('warns when the logo is reduced or dropped', () => {
    const reduced = devWarnings({ ...base, image: { src: 'a', size: 0.5 } }).join();
    expect(reduced).toMatch(/reduced to 0\.\d+ to keep the code scannable at level H, version 5/);
    expect(devWarnings({ ...base, image: { src: 'a' } })).toEqual([]);
    const tiny = encode('a', { level: 'H' });
    expect(devWarnings({ ...base, matrix: tiny, image: { src: 'a' } }).join()).toContain('dropped');
  });
});
