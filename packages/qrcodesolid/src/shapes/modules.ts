import { isDark } from '../core/encode.ts';
import { defineLayerShape, defineModuleShape, coord } from './types.ts';

/** Square modules, merged into one subpath per horizontal run. */
export const square = defineLayerShape(({ matrix: m, include, offset }) => {
  let d = '';
  for (let y = 0; y < m.size; y++) {
    let x = 0;
    while (x < m.size) {
      if (!(include(x, y) && isDark(m, x, y))) {
        x++;
        continue;
      }
      const start = x;
      while (x < m.size && include(x, y) && isDark(m, x, y)) x++;
      const len = x - start;
      d += `M${coord(start + offset.x)} ${coord(y + offset.y)}h${len}v1h-${len}z`;
    }
  }
  return d;
});

const cell = (x: number, y: number) => `M${coord(x)} ${coord(y)}h1v1h-1z`;

export const dots = defineModuleShape(({ x, y, alignment }) => {
  if (alignment) return cell(x, y);
  const r = 0.4;
  return `M${coord(x + 0.5 - r)} ${coord(y + 0.5)}a${r} ${r} 0 1 0 ${coord(2 * r)} 0a${r} ${r} 0 1 0 -${coord(2 * r)} 0z`;
});

export const diamond = defineModuleShape(({ x, y, alignment }) =>
  alignment
    ? cell(x, y)
    : `M${coord(x + 0.5)} ${coord(y)}L${coord(x + 1)} ${coord(y + 0.5)}L${coord(x + 0.5)} ${coord(y + 1)}L${coord(x)} ${coord(y + 0.5)}z`,
);

/** A corner is round only when both orthogonal neighbours on that side are not drawn. */
export const rounded = defineModuleShape(({ x, y, neighbors: { n, e, s, w } }) => {
  const [tl, tr, br, bl] = [!n && !w, !n && !e, !s && !e, !s && !w].map((round) =>
    round ? 0.5 : 0,
  );
  const arc = (to: [number, number], r: number) =>
    r ? `A.5 .5 0 0 1 ${coord(to[0])} ${coord(to[1])}` : '';
  return (
    `M${coord(x + tl)} ${coord(y)}H${coord(x + 1 - tr)}${arc([x + 1, y + tr], tr)}` +
    `V${coord(y + 1 - br)}${arc([x + 1 - br, y + 1], br)}H${coord(x + bl)}${arc([x, y + 1 - bl], bl)}` +
    `V${coord(y + tl)}${arc([x + tl, y], tl)}z`
  );
});
