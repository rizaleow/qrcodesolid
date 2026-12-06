export { QRCode, type QRCodeProps } from './components/QRCode';
export { QRCodeCanvas, type QRCodeCanvasProps } from './components/QRCodeCanvas';
export { QRCodeSVG, type QRCodeSVGProps } from './components/QRCodeSVG';
export { createColorScheme, type ColorScheme } from './primitives/createColorScheme';
export { createPixelRatio } from './primitives/createPixelRatio';
export { createQRCode } from './primitives/createQRCode';
export { drawScene, type DrawOptions } from './render/canvas';
export { resolveSceneColors } from './render/color';
export { sceneToSVGString } from './render/svg-string';
export {
  copyToClipboard,
  download,
  toCanvas,
  toDataURL,
  toPNGBlob,
  toScene,
  toSVGString,
} from './export';
export {
  encode,
  isDark,
  QRCapacityError,
  Region,
  type EncodeOptions,
  type Level,
  type QRMatrix,
  type QRValue,
} from './core/encode';
export type { CaptionOptions, CrossOrigin, ImageOptions, QRCodeOptions } from './core/options';
export type { Gradient, Paint, GradientStop, PlacedPaint } from './core/paint';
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
} from './core/scene';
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
} from './shapes/types';
export { dots, diamond, rounded, square } from './shapes/modules';
export { horizontalBars, verticalBars } from './shapes/bars';
export { banner, border, card } from './shapes/frames';
export { finderInner, finderOuter, getFinder, type FinderParts } from './shapes/finders';
