import type { JSX } from '@solidjs/web';
import { Show, omit } from 'solid-js';
import { QRCodeCanvas, type QRCodeCanvasProps } from './QRCodeCanvas.tsx';
import { QRCodeSVG, type QRCodeSVGProps } from './QRCodeSVG.tsx';

export type QRCodeProps =
  | (QRCodeSVGProps & { renderAs?: 'svg' })
  | (QRCodeCanvasProps & { renderAs: 'canvas' });

/** Renders a QR code with the renderer that `renderAs` names. Default 'svg'. */
export function QRCode(props: QRCodeProps): JSX.Element {
  const rest = omit(props, 'renderAs');
  return (
    <Show when={props.renderAs === 'canvas'} fallback={<QRCodeSVG {...(rest as QRCodeSVGProps)} />}>
      <QRCodeCanvas {...(rest as QRCodeCanvasProps)} />
    </Show>
  );
}
