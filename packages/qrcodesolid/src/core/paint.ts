/** A colour spaced evenly, or an `[offset, color]` pair with offset 0 to 1. */
export type Stop = string | readonly [offset: number, color: string];
type Stops = readonly [Stop, Stop, ...Stop[]];
export type Gradient =
  | {
      type: 'linear';
      /** Degrees. 0 runs left to right. */
      rotate?: number;
      stops: Stops;
    }
  | { type: 'radial'; stops: Stops };
export type Paint = string | Gradient;

type PlacedStops = [number, string][];
export type ResolvedPaint =
  | string
  | { type: 'linear'; x1: number; y1: number; x2: number; y2: number; stops: PlacedStops }
  | { type: 'radial'; cx: number; cy: number; r: number; stops: PlacedStops };

/** Rounds to 4 decimals; `+ 0` turns -0 into 0. */
const round = (v: number) => Math.round(v * 1e4) / 1e4 + 0;

// Canvas `addColorStop` throws outside 0..1.
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function resolveStops(stops: Gradient['stops']): PlacedStops {
  // The tuple type guards TypeScript callers only.
  if (stops.length < 2)
    throw new RangeError(`A gradient needs at least 2 stops, got ${stops.length}.`);
  const last = stops.length - 1;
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
