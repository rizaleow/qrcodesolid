import type { EncodeOptions, Level, QRValue } from './encode.ts';
import type { Paint } from './paint.ts';
import { toCaptionShape, type CaptionShape } from './caption.ts';
import type { Design, FramePlugin, Paints } from './scene.ts';
import { square } from '../shapes/modules.ts';
import type { FinderStyle, ShapeInput } from '../shapes/types.ts';

export type CrossOrigin = '' | 'anonymous' | 'use-credentials';

export interface ImageOptions {
  src: string;
  /** Fraction of the code width without margin. Default 0.2. */
  size?: number;
  /** Width over height. Default 1. */
  aspect?: number;
  /** In modules. Default 1. */
  padding?: number;
  /** 0 to 0.5 of the shorter side. Default 0. */
  radius?: number;
  /** Clears the modules under the image. Default true. */
  excavate?: boolean;
  opacity?: number;
  crossOrigin?: CrossOrigin;
}

export interface CaptionOptions {
  text: string;
  position?: 'top' | 'bottom';
  /** In modules. Default 2. */
  fontSize?: number;
  /** Default 'system-ui, sans-serif'. */
  fontFamily?: string;
  fontWeight?: string | number;
  /** Default fg. */
  color?: Paint;
}

/** The one options type shared by components, primitives and export. */
export interface QRCodeOptions {
  value: QRValue;
  size?: number;
  level?: Level;
  margin?: number;
  fg?: Paint;
  bg?: Paint;
  modules?: ShapeInput;
  finder?: FinderStyle;
  image?: ImageOptions;
  caption?: CaptionOptions;
  /** One frame, or a stack applied from the inside out: `[border(), banner()]` bands the border. */
  frame?: FramePlugin | readonly FramePlugin[];
  title?: string;
  id?: string;
  encoding?: Omit<EncodeOptions, 'level'>;
}

// `satisfies` fails the build when a key is added to QRCodeOptions but not here.
const optionKeySet = {
  value: true,
  size: true,
  level: true,
  margin: true,
  fg: true,
  bg: true,
  modules: true,
  finder: true,
  image: true,
  caption: true,
  frame: true,
  title: true,
  id: true,
  encoding: true,
} satisfies Record<keyof QRCodeOptions, true>;

/** The option props, which the components keep off the DOM element. */
export const optionKeys = Object.keys(optionKeySet) as (keyof QRCodeOptions)[];

export const defaults = {
  size: 128,
  margin: 4,
  fg: 'var(--qr-fg, #000)',
  bg: 'var(--qr-bg, #fff)',
} as const;

/** The finder shape without its colours. */
export const toFinderShape = (finder: FinderStyle = {}): FinderStyle => ({
  outer: finder.outer,
  inner: finder.inner,
});

/**
 * The paint-free part of the design, with defaults applied. Reads no colour field.
 * Pass `finder` and `caption` to keep it from reading the options that also hold colours.
 */
export function toGeometryDesign(
  options: QRCodeOptions,
  finder: FinderStyle = toFinderShape(options.finder),
  caption: CaptionShape | undefined = toCaptionShape(options.caption),
): Design {
  return {
    margin: options.margin ?? defaults.margin,
    modules: options.modules ?? square,
    finder,
    image: options.image,
    caption,
    frame: options.frame,
  };
}

/** The paints, with defaults applied. */
export function toPaints(options: QRCodeOptions): Paints {
  return {
    fg: options.fg ?? defaults.fg,
    bg: options.bg ?? defaults.bg,
    finder: options.finder?.color,
    finderInner: options.finder?.innerColor,
    caption: options.caption?.color,
  };
}

/** Splits options into the geometry design and the paints, with defaults applied. */
export function toDesign(options: QRCodeOptions): { design: Design; paints: Paints } {
  return { design: toGeometryDesign(options), paints: toPaints(options) };
}
