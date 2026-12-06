import { Region, isDark, type QRMatrix } from './encode.ts';
import { layoutCaption, type CaptionShape } from './caption.ts';
import type { CrossOrigin, ImageOptions } from './options.ts';
import { logoBox, type LogoCells } from './logo.ts';
import { translatePath } from './path.ts';
import { placePaint, type Paint, type PlacedPaint } from './paint.ts';
import { getFinder } from '../shapes/finders.ts';
import type { FinderStyle, ModuleContext, Shape, ShapeInput } from '../shapes/types.ts';
import { coord } from '../shapes/types.ts';

export interface Layer {
  id: 'bg' | 'modules' | 'finder-outer' | 'finder-inner' | `frame-${string}`;
  d: string;
  fill: PlacedPaint;
  fillRule?: 'evenodd';
}
export interface SceneImage {
  href: string;
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  opacity: number;
  crossOrigin?: CrossOrigin;
}
export interface SceneText {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  fontWeight: string | number;
  fill: PlacedPaint;
}
/** Scene units are modules. `qr` is the code box, margin included. */
export interface Layout {
  width: number;
  height: number;
  qr: { x: number; y: number; size: number };
}
export type PaintKey = 'fg' | 'bg' | 'finder' | 'finderInner' | 'caption';
export interface Geometry extends Layout {
  paths: { id: Layer['id']; d: string; fillRule?: 'evenodd'; paint: PaintKey | Paint }[];
  image?: SceneImage;
  texts: (Omit<SceneText, 'fill'> & { paint: PaintKey | Paint })[];
  /** Scan or layout risks the caption and frames found. Dev builds log them. */
  warnings?: string[];
}
export interface Scene {
  width: number;
  height: number;
  layers: Layer[];
  image?: SceneImage;
  texts: SceneText[];
}
/** Wraps the layout. It may move `qr` and grow the size; it never resizes `qr`. */
export type FramePlugin = (layout: Layout) => {
  layout: Layout;
  paths: Geometry['paths'];
  texts: Geometry['texts'];
  warnings?: string[];
};
export interface Design {
  margin: number;
  modules: ShapeInput;
  finder: FinderStyle;
  image?: ImageOptions;
  caption?: CaptionShape;
  /** One frame, or a stack applied from the inside out: the last frame wraps the others. */
  frame?: FramePlugin | readonly FramePlugin[];
}
export interface Paints {
  fg: Paint;
  bg: Paint;
  finder?: Paint;
  finderInner?: Paint;
  /** Default fg. */
  caption?: Paint;
}

const toShape = (input: ShapeInput): Shape =>
  typeof input === 'function' ? { kind: 'module', draw: input } : input;

function drawModules(
  m: QRMatrix,
  shape: Shape,
  offset: { x: number; y: number },
  cut?: LogoCells,
): string {
  const excavated = (x: number, y: number) =>
    !!cut && x >= cut.x0 && x < cut.x1 && y >= cut.y0 && y < cut.y1;
  const include = (x: number, y: number) =>
    x >= 0 &&
    y >= 0 &&
    x < m.size &&
    y < m.size &&
    m.region[y * m.size + x] !== Region.Finder &&
    !excavated(x, y);
  if (shape.kind === 'layer') return shape.draw({ matrix: m, include, offset });
  const on = (x: number, y: number) => include(x, y) && isDark(m, x, y);
  let d = '';
  for (let y = 0; y < m.size; y++)
    for (let x = 0; x < m.size; x++) {
      if (!on(x, y)) continue;
      const neighbors = { n: on(x, y - 1), e: on(x + 1, y), s: on(x, y + 1), w: on(x - 1, y) };
      const alignment = m.region[y * m.size + x] === Region.Alignment;
      const context: ModuleContext = { x: x + offset.x, y: y + offset.y, neighbors, alignment };
      d += shape.draw(context);
    }
  return d;
}

type Framed = ReturnType<FramePlugin>;

/**
 * Applies the frames from the inside out. Each frame's paths and texts move with the code
 * when an outer frame moves it. Outer frames draw first, so inner ones paint over them.
 */
function applyFrames(content: Layout, frame: Design['frame']): Framed {
  const frames = typeof frame === 'function' ? [frame] : (frame ?? []);
  const results = frames.reduce<Framed[]>(
    (done, plugin) => [...done, plugin(done.at(-1)?.layout ?? content)],
    [],
  );
  const layout = results.at(-1)?.layout ?? content;
  const ids = new Set<string>();
  const paths: Geometry['paths'] = [];
  const texts: Geometry['texts'] = [];
  const warnings = results.flatMap((result) => result.warnings ?? []);
  for (const result of [...results].reverse()) {
    const [dx, dy] = [layout.qr.x - result.layout.qr.x, layout.qr.y - result.layout.qr.y];
    for (const path of result.paths) {
      // A frame used twice would repeat its ids, and the SVG gradient ids with them.
      let id = path.id;
      for (let n = 2; ids.has(id); n++) id = `${path.id}-${n}` as Layer['id'];
      ids.add(id);
      paths.push({ ...path, id, d: translatePath(path.d, dx, dy) });
    }
    texts.unshift(...result.texts.map((t) => ({ ...t, x: t.x + dx, y: t.y + dy })));
  }
  return { layout, paths, texts, warnings };
}

/**
 * Builds paint-free path data. Colour changes only need `paintScene`.
 * The layout composes code, then caption, then frames: the frames wrap the caption.
 * Layer order: frame layers, then `bg` over the code and caption, then modules and finders.
 * Texts follow every layer: the caption, then frame texts.
 */
export function buildGeometry(matrix: QRMatrix, design: Design): Geometry {
  const size = matrix.size + 2 * design.margin;
  const base: Layout = { width: size, height: size, qr: { x: 0, y: 0, size } };
  const captioned = design.caption
    ? layoutCaption(base, design.caption)
    : { layout: base, texts: [], warnings: [] };
  const content = captioned.layout;
  const framed = applyFrames(content, design.frame);
  const layout = framed.layout;
  // The frame moves the code; the bg and caption move with it.
  const [dx, dy] = [layout.qr.x - content.qr.x, layout.qr.y - content.qr.y];
  const offset = { x: layout.qr.x + design.margin, y: layout.qr.y + design.margin };
  const finder = getFinder(design.finder);
  const corners = matrix.finders.map(([x, y]) => [x + offset.x, y + offset.y] as const);
  const logo = design.image && logoBox(matrix, design.margin, design.image);
  const [w, h] = [coord(content.width), coord(content.height)];
  const geometry: Geometry = {
    ...layout,
    paths: [
      ...framed.paths,
      { id: 'bg', d: `M${coord(dx)} ${coord(dy)}h${w}v${h}h-${w}z`, paint: 'bg' },
      {
        id: 'modules',
        d: drawModules(matrix, toShape(design.modules), offset, logo?.cells),
        paint: 'fg',
      },
      {
        id: 'finder-outer',
        d: corners.map(([x, y]) => finder.outer(x, y)).join(''),
        fillRule: 'evenodd',
        paint: 'finder',
      },
      {
        id: 'finder-inner',
        d: corners.map(([x, y]) => finder.inner(x, y)).join(''),
        paint: 'finderInner',
      },
    ],
    texts: [...captioned.texts.map((t) => ({ ...t, x: t.x + dx, y: t.y + dy })), ...framed.texts],
  };
  const warnings = [...captioned.warnings, ...(framed.warnings ?? [])];
  if (warnings.length) geometry.warnings = warnings;
  if (logo) {
    const { cells: _cells, x, y, ...rest } = logo;
    geometry.image = { ...rest, x: x + layout.qr.x, y: y + layout.qr.y };
  }
  return geometry;
}

function pickPaint(key: PaintKey | Paint, paints: Paints): Paint {
  switch (key) {
    case 'fg':
    case 'bg':
      return paints[key];
    case 'finder':
      return paints.finder ?? paints.fg;
    case 'finderInner':
      return paints.finderInner ?? paints.finder ?? paints.fg;
    case 'caption':
      return paints.caption ?? paints.fg;
    default:
      return key;
  }
}

/** Places every paint over the qr box. Path strings are reused, not copied. */
export function paintScene(geometry: Geometry, paints: Paints): Scene {
  const place = (key: PaintKey | Paint) => placePaint(pickPaint(key, paints), geometry.qr);
  const layers: Layer[] = [];
  for (const { id, d, fillRule, paint } of geometry.paths) {
    const fill = place(paint);
    if (fill === 'transparent' || !d) continue;
    layers.push(fillRule ? { id, d, fill, fillRule } : { id, d, fill });
  }
  const texts = geometry.texts.map(({ paint, ...text }) => ({ ...text, fill: place(paint) }));
  const { width, height, image } = geometry;
  return image ? { width, height, layers, image, texts } : { width, height, layers, texts };
}
