import { createMemo, createStore } from 'solid-js';
import {
  banner,
  border,
  card,
  diamond,
  dots,
  horizontalBars,
  rounded,
  square,
  verticalBars,
  type FinderInnerName,
  type FinderOuterName,
  type Gradient,
  type Paint,
  type Level,
  type QRCodeOptions,
} from 'qrcodesolid';

export const moduleShapes = { square, dots, rounded, diamond, verticalBars, horizontalBars };
export const outerNames: FinderOuterName[] = ['square', 'rounded', 'circle'];
export const innerNames: FinderInnerName[] = ['square', 'rounded', 'dot', 'diamond'];
export const frameNames = ['none', 'border', 'card', 'banner'] as const;
export const levels: Level[] = ['L', 'M', 'Q', 'H'];

export interface EditorState {
  value: string;
  size: number;
  level: Level;
  margin: number;
  fg: string;
  bg: string;
  useGradient: boolean;
  gradient: { type: Gradient['type']; rotate: number; stops: string[] };
  modules: keyof typeof moduleShapes;
  outer: FinderOuterName;
  inner: FinderInnerName;
  logo?: string;
  caption: string;
  frame: (typeof frameNames)[number];
  bannerText: string;
  renderAs: 'svg' | 'canvas';
}

export const initialState = (): EditorState => ({
  value: 'https://github.com/solidjs/solid',
  size: 256,
  level: 'M',
  margin: 4,
  fg: '#111111',
  bg: '#ffffff',
  useGradient: false,
  gradient: { type: 'linear', rotate: 45, stops: ['#2c4f7c', '#446b9e'] },
  modules: 'square',
  outer: 'square',
  inner: 'square',
  caption: '',
  frame: 'none',
  bannerText: 'SCAN ME',
  renderAs: 'canvas',
});

/** The editor store and the `QRCodeOptions` it describes, as a live getter object. */
export function createEditor() {
  const [state, setState] = createStore(initialState());
  const fg = createMemo((): Paint => {
    if (!state.useGradient) return state.fg;
    const { type, rotate } = state.gradient;
    // The stop controls keep at least 2 stops; the defaults only satisfy the tuple type.
    const [first = state.fg, second = first, ...rest] = state.gradient.stops;
    const stops: Gradient['stops'] = [first, second, ...rest];
    return type === 'radial' ? { type, stops } : { type, rotate, stops };
  });
  const finder = createMemo(() => ({ outer: state.outer, inner: state.inner }));
  const image = createMemo(() => (state.logo ? { src: state.logo, size: 0.22 } : undefined));
  const caption = createMemo(() => (state.caption ? { text: state.caption } : undefined));
  const frame = createMemo(() => {
    if (state.frame === 'border') return border({ radius: 1 });
    if (state.frame === 'card') return card({ color: '#f1f3f5' });
    if (state.frame === 'banner') return banner({ text: state.bannerText });
    return undefined;
  });
  const options: QRCodeOptions = {
    get value() {
      return state.value;
    },
    get size() {
      return state.size;
    },
    get level() {
      return state.level;
    },
    get margin() {
      return state.margin;
    },
    get fg() {
      return fg();
    },
    get bg() {
      return state.bg;
    },
    get modules() {
      return moduleShapes[state.modules];
    },
    get finder() {
      return finder();
    },
    get image() {
      return image();
    },
    get caption() {
      return caption();
    },
    get frame() {
      return frame();
    },
    get title() {
      return state.value;
    },
  };
  return { state, setState, options };
}

export type Editor = ReturnType<typeof createEditor>;
