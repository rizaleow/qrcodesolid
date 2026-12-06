import { isDev, type JSX } from '@solidjs/web';
import { createEffect, createMemo, createSignal, omit } from 'solid-js';
import { defaults, optionKeys, type QRCodeOptions } from '../core/options.ts';
import { createColorScheme } from '../primitives/createColorScheme.ts';
import { createPixelRatio } from '../primitives/createPixelRatio.ts';
import { createQRCode } from '../primitives/createQRCode.ts';
import { drawScene } from '../render/canvas.ts';
import { resolveColor } from '../render/color.ts';

export type QRCodeCanvasProps = QRCodeOptions & {
  /** Runs after each draw once the image, if any, has loaded or failed. */
  onReady?: (canvas: HTMLCanvasElement) => void;
  /**
   * Any value; a new value redraws the canvas. Use it when a class or attribute change
   * gives the colours new values, for example a `data-theme` switch.
   */
  repaint?: unknown;
} & Omit<JSX.CanvasHTMLAttributes<HTMLCanvasElement>, keyof QRCodeOptions | 'width' | 'height'>;

/** The load result, tagged with its src so a stale result never counts as settled. */
type Loaded = { src: string; image: HTMLImageElement | 'error' };

/**
 * Renders a QR code to a canvas sized for the device pixel ratio.
 * It redraws when `prefers-color-scheme` changes, since CSS colours may depend on it.
 */
export function QRCodeCanvas(props: QRCodeCanvasProps): JSX.Element {
  const rest = omit(props, ...optionKeys, 'onReady', 'repaint');
  const { scene } = createQRCode(props);
  const ratio = createPixelRatio();
  const scheme = createColorScheme();
  const src = createMemo(() => props.image?.src, { name: 'qr.imageSrc' });
  const crossOrigin = createMemo(() => props.image?.crossOrigin, { name: 'qr.crossOrigin' });
  const [loaded, setLoaded] = createSignal<Loaded>();
  let canvas!: HTMLCanvasElement;

  createEffect(
    () => [src(), crossOrigin()] as const,
    ([src, crossOrigin]) => {
      if (!src) return;
      const img = new Image();
      if (crossOrigin !== undefined) img.crossOrigin = crossOrigin;
      img.onload = () => setLoaded({ src, image: img });
      img.onerror = () => {
        setLoaded({ src, image: 'error' });
        if (isDev) console.warn(`[qrcodesolid] Failed to load image: ${src}`);
      };
      img.src = src;
      return () => {
        img.onload = img.onerror = null;
      };
    },
  );

  createEffect(
    () => {
      const result = loaded();
      return {
        scene: scene(),
        ratio: ratio(),
        // Read only to redraw: the canvas resolves CSS colours at draw time.
        scheme: scheme(),
        repaint: props.repaint,
        size: props.size ?? defaults.size,
        image: result && result.src === src() ? result.image : undefined,
        settled: !src() || result?.src === src(),
        onReady: props.onReady,
      };
    },
    {
      // A user effect logs compute errors; a throwing handler escalates them to <Errored>.
      error: (err) => {
        throw err;
      },
      effect: ({ scene, ratio, size, image, settled, onReady }) => {
        const height = (size * scene.height) / scene.width;
        canvas.width = Math.round(size * ratio);
        canvas.height = Math.round(height * ratio);
        canvas.style.width = `${size}px`;
        canvas.style.height = `${height}px`;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('[qrcodesolid] No 2D canvas context.');
        // Layers share colours, and each lookup adds a probe element to the page.
        const colors = new Map<string, string>();
        drawScene(ctx, scene, {
          scale: canvas.width / scene.width,
          image: image === 'error' ? undefined : image,
          resolveColor: (c) => {
            if (!colors.has(c)) colors.set(c, resolveColor(c, canvas));
            return colors.get(c)!;
          },
        });
        if (settled) onReady?.(canvas);
      },
    },
  );

  // Matches QRCodeSVG: a non-empty title wins, then the user's label; aria-labelledby drops the default.
  return (
    <canvas
      ref={canvas}
      role="img"
      id={props.id}
      {...rest}
      aria-label={
        props.title || props['aria-label'] || (props['aria-labelledby'] ? undefined : 'QR code')
      }
    />
  );
}
