import { renderToString } from '@solidjs/web';
import { expect, it } from 'vitest';
import { QRCode } from '../src/components/QRCode';
import { QRCodeCanvas } from '../src/components/QRCodeCanvas';
import { QRCodeSVG } from '../src/components/QRCodeSVG';
import { encode } from '../src/core/encode';
import { toDesign, type QRCodeOptions } from '../src/core/options';
import { buildGeometry, paintScene } from '../src/core/scene';
import { sceneToSVGString } from '../src/render/svg-string';
import { banner, card } from '../src/shapes/frames';

const options: QRCodeOptions = {
  value: 'a',
  title: 'A',
  fg: { type: 'linear', stops: ['#f00', '#00f'] },
  finder: { outer: 'rounded', color: { type: 'radial', stops: ['#0f0', '#000'] } },
};

it('renders to a string with stable ids that start with a letter', () => {
  const tree = () => <QRCodeSVG {...options} />;
  const html = renderToString(tree);
  expect(html).toContain('<svg');
  expect(html).toMatch(/<linearGradient id="qr-/);
  expect(renderToString(tree)).toBe(html);
});

it('renders the canvas components to a string', () => {
  expect(renderToString(() => <QRCodeCanvas value="x" />)).toContain('<canvas');
  expect(renderToString(() => <QRCode renderAs="canvas" value="x" />)).toContain('<canvas');
});

/** Removes what differs on purpose: hydration markers, a11y wiring, ids, and tag closing style. */
const normalise = (svg: string) =>
  svg
    .replace(/<!--[^>]*-->/g, '')
    .replace(/ data-hk="[^"]*"/g, '')
    .replace(/ (role|aria-labelledby)="[^"]*"/g, '')
    .replace(/<svg([^>]*?) id="[^"]*"/, '<svg$1')
    .replace(/<title id="[^"]*">/, '<title>')
    .replace(/<(\w+)([^<>]*?)\/>/g, '<$1$2></$1>');

const withImage: QRCodeOptions = {
  ...options,
  image: { src: 'logo.png', radius: 0.25, crossOrigin: 'anonymous' },
  // Version 1 has no room for a logo.
  encoding: { minVersion: 3 },
};

const withFrame: QRCodeOptions = {
  ...options,
  caption: { text: 'Hi & bye', color: { type: 'linear', stops: ['#f00', '#00f'] } },
  frame: card(),
};
const withBanner: QRCodeOptions = {
  ...options,
  caption: { text: 'Top', position: 'top' },
  frame: banner({ text: 'Scan me' }),
};

for (const [name, o] of [
  ['plain', options],
  ['with an image', withImage],
  ['with a caption and card', withFrame],
  ['with a caption and banner', withBanner],
] as const)
  it(`matches sceneToSVGString markup ${name}`, () => {
    const { design, paints } = toDesign(o);
    const scene = paintScene(
      buildGeometry(encode('a', { ...o.encoding, level: 'Q' }), design),
      paints,
    );
    const expected = sceneToSVGString(scene, { size: 128, idPrefix: 'p', title: 'A' });
    const html = renderToString(() => <QRCodeSVG {...o} level="Q" id="p" />);
    expect(normalise(html)).toBe(normalise(expected));
    if (o.image) expect(html).toMatch(/<defs>.*<clipPath.*<\/defs><path/);
    if (o.caption) expect(html).toContain('<text');
  });
