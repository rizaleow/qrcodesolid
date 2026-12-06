import { describe, expect, it } from 'vitest';
import { parseVarFallback, resolveColor } from '../src/render/color';

describe('parseVarFallback', () => {
  it('returns the fallback of a nested var', () => {
    expect(parseVarFallback('var(--a, var(--b, #000))')).toBe('#000');
  });

  it('passes currentColor and plain colours through', () => {
    expect(parseVarFallback('currentColor')).toBe('currentColor');
    expect(parseVarFallback('#f00')).toBe('#f00');
  });

  it('trims whitespace around names and fallbacks', () => {
    expect(parseVarFallback('  var( --a ,  var(--b,rgb(1, 2, 3) ) ) ')).toBe('rgb(1, 2, 3)');
  });

  it('maps a var without fallback to black', () => {
    expect(parseVarFallback('var(--a)')).toBe('#000');
    expect(parseVarFallback('var(--a, var(--b))')).toBe('#000');
  });

  it('keeps commas inside the fallback', () => {
    expect(parseVarFallback('var(--qr-fg, rgba(0, 0, 0, 0.5))')).toBe('rgba(0, 0, 0, 0.5)');
  });
});

describe('resolveColor without an element', () => {
  it('maps currentColor to black', () => {
    expect(resolveColor('var(--a, currentColor)')).toBe('#000');
  });

  it('uses the var fallback', () => {
    expect(resolveColor('var(--qr-bg, #fff)')).toBe('#fff');
  });
});
