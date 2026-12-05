import { isDark } from '../core/encode';
import { defineLayerShape, coord } from './types';

/** Square modules, merged into one subpath per horizontal run. */
export const square = defineLayerShape((m, include, offset) => {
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
