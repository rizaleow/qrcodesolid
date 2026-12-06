import { describe, expect, it } from 'vitest';
import { ariaLabel, outputSize } from '../src/core/output';

describe('outputSize', () => {
  it('keeps the scene ratio and defaults to 128', () => {
    expect(outputSize({ width: 30, height: 45 })).toEqual({ width: 128, height: 192 });
    expect(outputSize({ width: 30, height: 45 }, 60)).toEqual({ width: 60, height: 90 });
  });
});

describe('ariaLabel', () => {
  it('uses the title, then the label, for a canvas', () => {
    expect(ariaLabel({ title: 'T', 'aria-label': 'L' }, true)).toBe('T');
    expect(ariaLabel({ 'aria-label': 'L' }, true)).toBe('L');
    expect(ariaLabel({}, true)).toBe('QR code');
    expect(ariaLabel({ 'aria-labelledby': 'x' }, true)).toBeUndefined();
  });

  it('leaves an SVG with a title or label to its own naming', () => {
    expect(ariaLabel({ title: 'T' }, false)).toBeUndefined();
    expect(ariaLabel({ 'aria-labelledby': 'x' }, false)).toBeUndefined();
    expect(ariaLabel({}, false)).toBe('QR code');
  });
});
