import { isDev, type JSX } from '@solidjs/web';
import { For, Show, createMemo, createUniqueId, omit } from 'solid-js';
import { defaults, type QRCodeOptions } from '../core/options';
import type { ResolvedPaint } from '../core/paint';
import { createQRCode } from '../primitives/createQRCode';
import { isRectilinear } from '../render/svg-string';
import { coord } from '../shapes/types';
import { GradientDef, type ResolvedGradient } from './GradientDef';

export type QRCodeSVGProps = QRCodeOptions &
  Omit<JSX.SvgSVGAttributes<SVGSVGElement>, keyof QRCodeOptions>;

export const optionKeys = [
  'value',
  'size',
  'level',
  'margin',
  'fg',
  'bg',
  'modules',
  'finder',
  'image',
  'caption',
  'frame',
  'title',
  'id',
  'encoding',
] as const satisfies readonly (keyof QRCodeOptions)[];

type Painted = [id: string, paint: ResolvedPaint];

/** Renders a QR code as inline SVG. The markup matches `sceneToSVGString`. */
export function QRCodeSVG(props: QRCodeSVGProps): JSX.Element {
  const rest = omit(props, ...optionKeys);
  const { scene } = createQRCode(props);
  const uid = createUniqueId();
  // Ids must start with a letter to work as CSS selectors.
  const prefix = () => props.id ?? `qr-${uid}`;
  const size = () => props.size ?? defaults.size;
  const fill = (id: string, paint: ResolvedPaint) =>
    typeof paint === 'string' ? paint : `url(#${prefix()}-${id})`;
  const gradientsOf = (painted: Painted[]) =>
    painted.filter((p): p is [string, ResolvedGradient] => typeof p[1] !== 'string');
  // `sceneToSVGString` writes layer gradients, then the image clip, then text gradients.
  const layerGradients = createMemo(() =>
    gradientsOf(scene().layers.map((l): Painted => [l.id, l.fill])),
  );
  const textGradients = createMemo(() =>
    gradientsOf(scene().texts.map((t, i): Painted => [`text-${i}`, t.fill])),
  );
  const gradientDefs = (gradients: [string, ResolvedGradient][]) => (
    <For each={gradients} keyed={false}>
      {(g) => <GradientDef id={`${prefix()}-${g()[0]}`} paint={g()[1]} />}
    </For>
  );
  const image = () => scene().image;
  const clipId = () => `${prefix()}-image-clip`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      id={props.id}
      role="img"
      aria-labelledby={props.title ? `${prefix()}-title` : undefined}
      aria-label={
        props.title || props['aria-label'] || props['aria-labelledby'] ? undefined : 'QR code'
      }
      viewBox={`0 0 ${coord(scene().width)} ${coord(scene().height)}`}
      width={coord(size())}
      height={coord((size() * scene().height) / scene().width)}
      shape-rendering={scene().layers.every((l) => isRectilinear(l.d)) ? 'crispEdges' : undefined}
      {...rest}
    >
      <Show when={props.title}>{(title) => <title id={`${prefix()}-title`}>{title()}</title>}</Show>
      <Show when={layerGradients().length > 0 || textGradients().length > 0 || image()}>
        <defs>
          {gradientDefs(layerGradients())}
          <Show when={image()}>
            {(img) => (
              <clipPath id={clipId()}>
                <rect
                  x={coord(img().x)}
                  y={coord(img().y)}
                  width={coord(img().width)}
                  height={coord(img().height)}
                  rx={coord(img().radius)}
                  ry={coord(img().radius)}
                />
              </clipPath>
            )}
          </Show>
          {gradientDefs(textGradients())}
        </defs>
      </Show>
      <For each={scene().layers} keyed={false}>
        {(layer) => (
          <path d={layer().d} fill={fill(layer().id, layer().fill)} fill-rule={layer().fillRule} />
        )}
      </For>
      <Show when={image()}>
        {(img) => (
          <image
            href={img().href}
            x={coord(img().x)}
            y={coord(img().y)}
            width={coord(img().width)}
            height={coord(img().height)}
            opacity={img().opacity}
            preserveAspectRatio="xMidYMid meet"
            clip-path={`url(#${clipId()})`}
            onError={() => {
              if (isDev) console.warn(`[qrcodesolid] Failed to load image: ${img().href}`);
            }}
            // The JSX types lack SVG `<image crossorigin>`, though SVG 2 defines it.
            {...{ crossorigin: img().crossOrigin }}
          />
        )}
      </Show>
      <For each={scene().texts} keyed={false}>
        {(text, i) => (
          <text
            x={coord(text().x)}
            y={coord(text().y)}
            font-size={coord(text().fontSize)}
            font-family={text().fontFamily}
            font-weight={text().fontWeight}
            fill={fill(`text-${i}`, text().fill)}
            text-anchor="middle"
            dominant-baseline="central"
          >
            {text().text}
          </text>
        )}
      </For>
    </svg>
  );
}
