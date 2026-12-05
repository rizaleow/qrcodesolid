export interface Gradient {
  type: 'linear' | 'radial';
  /** Degrees, linear only. 0 runs left to right. */
  rotate?: number;
  stops: readonly (string | readonly [number, string])[];
}
export type Paint = string | Gradient;

type Stops = [number, string][];
export type ResolvedPaint =
  | string
  | { type: 'linear'; x1: number; y1: number; x2: number; y2: number; stops: Stops }
  | { type: 'radial'; cx: number; cy: number; r: number; stops: Stops };

/** Rounds to 4 decimals; `+ 0` turns -0 into 0. */
const round = (v: number) => Math.round(v * 1e4) / 1e4 + 0;

// Canvas `addColorStop` throws outside 0..1.
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function resolveStops(stops: Gradient['stops']): Stops {
  const last = Math.max(stops.length - 1, 1);
  return stops.map((s, i) => (typeof s === 'string' ? [round(i / last), s] : [clamp(s[0]), s[1]]));
}

/** Maps a paint to user-space gradient coordinates over `box`. */
export function resolvePaint(
  paint: Paint,
  box: { x: number; y: number; size: number },
): ResolvedPaint {
  if (typeof paint === 'string') return paint;
  const half = box.size / 2;
  const [cx, cy] = [box.x + half, box.y + half];
  const stops = resolveStops(paint.stops);
  if (paint.type === 'radial') return { type: 'radial', cx, cy, r: half, stops };
  const angle = ((paint.rotate ?? 0) * Math.PI) / 180;
  const [dx, dy] = [Math.cos(angle) * half, Math.sin(angle) * half];
  return {
    type: 'linear',
    x1: round(cx - dx),
    y1: round(cy - dy),
    x2: round(cx + dx),
    y2: round(cy + dy),
    stops,
  };
}
