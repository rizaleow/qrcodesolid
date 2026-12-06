# qrcodesolid

[![npm](https://img.shields.io/npm/v/qrcodesolid)](https://www.npmjs.com/package/qrcodesolid)
[![bundle size](https://img.shields.io/bundlephobia/minzip/qrcodesolid)](https://bundlephobia.com/package/qrcodesolid)
[![license](https://img.shields.io/npm/l/qrcodesolid)](./LICENSE)

[Live playground](https://rizaleow.github.io/qrcodesolid/) · [llms.txt](https://rizaleow.github.io/qrcodesolid/llms.txt)

QR code components for [Solid 2](https://v2.solidjs.com). SVG and canvas renderers with the same
output, custom module and finder shapes, gradients, a logo with a scan guard, captions, frames,
headless export functions and payload helpers.

- Zero runtime dependencies. Peers: `solid-js` and `@solidjs/web` 2.
- ESM only, `sideEffects: false`, SSR-safe.
- About 10 KB gzip for `QRCodeSVG`, 11 KB for both renderers, 1.4 KB for `qrcodesolid/payload`
  (minified, peers excluded).

## Install

```sh
bun add qrcodesolid
```

## Quick start

```tsx
import { QRCode } from 'qrcodesolid';

function Share() {
  return <QRCode value="https://solidjs.com" size={192} title="Solid website" />;
}
```

`QRCode` renders SVG by default. Set `renderAs="canvas"` for a canvas, or import the renderer you
need: `QRCodeSVG` or `QRCodeCanvas`. Importing one renderer keeps the other out of your bundle.

Pass values, not accessors, as props. Props stay reactive:

```tsx
import { createSignal } from 'solid-js';
import { QRCodeSVG } from 'qrcodesolid';

function Live() {
  const [url, setUrl] = createSignal('https://solidjs.com');
  return (
    <>
      <input value={url()} onInput={(e) => setUrl(e.currentTarget.value)} />
      <QRCodeSVG value={url()} />
    </>
  );
}
```

A colour change repaints only. A shape change rebuilds paths only. Only `value`, `level`,
`encoding` or adding or removing `image` re-encodes.

## Props

`QRCode`, `QRCodeSVG`, `QRCodeCanvas`, `createQRCode` and the export functions share one options
type, `QRCodeOptions`.

| Prop           | Type                                               | Default                        | Notes                                                                 |
| -------------- | -------------------------------------------------- | ------------------------------ | --------------------------------------------------------------------- |
| `value`        | `string \| string[]`                               | required                       | Array items encode in order, each in its own mode.                    |
| `size`         | `number`                                           | `128`                          | CSS pixels.                                                           |
| `level`        | `'L' \| 'M' \| 'Q' \| 'H'`                         | `'M'`, `'Q'` with an `image`   | Error correction.                                                     |
| `margin`       | `number`                                           | `4`                            | Quiet zone in modules. The QR spec asks for 4.                        |
| `fg`           | `Paint`                                            | `'var(--qr-fg, #000)'`         | A colour or a `Gradient`.                                             |
| `bg`           | `Paint`                                            | `'var(--qr-bg, #fff)'`         | `'transparent'` draws no background.                                  |
| `modules`      | `ShapeInput`                                       | `square`                       | See [Shapes](#shapes).                                                |
| `finder`       | `{ outer?, inner?, color?, innerColor? }`          | square parts, `fg` colour      | `innerColor` defaults to `color`.                                     |
| `image`        | `ImageOptions`                                     | none                           | See [Logo](#logo-and-scan-guard).                                     |
| `caption`      | `CaptionOptions`                                   | none                           | See [Caption and frames](#caption-and-frames).                        |
| `frame`        | `FramePlugin \| FramePlugin[]`                     | none                           | `border()`, `card()`, `banner()`, your own, or a stack of them.       |
| `title`        | `string`                                           | none                           | Accessible name. Without it, `role="img"` has no name.                |
| `id`           | `string`                                           | none                           | Sets the element id and the gradient and clip id prefix.              |
| `encoding`     | `{ minVersion?, maxVersion?, mask?, boostLevel? }` | `minVersion` 2 with an `image` | Passed to the encoder. `mask` -1 picks the best mask, 0-7 forces one. |
| `renderAs`     | `'svg' \| 'canvas'`                                | `'svg'`                        | `QRCode` only.                                                        |
| `onReady`      | `(canvas: HTMLCanvasElement) => void`              | none                           | Canvas only. Runs after a draw, once the image has loaded or failed.  |
| `repaint`      | any value                                          | none                           | Canvas only. A new value redraws the canvas. See [Theming](#theming). |
| `imageTimeout` | `number`                                           | `10000`                        | Canvas only. Milliseconds before the logo load gives up.              |

Other attributes, such as `class`, `style` and event handlers, pass through to the `<svg>` or
`<canvas>`.

Data that does not fit throws a `QRCapacityError` (with `version`, `level` and `dataLength`).
Catch it with `<Errored>`.

### Theming

The default colours read the CSS custom properties `--qr-fg` and `--qr-bg`, so a theme can set
them without props. `currentColor` also works.

```css
.dark {
  --qr-fg: #e5e7eb;
  --qr-bg: #111827;
}
```

`QRCodeSVG` keeps `var()` in its markup, so a CSS-only theme change applies at once. The canvas
resolves colours when it draws. It redraws by itself when `prefers-color-scheme` changes. For a
theme that a class or attribute switches, pass the theme as `repaint`: a new value redraws it.

```tsx
import { QRCodeCanvas } from 'qrcodesolid';
import { createSignal } from 'solid-js';

function ThemedCanvas() {
  const [theme, setTheme] = createSignal('light');
  return (
    <div data-theme={theme()}>
      <button onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>Theme</button>
      <QRCodeCanvas value="https://solidjs.com" repaint={theme()} />
    </div>
  );
}
```

`createColorScheme()` returns the `prefers-color-scheme` accessor the canvas uses: `'light'` or
`'dark'`, and `'light'` on the server.

## Shapes

```tsx
import { QRCodeSVG, dots } from 'qrcodesolid';

function Styled() {
  return (
    <QRCodeSVG
      value="https://solidjs.com"
      modules={dots}
      finder={{ outer: 'rounded', inner: 'dot', color: '#6d28d9' }}
    />
  );
}
```

| Kind         | Presets                                                                  |
| ------------ | ------------------------------------------------------------------------ |
| Modules      | `square`, `dots`, `rounded`, `diamond`, `verticalBars`, `horizontalBars` |
| Finder outer | `'square'`, `'rounded'`, `'circle'`                                      |
| Finder inner | `'square'`, `'rounded'`, `'dot'`, `'diamond'`                            |

Our tests decode every module preset with every finder pair at every level with ZXing. The
weaker jsQR decoder is tested on every module preset with the default finder only. Test your own
design with the scanners your users have before you print it.

`dots`, `diamond` and the bar shapes draw the alignment pattern solid, so scanners can find it.

### Custom shapes

A module shape draws one dark cell. It gets the cell's top-left corner in scene units (1 unit = 1
module), its four neighbours, and an `alignment` flag. It returns SVG path data.

```tsx
import { QRCodeSVG, defineModuleShape } from 'qrcodesolid';

const plus = defineModuleShape(({ x, y, alignment }) =>
  alignment
    ? `M${x} ${y}h1v1h-1z`
    : `M${x + 0.3} ${y}h0.4v0.3h0.3v0.4h-0.3v0.3h-0.4v-0.3h-0.3v-0.4h0.3z`,
);

function Plus() {
  return <QRCodeSVG value="plus" modules={plus} />;
}
```

A plain function also works: `modules={({ x, y }) => ...}`.

A layer shape draws the whole module layer at once, for example to merge runs of cells. It gets
one `LayerContext` object: the `matrix`, an `include(x, y)` test (false for finders and the logo
area) and the `offset` of matrix cell (0, 0) in scene units.

```tsx
import { QRCodeSVG, defineLayerShape } from 'qrcodesolid';

const blocks = defineLayerShape(({ matrix, include, offset }) => {
  let d = '';
  for (let y = 0; y < matrix.size; y++)
    for (let x = 0; x < matrix.size; x++)
      if (include(x, y) && matrix.dark[y * matrix.size + x])
        d += `M${x + offset.x} ${y + offset.y}h1v1h-1z`;
  return d;
});

function Blocks() {
  return <QRCodeSVG value="blocks" modules={blocks} />;
}
```

A finder part is a function `(x, y) => pathData`, where `(x, y)` is the top-left corner of the 7×7
pattern. The outer part fills with `evenodd`, so draw the ring as an outline plus a hole.

```tsx
import { QRCodeSVG } from 'qrcodesolid';

function Finder() {
  return (
    <QRCodeSVG
      value="finder"
      finder={{ outer: (x, y) => `M${x} ${y}h7v7h-7z M${x + 1} ${y + 1}h5v5h-5z`, inner: 'dot' }}
    />
  );
}
```

`getFinder(style)` returns the `FinderParts` (`{ outer, inner }`) for a `FinderStyle`. A `Layer.fill` is a
`PlacedPaint`: a colour or a gradient with absolute coordinates.

Keep shapes inside their cell and keep enough contrast. Decode a custom shape before you ship it.

## Gradients

A `Paint` is a CSS colour or a `Gradient`: `{ type: 'linear', rotate?, stops }` or
`{ type: 'radial', stops }`. Stops (`GradientStop`) are colours, spread evenly, or
`[offset, colour]` pairs; a gradient needs at least two stops, checked at runtime. `rotate` is in degrees; 0 runs left to
right.

```tsx
import { QRCodeSVG } from 'qrcodesolid';

function Gradients() {
  return (
    <QRCodeSVG
      value="https://solidjs.com"
      fg={{ type: 'linear', rotate: 45, stops: ['#6d28d9', '#db2777'] }}
      finder={{
        color: {
          type: 'radial',
          stops: [
            [0, '#db2777'],
            [1, '#6d28d9'],
          ],
        },
      }}
    />
  );
}
```

Every gradient spans the QR box (the code plus its margin), in SVG and on canvas alike. This holds
for frame and caption paints too: they do not get their own box.

## Logo and scan guard

```tsx
import { QRCodeSVG } from 'qrcodesolid';

function Logo() {
  return (
    <QRCodeSVG
      value="https://solidjs.com/docs/getting-started"
      image={{ src: '/logo.svg', size: 0.22, padding: 1, radius: 0.25 }}
    />
  );
}
```

| `image` field | Default  | Notes                                                        |
| ------------- | -------- | ------------------------------------------------------------ |
| `src`         | required |                                                              |
| `size`        | `0.2`    | Width as a fraction of the code width, margin excluded.      |
| `aspect`      | `1`      | Width over height.                                           |
| `padding`     | `1`      | Clear modules around the image.                              |
| `radius`      | `0`      | Corner radius, 0 to 0.5 of the shorter side.                 |
| `excavate`    | `true`   | Removes the modules under the image.                         |
| `opacity`     | `1`      |                                                              |
| `crossOrigin` | none     | A `CrossOrigin`: `''`, `'anonymous'` or `'use-credentials'`. |

The image keeps its aspect ratio inside its box. A logo hides modules, so the library guards the
scan:

- With an image and no `level`, the level is `Q`.
- With an image and no `encoding.minVersion`, the version is at least 2 (capped by `maxVersion`).
  Version 1 has no room for a logo.
- The logo box (image plus padding) may cover only a set share of the modules for its level, and
  only data cells (and the centre alignment pattern from version 7). A short value gives a small code, so its logo shrinks, or is dropped if it would
  be under 2 modules wide. Raise `encoding.minVersion` to keep a larger logo.
- Level `L` is not recommended with a logo: its budget fits a tiny logo at best.

In development builds the library warns in the console when it reduces or drops a logo, when
solid `fg` and `bg` have a contrast under 3:1, when `fg` is lighter than `bg`, when `margin` is
under 2, or when the caption is still wider than the code at the minimum font size. The colour
checks read opaque `#hex`, `rgb()`, `hsl()` and CSS named colours, and skip `var()` and gradients.
The caption width is an estimate. Production builds skip these checks. The colour parser and its
named-colour table load through the `#color-parse` import, which resolves to an empty stand-in
unless your bundler sets the `development` condition, so they stay out of production bundles.

## Caption and frames

```tsx
import { QRCodeSVG, banner, border, card } from 'qrcodesolid';

function Framed() {
  return (
    <>
      <QRCodeSVG value="caption" caption={{ text: 'solidjs.com', position: 'bottom' }} />
      <QRCodeSVG value="border" frame={border({ width: 1, radius: 2 })} />
      <QRCodeSVG value="card" frame={card({ padding: 2, color: '#f3f4f6' })} />
      <QRCodeSVG value="banner" frame={banner({ text: 'Scan me', color: '#6d28d9' })} />
      <QRCodeSVG value="stack" frame={[border(), banner({ text: 'Scan me' })]} />
    </>
  );
}
```

- `caption`: `{ text, position?: 'top' | 'bottom', fontSize?: 2, fontFamily?, fontWeight?, color? }`.
  `fontSize` is in modules. `color` defaults to `fg`. The caption sits outside the quiet zone.
  Text that looks wider than the code with its margin shrinks to fit, down to 1 module, and its
  band shrinks with it. `banner` text does the same. The width is an estimate.
- `border({ width?: 1, radius?: 0, color?: fg })`, `card({ padding?: 2, radius?: 2, color?: '#fff' })`,
  `banner({ text, position?: 'bottom', color?: '#000', textColor?: '#fff', fontSize?: 2 })`.
- The frame wraps the caption. `size` sets the width; a caption or banner makes the code taller.
- `frame` also takes an array, applied from the inside out. `[border(), banner({ text: 'Scan me' })]`
  draws the border first, and the banner wraps it. Inner frames move with the code.

A frame is a `FramePlugin`: a function from the inner layout to a new layout plus paths and texts.
A path's `paint` is a `Paint` or a `PaintKey` (`'fg'`, `'bg'`, `'finder'`, `'finderInner'`,
`'caption'`), which follows the matching prop.

```tsx
import { QRCodeSVG, type FramePlugin, type PaintKey } from 'qrcodesolid';

const outline =
  (paint: PaintKey = 'fg'): FramePlugin =>
  (inner) => {
    const layout = {
      width: inner.width + 2,
      height: inner.height + 2,
      qr: { ...inner.qr, x: inner.qr.x + 1, y: inner.qr.y + 1 },
    };
    const [w, h] = [layout.width, layout.height];
    const d = `M0 0h${w}v${h}h-${w}z M1 1h${w - 2}v${h - 2}h-${w - 2}z`;
    return { layout, paths: [{ id: 'frame-outline', d, fillRule: 'evenodd', paint }], texts: [] };
  };

function Outlined() {
  return <QRCodeSVG value="outline" frame={outline()} />;
}
```

A frame may move `qr` and grow the layout. It must not resize `qr`.

## Accessibility

Both renderers set `role="img"` and name the code the same way. Give every code a `title` that
says where it leads: the SVG gets a `<title>` with `aria-labelledby`, and the canvas gets
`aria-label`. A `title` takes precedence over your own `aria-label`. Your own `aria-labelledby`
outranks both, and with it neither renderer sets a default label. An empty `title` counts as no
title. With none of these, the accessible name is `QR code`.

## Export

Headless functions take the same options and need no mounted component.

```ts
import { copyToClipboard, download, toDataURL, toPNGBlob, toSVGString } from 'qrcodesolid';

const options = { value: 'https://solidjs.com', size: 512 };

const svg = toSVGString(options); // keeps var() colours
const file = toSVGString({ ...options, resolveColors: true }); // standalone colours
const png = await toPNGBlob({ ...options, scale: 2 });
const url = await toDataURL(options, 'image/svg+xml');
await download(options, 'qrcode.svg');
await copyToClipboard(options);
```

| Function                       | Returns                          | Runs in                    |
| ------------------------------ | -------------------------------- | -------------------------- |
| `toSVGString(options)`         | SVG document string              | anywhere, Node included    |
| `toScene(options)`             | the `Scene` the renderers draw   | anywhere                   |
| `toCanvas(options, canvas?)`   | a canvas (OffscreenCanvas first) | browser or worker          |
| `toPNGBlob(options)`           | PNG `Blob`                       | browser or worker          |
| `toDataURL(options, type?)`    | PNG or SVG data URL              | browser or worker          |
| `download(options, filename?)` | saves a file; `.svg` saves SVG   | browser                    |
| `copyToClipboard(options)`     | copies a PNG                     | browser, in a user gesture |

`toCanvas` and `toPNGBlob` also take `scale` (pixels per CSS pixel, default 1).

Colours:

- `toSVGString` keeps `var()` and `currentColor`, for inline SVG that follows page CSS. Pass
  `resolveColors: true` to replace them.
- PNG output, data URLs and downloaded SVG files have no page CSS, so they resolve colours to the
  `var()` fallback. `currentColor` becomes `#000`. Pass `element` to resolve them against that
  element instead, as `QRCodeCanvas` does.

Logos:

- A downloaded or data-URL SVG fetches the logo and embeds it as a data URL, so the file stands
  alone. The fetch uses CORS and follows `crossOrigin`. If it fails, the SVG keeps the logo URL
  and the console shows a warning. `toSVGString` stays synchronous and keeps the URL.
- In the DOM, a cross-origin logo without CORS taints the canvas. Then `toPNGBlob` rejects with a
  `SecurityError`, and so do the PNG paths of `toDataURL`, `download` and `copyToClipboard`. Serve
  the logo with CORS and set `crossOrigin: 'anonymous'`, or use a same-origin URL.
- In a worker, the logo loads with `fetch` in CORS mode. If that fails, the code draws without the
  logo.
- A logo load gives up after `imageTimeout` milliseconds (default 10000), in the DOM and in a
  fetch. `QRCodeCanvas` takes `imageTimeout` too. A logo fetch is rejected when it is larger than `imageMaxBytes` (default 2 MB, checked by
  `Content-Length` and while the body streams). `imageMaxBytes` does not apply to the DOM raster
  path, because the browser loads the image itself. Every export function takes both options.
- The export functions warn about a failed logo in production builds too, since a missing logo is
  otherwise silent. `QRCodeCanvas` and `QRCodeSVG` warn in dev builds only. Each warning gives the
  reason, such as the timeout or the size limit.

## Payloads

`qrcodesolid/payload` builds the strings that phone scanners act on, with correct escaping.

```ts
import { event, geo, mailto, mecard, sms, tel, vcard, wifi } from 'qrcodesolid/payload';

wifi({ ssid: 'Home', password: 'p;ss', auth: 'WPA' }); // WIFI:T:WPA;S:Home;P:p\;ss;;
vcard({ name: { first: 'Ada', last: 'Lovelace' }, email: 'ada@example.com' });
mecard({ name: 'Ada Lovelace', phone: '+15551234567' });
mailto({ to: 'hi@example.com', subject: 'Hello' });
sms({ to: '+15551234567', body: 'Hi' });
tel('+1 (555) 123-4567'); // tel:+15551234567
geo({ lat: 51.5, lng: -0.12 });
event({ title: 'Launch', start: new Date('2027-01-01T10:00:00Z') });
```

## Headless rendering

`createQRCode(options)` returns accessors for the `matrix`, `geometry` and `scene`, for your own
renderer. Pass it the props object, not a snapshot, so it stays reactive.

```tsx
import { createQRCode, type QRCodeOptions } from 'qrcodesolid';

function ModuleCount(props: QRCodeOptions) {
  const { matrix } = createQRCode(props);
  return (
    <p>
      Version {matrix().version}, {matrix().size}×{matrix().size} modules
    </p>
  );
}
```

`encode(value, options)` returns the raw `QRMatrix` without Solid. Its `level` defaults to `'L'`, not the
components' `'M'`. `drawScene(ctx, scene, options)`
draws a scene on any 2D context.
`sceneToSVGString(scene, { size, idPrefix, title? })` writes a scene as an SVG document, and
`resolveSceneColors(scene, element?)` replaces its `var()` and `currentColor` paints with plain
colours.

## SSR

- `QRCodeSVG` renders on the server. Its ids come from `createUniqueId`, so they match on hydration.
- `QRCodeCanvas` renders an empty `<canvas>` on the server and draws in the browser.
- The `solid` export condition ships JSX source, so your Solid compiler builds it for DOM or SSR.
  Without that condition, Node resolves an SSR build and browsers a DOM build.
- `toSVGString` runs in Node, for example to write a static SVG file.

## Migrating

From qrcode.react and qrcode.vue:

| qrcode.react                  | qrcode.vue                                                           | qrcodesolid                                        |
| ----------------------------- | -------------------------------------------------------------------- | -------------------------------------------------- |
| `fgColor`                     | `foreground`                                                         | `fg`                                               |
| `bgColor`                     | `background`                                                         | `bg`                                               |
| `marginSize`, `includeMargin` | `margin`                                                             | `margin` (in modules)                              |
| `imageSettings`               | `imageSettings`                                                      | `image`; see the logo notes below                  |
| none                          | `gradient`, `gradientType`, `gradientStartColor`, `gradientEndColor` | `fg={{ type, rotate, stops }}`                     |
| none                          | `radius`                                                             | `modules={rounded}`                                |
| `QRCodeSVG`, `QRCodeCanvas`   | `renderAs`                                                           | unchanged: `renderAs`, `QRCodeSVG`, `QRCodeCanvas` |
| `minVersion`, `boostLevel`    | none                                                                 | `encoding={{ minVersion, boostLevel }}`            |

Watch the defaults:

- `level` is `'L'` in qrcode.react and qrcode.vue, `'M'` here, and `'Q'` here with a logo.
- qrcode.vue's `renderAs` defaults to `'canvas'`. Here `renderAs` defaults to `'svg'`.
- `margin` is 4 here. qrcode.react and qrcode.vue default to 0, which drops the quiet zone the spec
  asks for. Pass `margin={0}` to match them, if the page gives the code its own white space.
- `image.size` is a fraction of the code width without margin. To convert pixel `width` on a
  `size`-pixel code with margin `m` and `n` modules: `width / size * (n + 2m) / n`. Roughly
  `width / size` with no margin.
- With an image, the level defaults to `Q` and the logo may shrink to keep the code scannable.
- The logo is always centred: `imageSettings.x` and `y` have no equivalent. Pixel `width` and
  `height` map to `image.size` (a fraction of the width) plus `image.aspect` (width / height).

## Credits

- The encoder is [Project Nayuki's QR Code generator](https://www.nayuki.io/page/qr-code-generator-library),
  MIT, vendored with its licence header.
- The API and render approach draw on [qrcode.react](https://github.com/zpao/qrcode.react) and
  [qrcode.vue](https://github.com/scopewu/qrcode.vue).

## License

MIT © Rizal Rinaldi
