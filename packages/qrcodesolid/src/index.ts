export { QRCode, type QRCodeProps } from './components/QRCode.tsx';
export { QRCodeCanvas, type QRCodeCanvasProps } from './components/QRCodeCanvas.tsx';
export { QRCodeSVG, type QRCodeSVGProps } from './components/QRCodeSVG.tsx';
export { createColorScheme, type ColorScheme } from './primitives/createColorScheme.ts';
export { createPixelRatio } from './primitives/createPixelRatio.ts';
export { createQRCode } from './primitives/createQRCode.ts';
export { drawScene, type DrawOptions } from './render/canvas.ts';
export { resolveSceneColors } from './render/color.ts';
export { sceneToSVGString } from './render/svg-string.ts';
export {
  copyToClipboard,
  download,
  toCanvas,
  toDataURL,
  toPNGBlob,
  toScene,
  toSVGString,
} from './export/index.ts';
export {
  encode,
  isDark,
  QRCapacityError,
  Region,
  type EncodeOptions,
  type Level,
  type QRMatrix,
  type QRValue,
} from './core/encode.ts';
export type { CaptionOptions, CrossOrigin, ImageOptions, QRCodeOptions } from './core/options.ts';
export type { Gradient, Paint, GradientStop, PlacedPaint } from './core/paint.ts';
export type {
  Design,
  FramePlugin,
  Geometry,
  Layer,
  Layout,
  PaintKey,
  Paints,
  Scene,
  SceneImage,
  SceneText,
} from './core/scene.ts';
export {
  defineLayerShape,
  defineModuleShape,
  type FinderInnerName,
  type FinderOuterName,
  type FinderPart,
  type FinderStyle,
  type LayerContext,
  type ModuleContext,
  type Shape,
  type ShapeInput,
} from './shapes/types.ts';
export { dots, diamond, rounded, square } from './shapes/modules.ts';
export { horizontalBars, verticalBars } from './shapes/bars.ts';
export { banner, border, card } from './shapes/frames.ts';
export { finderInner, finderOuter, getFinder, type FinderParts } from './shapes/finders.ts';
