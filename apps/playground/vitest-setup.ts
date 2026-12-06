import '@testing-library/jest-dom/vitest';

// jsdom has no 2D context or Path2D: a no-op context lets the canvas preview draw nothing.
const noop: unknown = new Proxy(() => noop, { get: () => noop });
HTMLCanvasElement.prototype.getContext = (() =>
  noop) as unknown as typeof HTMLCanvasElement.prototype.getContext;
globalThis.Path2D ??= class {} as typeof Path2D;

// jsdom lacks matchMedia, which the canvas preview uses to follow the pixel ratio.
window.matchMedia ??= ((query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList) as typeof window.matchMedia;
