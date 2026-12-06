import type { JSX } from '@solidjs/web';
import { createEffect, createMemo, createSignal, omit } from 'solid-js';
import { optionKeys, type QRCodeOptions } from '../core/options.ts';
import { ariaLabel, outputSize } from '../core/output.ts';
import { createColorScheme } from '../primitives/createColorScheme.ts';
import { createPixelRatio } from '../primitives/createPixelRatio.ts';
import { createQRCode } from '../primitives/createQRCode.ts';
import { drawScene } from '../render/canvas.ts';
import { resolveColor } from '../render/color.ts';
import { loadImage } from '../render/image.ts';

export type QRCodeCanvasProps = QRCodeOptions & {
  /** Runs after each draw once the image, if any, has loaded or failed. */
  onReady?: (canvas: HTMLCanvasElement) => void;
  /**
   * Any value; a new value redraws the canvas. Use it when a class or attribute change
   * gives the colours new values, for example a `data-theme` switch.
   */
  repaint?: unknown;
  /** Milliseconds before the logo load gives up. Default 10000. */
  imageTimeout?: number;
} & Omit<JSX.CanvasHTMLAttributes<HTMLCanvasElement>, keyof QRCodeOptions | 'width' | 'height'>;

/** The load result, tagged with its src so a stale result never counts as settled. */
type Loaded = { src: string; image: CanvasImageSource | 'error' };

/**
 * Renders a QR code to a canvas sized for the device pixel ratio.
 * It redraws when `prefers-color-scheme` changes, since CSS colours may depend on it.
 */
export function QRCodeCanvas(props: QRCodeCanvasProps): JSX.Element {
  const rest = omit(props, ...optionKeys, 'onReady', 'repaint', 'imageTimeout');
  const { scene } = createQRCode(props);
  const ratio = createPixelRatio();
  const scheme = createColorScheme();
  const src = createMemo(() => props.image?.src, { name: 'qr.imageSrc' });
  const crossOrigin = createMemo(() => props.image?.crossOrigin, { name: 'qr.crossOrigin' });
  const imageTimeout = createMemo(() => props.imageTimeout, { name: 'qr.imageTimeout' });
  const [loaded, setLoaded] = createSignal<Loaded>();
  let canvas!: HTMLCanvasElement;

  createEffect(
    () => [src(), crossOrigin(), imageTimeout()] as const,
    ([src, crossOrigin, timeout]) => {
      if (!src) return;
      const controller = new AbortController();
      void loadImage({ src, crossOrigin }, { timeout, signal: controller.signal }).then((image) => {
        if (!controller.signal.aborted) setLoaded({ src, image: image ?? 'error' });
      });
      return () => controller.abort();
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
        size: props.size,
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
        const output = outputSize(scene, size);
        canvas.width = Math.round(output.width * ratio);
        canvas.height = Math.round(output.height * ratio);
        canvas.style.width = `${output.width}px`;
        canvas.style.height = `${output.height}px`;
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

  return (
    <canvas ref={canvas} role="img" id={props.id} {...rest} aria-label={ariaLabel(props, true)} />
  );
}
