import jsQR from 'jsqr';
import { createEffect, createSignal } from 'solid-js';
import { toCanvas, type QRCodeOptions } from 'qrcodesolid';

type Status = 'checking' | 'ok' | 'fail' | 'error';

const labels: Record<Status, string> = {
  checking: 'scanning…',
  ok: 'scans ✓ (jsQR)',
  fail: 'jsQR could not read — phone scanners may still work',
  error: 'scan check failed',
};

async function scan(options: QRCodeOptions): Promise<boolean> {
  const canvas = await toCanvas(options);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | null;
  if (!ctx) return false;
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const decoded = jsQR(data, width, height);
  // Segment values have no single string to compare with.
  return typeof options.value === 'string' ? decoded?.data === options.value : !!decoded;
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
        scan(options).then(
          (ok) => current && setStatus(ok ? 'ok' : 'fail'),
          (err) => {
            if (!current) return;
            console.error('[playground] scan check failed', err);
            setStatus('error');
          },
        );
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
