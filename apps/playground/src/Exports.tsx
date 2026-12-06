import { createSignal } from 'solid-js';
import { copyToClipboard, download, type QRCodeOptions } from 'qrcodesolid';

/** Download and copy buttons. Each takes a snapshot of the live options. */
export function Exports(props: { options: QRCodeOptions }) {
  const [message, setMessage] = createSignal('');
  const run = (label: string, task: (options: QRCodeOptions) => Promise<void>) => () =>
    task({ ...props.options }).then(
      () => setMessage(`${label} done`),
      (err: Error) => setMessage(`${label} failed: ${err.message}`),
    );
  return (
    <div class="exports">
      <button type="button" onClick={run('PNG', (o) => download(o, 'qrcode.png'))}>
        Download PNG
      </button>
      <button type="button" onClick={run('SVG', (o) => download(o, 'qrcode.svg'))}>
        Download SVG
      </button>
      <button type="button" onClick={run('Copy', copyToClipboard)}>
        Copy PNG
      </button>
      <span class="message">{message()}</span>
    </div>
  );
}
