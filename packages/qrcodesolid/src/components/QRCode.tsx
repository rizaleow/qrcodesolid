import type { JSX } from '@solidjs/web';
import { omit } from 'solid-js';
import { QRCodeSVG, type QRCodeSVGProps } from './QRCodeSVG';

// Task 5 adds the canvas branch: `| (QRCodeCanvasProps & { renderAs: 'canvas' })`.
export type QRCodeProps = QRCodeSVGProps & { renderAs?: 'svg' };

/** Renders a QR code with the renderer that `renderAs` names. Default 'svg'. */
export function QRCode(props: QRCodeProps): JSX.Element {
  const rest = omit(props, 'renderAs');
  return <QRCodeSVG {...rest} />;
}
