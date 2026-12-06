import { describe, expect, it } from 'vitest';
import { parseColor } from '../src/core/color-parse';
import { parseColor as parseColorStub } from '../src/core/color-parse-empty';
import { colorNames } from '../src/core/color-names';

describe('parseColor', () => {
  it('reads hex and rgb()', () => {
    expect(parseColor('#0f8')).toEqual([0, 255, 136]);
    expect(parseColor(' #00FF88 ')).toEqual([0, 255, 136]);
    expect(parseColor('rgb(1, 2, 3)')).toEqual([1, 2, 3]);
    expect(parseColor('rgb(1 2 3)')).toEqual([1, 2, 3]);
    expect(parseColor('rgba(1, 2, 3, 1)')).toEqual([1, 2, 3]);
  });

  it('reads CSS named colours, in any case', () => {
    expect(parseColor('white')).toEqual([255, 255, 255]);
    expect(parseColor('Black')).toEqual([0, 0, 0]);
    expect(parseColor('rebeccapurple')).toEqual([0x66, 0x33, 0x99]);
    expect(colorNames.size).toBe(148);
  });

  it('reads hsl() and hsla() in comma and space syntax', () => {
    expect(parseColor('hsl(0, 100%, 50%)')).toEqual([255, 0, 0]);
    expect(parseColor('hsl(120deg 100% 25%)')).toEqual([0, 128, 0]);
    expect(parseColor('hsl(240, 100%, 50%)')).toEqual([0, 0, 255]);
    expect(parseColor('hsl(-120, 100%, 50%)')).toEqual([0, 0, 255]);
    expect(parseColor('hsl(0, 0%, 100%)')).toEqual([255, 255, 255]);
    expect(parseColor('hsla(30, 100%, 50%, 1)')).toEqual([255, 128, 0]);
    expect(parseColor('hsl(30 100% 50% / 100%)')).toEqual([255, 128, 0]);
  });

  it('returns null for translucent, unknown and non-string paints', () => {
    expect(parseColor('hsla(0, 100%, 50%, 0.5)')).toBeNull();
    expect(parseColor('rgb(0 0 0 / 50%)')).toBeNull();
    expect(parseColor('transparent')).toBeNull();
    expect(parseColor('var(--qr-fg, #000)')).toBeNull();
    expect(parseColor('notacolour')).toBeNull();
    expect(parseColor({ type: 'linear', stops: ['#000', '#fff'] })).toBeNull();
  });

  it('has a production stand-in that reads nothing', () => {
    expect(parseColorStub('#000')).toBeNull();
  });
});
