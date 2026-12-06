import { isDark, Region } from '../core/encode.ts';
import { defineLayerShape, coord } from './types.ts';

const inset = 0.1;
const radius = 0.5 - inset;

/** Pill for one run of `length` cells. `cross` is the cell column (or row), `start` the run origin. */
const pill = (vertical: boolean, cross: number, start: number, length: number) => {
  const c0 = cross + inset;
  const c1 = cross + 1 - inset;
  const s0 = start + radius;
  const s1 = start + length - radius;
  const p = (c: number, s: number) =>
    vertical ? `${coord(c)} ${coord(s)}` : `${coord(s)} ${coord(c)}`;
  const arc = `A${radius} ${radius} 0 0 ${vertical ? 1 : 0}`;
  return `M${p(c0, s0)}${arc} ${p(c1, s0)}L${p(c1, s1)}${arc} ${p(c0, s1)}z`;
};

function bars(vertical: boolean) {
  return defineLayerShape(({ matrix: m, include, offset }) => {
    const on = (a: number, b: number) => {
      const [x, y] = vertical ? [a, b] : [b, a];
      return include(x, y) && isDark(m, x, y);
    };
    const solid = (a: number, b: number) => {
      const [x, y] = vertical ? [a, b] : [b, a];
      return m.region[y * m.size + x] === Region.Alignment;
    };
    let d = '';
    for (let a = 0; a < m.size; a++) {
      let b = 0;
      while (b < m.size) {
        if (!on(a, b)) {
          b++;
          continue;
        }
        const start = b;
        if (solid(a, b)) {
          b++;
          const [x, y] = vertical ? [a, start] : [start, a];
          d += `M${coord(x + offset.x)} ${coord(y + offset.y)}h1v1h-1z`;
          continue;
        }
        while (b < m.size && on(a, b) && !solid(a, b)) b++;
        const cross = (vertical ? offset.x : offset.y) + a;
        d += pill(vertical, cross, (vertical ? offset.y : offset.x) + start, b - start);
      }
    }
    return d;
  });
}

export const verticalBars = bars(true);
export const horizontalBars = bars(false);
