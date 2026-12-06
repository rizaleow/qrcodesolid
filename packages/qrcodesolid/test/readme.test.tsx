// The README and SKILL.md code samples, copied as-is apart from imports, so typecheck and render cover them.
import { render } from '@solidjs/testing-library';
import { Errored, createSignal } from 'solid-js';
import { describe, expect, it } from 'vitest';
import {
  QRCode,
  QRCodeCanvas,
  QRCodeSVG,
  banner,
  border,
  card,
  copyToClipboard,
  createQRCode,
  defineLayerShape,
  defineModuleShape,
  dots,
  download,
  encode,
  isDark,
  Region,
  toDataURL,
  toPNGBlob,
  toSVGString,
  type FramePlugin,
  type PaintKey,
  type QRCodeOptions,
} from '../src/index';
import type { Region as RegionType } from '../src/index';
import { event, geo, mailto, mecard, sms, tel, vcard, wifi } from '../src/payload';

function Share() {
  return <QRCode value="https://solidjs.com" size={192} title="Solid website" />;
}

function Live() {
  const [url, setUrl] = createSignal('https://solidjs.com');
  return (
    <>
      <input value={url()} onInput={(e) => setUrl(e.currentTarget.value)} />
      <QRCodeSVG value={url()} />
    </>
  );
}

function Styled() {
  return (
    <QRCodeSVG
      value="https://solidjs.com"
      modules={dots}
      finder={{ outer: 'rounded', inner: 'dot', color: '#6d28d9' }}
    />
  );
}

const plus = defineModuleShape(({ x, y, alignment }) =>
  alignment
    ? `M${x} ${y}h1v1h-1z`
    : `M${x + 0.3} ${y}h0.4v0.3h0.3v0.4h-0.3v0.3h-0.4v-0.3h-0.3v-0.4h0.3z`,
);

// Typecheck only: jsdom has no 2D canvas context. The browser tests cover repaint.
export function ThemedCanvas() {
  const [theme, setTheme] = createSignal('light');
  return (
    <div data-theme={theme()}>
      <button onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>Theme</button>
      <QRCodeCanvas value="https://solidjs.com" repaint={theme()} />
    </div>
  );
}

function Plus() {
  return <QRCodeSVG value="plus" modules={plus} />;
}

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

function Finder() {
  return (
    <QRCodeSVG
      value="finder"
      finder={{ outer: (x, y) => `M${x} ${y}h7v7h-7z M${x + 1} ${y + 1}h5v5h-5z`, inner: 'dot' }}
    />
  );
}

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

function Logo() {
  return (
    <QRCodeSVG
      value="https://solidjs.com/docs/getting-started"
      image={{ src: '/logo.svg', size: 0.22, padding: 1, radius: 0.25 }}
    />
  );
}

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

function ModuleCount(props: QRCodeOptions) {
  const { matrix } = createQRCode(props);
  return (
    <p>
      Version {matrix().version}, {matrix().size}×{matrix().size} modules
    </p>
  );
}

// The SKILL.md example.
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

// Browser-only exports: type-checked here, run in export.browser.test.tsx.
async function exportSample() {
  const options = { value: 'https://solidjs.com', size: 512 };

  const svg = toSVGString(options); // keeps var() colours
  const file = toSVGString({ ...options, resolveColors: true }); // standalone colours
  const png = await toPNGBlob({ ...options, scale: 2 });
  const url = await toDataURL(options, 'image/svg+xml');
  await download(options, 'qrcode.svg');
  await copyToClipboard(options);
  return { svg, file, png, url };
}

describe('README samples', () => {
  const samples = { Share, Live, Styled, Plus, Blocks, Finder, Gradients, Logo, Framed, Outlined };
  for (const [name, Sample] of Object.entries(samples))
    it(`renders ${name}`, () => {
      const { container } = render(() => <Sample />);
      expect(container.querySelector('svg path')).not.toBeNull();
    });

  it('renders WifiCode and its fallback', () => {
    const { container } = render(() => <WifiCode ssid="Home" password="secret" />);
    expect(container.querySelector('svg title')?.textContent).toBe('Join Home');
    const long = render(() => <WifiCode ssid="Home" password={'x'.repeat(3000)} />);
    expect(long.container.textContent).toBe('Too much data for a QR code.');
  });

  it('renders ModuleCount', () => {
    const { container } = render(() => <ModuleCount value="hi" />);
    expect(container.textContent).toBe('Version 1, 21×21 modules');
  });

  it('builds the SVG strings', () => {
    expect(typeof exportSample).toBe('function');
    expect(toSVGString({ value: 'a' })).toContain('var(--qr-fg, #000)');
  });

  it('builds the payloads', () => {
    expect(wifi({ ssid: 'Home', password: 'p;ss', auth: 'WPA' })).toBe(
      'WIFI:T:WPA;S:Home;P:p\\;ss;;',
    );
    vcard({ name: { first: 'Ada', last: 'Lovelace' }, email: 'ada@example.com' });
    mecard({ name: 'Ada Lovelace', phone: '+15551234567' });
    mailto({ to: 'hi@example.com', subject: 'Hello' });
    sms({ to: '+15551234567', body: 'Hi' });
    expect(tel('+1 (555) 123-4567')).toBe('tel:+15551234567');
    geo({ lat: 51.5, lng: -0.12 });
    event({ title: 'Launch', start: new Date('2027-01-01T10:00:00Z') });
  });
});

describe('public exports', () => {
  it('lets a layer shape read regions', () => {
    const m = encode('https://solidjs.com', { minVersion: 2 });
    const kind: RegionType = Region.Alignment;
    let count = 0;
    for (let y = 0; y < m.size; y++)
      for (let x = 0; x < m.size; x++)
        if (m.region[y * m.size + x] === kind && isDark(m, x, y)) count++;
    // One 5x5 alignment pattern: a 3x3 dark ring plus the centre.
    expect(count).toBe(17);
  });
});
