import { describe, expect, it } from 'vitest';
import { resolvePaint } from '../src/core/paint';

const box = { x: 0, y: 0, size: 10 };

describe('resolvePaint', () => {
  it('passes a colour string through', () => {
    expect(resolvePaint('#f00', box)).toBe('#f00');
  });

  it('runs a linear gradient left to right at rotate 0', () => {
    expect(resolvePaint({ type: 'linear', rotate: 0, stops: ['#a', '#b'] }, box)).toMatchObject({
      x1: 0,
      y1: 5,
      x2: 10,
      y2: 5,
    });
  });

  it('runs a linear gradient top to bottom at rotate 90', () => {
    expect(resolvePaint({ type: 'linear', rotate: 90, stops: ['#a', '#b'] }, box)).toEqual({
      type: 'linear',
      x1: 5,
      y1: 0,
      x2: 5,
      y2: 10,
      stops: [
        [0, '#a'],
        [1, '#b'],
      ],
    });
  });

  it('centres a radial gradient on the box', () => {
    expect(resolvePaint({ type: 'radial', stops: ['#a', '#b'] }, box)).toMatchObject({
      cx: 5,
      cy: 5,
      r: 5,
    });
  });

  it('spaces string stops evenly', () => {
    const p = resolvePaint({ type: 'linear', stops: ['#a', '#b', '#c'] }, box);
    expect(typeof p !== 'string' && p.stops.map(([o]) => o)).toEqual([0, 0.5, 1]);
  });

  it('keeps explicit stop offsets', () => {
    const p = resolvePaint(
      {
        type: 'radial',
        stops: [
          [0.2, '#a'],
          [0.9, '#b'],
        ],
      },
      box,
    );
    expect(typeof p !== 'string' && p.stops).toEqual([
      [0.2, '#a'],
      [0.9, '#b'],
    ]);
  });

  it('clamps explicit stop offsets to 0..1', () => {
    const p = resolvePaint(
      {
        type: 'linear',
        stops: [
          [-0.5, '#a'],
          [1.5, '#b'],
        ],
      },
      box,
    );
    expect(typeof p !== 'string' && p.stops.map(([o]) => o)).toEqual([0, 1]);
  });

  it('rejects a gradient with fewer than 2 stops', () => {
    // @ts-expect-error A gradient needs at least 2 stops.
    expect(() => resolvePaint({ type: 'linear', stops: ['#a'] }, box)).toThrow(RangeError);
    // @ts-expect-error A gradient needs at least 2 stops.
    expect(() => resolvePaint({ type: 'radial', stops: [] }, box)).toThrow(/at least 2 stops/);
  });
});
