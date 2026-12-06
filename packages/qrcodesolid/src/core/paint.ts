/** A colour spaced evenly, or an `[offset, color]` pair with offset 0 to 1. */
export type GradientStop = string | readonly [offset: number, color: string];
type Stops = readonly GradientStop[];
export type Gradient =
  | {
      type: 'linear';
      /** Degrees. 0 runs left to right. */
      rotate?: number;
      stops: Stops;
    }
  | { type: 'radial'; stops: Stops };
export type Paint = string | Gradient;

type PlacedStops = readonly (readonly [number, string])[];
export type PlacedPaint =
  | string
  | {
      readonly type: 'linear';
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
      readonly stops: PlacedStops;
    }
  | {
      readonly type: 'radial';
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
      readonly stops: PlacedStops;
    };

/** Rounds to 4 decimals; `+ 0` turns -0 into 0. */
const round = (v: number) => Math.round(v * 1e4) / 1e4 + 0;

// Canvas `addColorStop` throws outside 0..1.
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function placeStops(stops: Gradient['stops']): [number, string][] {
  if (stops.length < 2)
    throw new RangeError(`A gradient needs at least 2 stops, got ${stops.length}.`);
  const last = stops.length - 1;
  return stops.map((s, i) => (typeof s === 'string' ? [round(i / last), s] : [clamp(s[0]), s[1]]));
}

/** Maps a paint to user-space gradient coordinates over `box`. */
export function placePaint(paint: Paint, box: { x: number; y: number; size: number }): PlacedPaint {
  if (typeof paint === 'string') return paint;
  const half = box.size / 2;
  const [cx, cy] = [box.x + half, box.y + half];
  const stops = placeStops(paint.stops);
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
