import '@testing-library/jest-dom/vitest';

// jsdom has no 2D context; return null so the canvas preview skips drawing quietly.
HTMLCanvasElement.prototype.getContext = (() =>
  null) as typeof HTMLCanvasElement.prototype.getContext;

// jsdom lacks matchMedia, which the canvas preview uses to follow the pixel ratio.
window.matchMedia ??= ((query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList) as typeof window.matchMedia;
