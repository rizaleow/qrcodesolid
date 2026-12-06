import jsQR from 'jsqr';
import { createEffect, createSignal } from 'solid-js';
import { toCanvas, type QRCodeOptions } from 'qrcodesolid';

type Status = 'checking' | 'ok' | 'fail';

const labels: Record<Status, string> = {
  checking: 'scanning…',
  ok: 'scans ✓ (jsQR)',
  fail: 'jsQR could not read — phone scanners may still work',
};

async function scan(options: QRCodeOptions): Promise<boolean> {
  const canvas = await toCanvas(options);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | null;
  if (!ctx) return false;
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data, width, height)?.data === options.value;
}

/** Rasterises the options through `toCanvas` and decodes them with jsQR, debounced. */
export function ScanBadge(props: { options: QRCodeOptions }) {
  const [status, setStatus] = createSignal<Status>('checking');
  createEffect(
    () => ({ ...props.options }),
    (options) => {
      let current = true;
      const timer = setTimeout(() => {
        setStatus('checking');
        scan(options)
          .catch(() => false)
          .then((ok) => current && setStatus(ok ? 'ok' : 'fail'));
      }, 150);
      return () => {
        current = false;
        clearTimeout(timer);
      };
    },
  );
  return (
    <p class={['badge', status()]} role="status">
      {labels[status()]}
    </p>
  );
}
