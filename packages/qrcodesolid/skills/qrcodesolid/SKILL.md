---
name: qrcodesolid
description: Render, style and export QR codes in Solid 2 apps with the qrcodesolid package. Use when code imports from 'qrcodesolid' or 'qrcodesolid/payload', or when a Solid 2 app needs a QR code with shapes, gradients, a logo, a caption, a frame, or PNG/SVG export.
---

# qrcodesolid

QR code components for Solid 2. Peers: `solid-js` 2 and `@solidjs/web` 2. ESM only.

## Rules

1. Pass values, not accessors: `<QRCodeSVG value={url()} />`. Never `value={url}`.
2. Do not destructure props. Give `createQRCode` the props object: `createQRCode(props)`.
3. Give every code a `title`. Without it, `role="img"` has no accessible name.
4. Keep `margin` at 2 or more (default 4). Other QR libraries default to 0; do not copy that.
5. Do not pick level `L` with a logo. Leave `level` unset: an image makes it `Q`.
6. Wrap codes with user-supplied data in `<Errored>`: too-long data throws `QRCapacityError`.
7. Theme through `--qr-fg` / `--qr-bg`. A canvas redraws on a `prefers-color-scheme` change only:
   for a class-based theme pass `repaint={theme()}`.
8. Decode a custom shape or frame with a real scanner before shipping it.

## Pick the API

| Need                                  | Use                                                         |
| ------------------------------------- | ----------------------------------------------------------- |
| A code on the page                    | `QRCodeSVG` (or `QRCode`, default SVG)                      |
| A bitmap on the page                  | `QRCodeCanvas` or `<QRCode renderAs="canvas">`              |
| A file or clipboard copy              | `download`, `toPNGBlob`, `toDataURL`, `copyToClipboard`     |
| An SVG string on the server           | `toSVGString` (`resolveColors: true` for a standalone file) |
| Your own renderer                     | `createQRCode(props)` → `{ matrix, geometry, scene }`       |
| Wi-Fi, contact, mail, SMS, geo, event | `qrcodesolid/payload`                                       |

## Example

```tsx
import { Errored } from 'solid-js';
import { QRCodeSVG, banner, dots } from 'qrcodesolid';
import { wifi } from 'qrcodesolid/payload';

function WifiCode(props: { ssid: string; password: string }) {
  return (
    <Errored fallback={() => <p>Too much data for a QR code.</p>}>
      <QRCodeSVG
        value={wifi({ ssid: props.ssid, password: props.password })}
        title={`Join ${props.ssid}`}
        size={240}
        modules={dots}
        finder={{ outer: 'rounded', inner: 'dot' }}
        fg={{ type: 'linear', rotate: 45, stops: ['#6d28d9', '#db2777'] }}
        image={{ src: '/logo.svg', size: 0.2 }}
        frame={banner({ text: 'Scan to join' })}
      />
    </Errored>
  );
}
```

## Options

`value` (required), `size` 128, `level` 'M' ('Q' with image), `margin` 4, `fg`
'var(--qr-fg, #000)', `bg` 'var(--qr-bg, #fff)', `modules` square, `finder` `{ outer, inner,
color, innerColor }`, `image` `{ src, size 0.2, aspect 1, padding 1, radius 0, excavate true,
opacity 1, crossOrigin }`, `caption` `{ text, position, fontSize 2, fontFamily, fontWeight, color }`,
`frame` (one plugin or an array, applied from the inside out), `title`, `id`, `encoding` `{ minVersion, maxVersion, mask, boostLevel }`.
`QRCode` adds `renderAs`. `QRCodeCanvas` adds `onReady(canvas)`, `repaint` (any value; a new value redraws) and `imageTimeout` (ms, default 10000).

A `Paint` is a CSS colour, `{ type: 'linear', rotate?, stops }` or `{ type: 'radial', stops }`,
with at least two stops, checked at runtime. Gradients span the QR box (code plus margin), frame and caption paints
included.

## Shapes

- Modules: `square`, `dots`, `rounded`, `diamond`, `verticalBars`, `horizontalBars`.
- Finder outer: `'square' | 'rounded' | 'circle'`; inner: `'square' | 'rounded' | 'dot' | 'diamond'`.
- `defineModuleShape(({ x, y, neighbors, alignment }) => pathData)` draws one cell in scene units
  (1 per module). Draw `alignment` cells solid.
- `defineLayerShape(({ matrix, include, offset }) => pathData)` draws the whole layer; skip cells
  where `include(x, y)` is false and add `offset`.
- A finder part is `(x, y) => pathData` from the 7x7 pattern's top-left; outer fills `evenodd`.
- `getFinder(style)` returns `FinderParts` `{ outer, inner }`. `PlacedPaint` is the type of `Layer.fill`. `CrossOrigin` is `'' | 'anonymous' | 'use-credentials'`.
- A `FramePlugin` is `(layout) => { layout, paths, texts }`; path `paint` is a `Paint` or a
  `PaintKey` (`'fg' | 'bg' | 'finder' | 'finderInner' | 'caption'`). Move `qr`, never resize it.

## Logo behaviour

The logo box may cover only a per-level share of modules and only data cells (and the centre
alignment pattern from version 7). On short values the
logo shrinks, or is dropped under 2 modules wide; dev builds log a warning. Raise
`encoding.minVersion` for a bigger logo.

## Export notes

- `toSVGString` keeps `var()`; PNG, data URLs and downloaded SVG resolve colours to the `var()`
  fallback (`currentColor` → `#000`); pass `element` to resolve against it instead.
- Downloaded and data-URL SVG embed the logo as a data URL (CORS fetch); if the fetch fails they
  keep the URL and warn. `toSVGString` keeps the URL. The fetch aborts after `imageTimeout` ms
  (10000) and rejects over `imageMaxBytes` (2 MB).
- A cross-origin logo without CORS makes DOM PNG export reject with `SecurityError`. Set
  `crossOrigin: 'anonymous'` and serve it with CORS. In a worker the logo is dropped instead.

Full reference: the package README and `llms.txt`.
