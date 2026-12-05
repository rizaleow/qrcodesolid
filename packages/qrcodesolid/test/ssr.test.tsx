import { renderToString } from '@solidjs/web';
import { expect, it } from 'vitest';
import { QRCodeSVG } from '../src/components/QRCodeSVG';

const tree = () => (
  <QRCodeSVG value="a" title="A" fg={{ type: 'linear', stops: ['#f00', '#00f'] }} />
);

it('renders to a string with stable ids', () => {
  const html = renderToString(tree);
  expect(html).toContain('<svg');
  expect(html).toContain('linearGradient');
  expect(renderToString(tree)).toBe(html);
});
