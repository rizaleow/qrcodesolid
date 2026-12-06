import { isDev } from '@solidjs/web';
import { createEffect, createMemo, type Accessor } from 'solid-js';
import { sameCaptionShape, toCaptionShape } from '../core/caption.ts';
import { encode, type QRMatrix } from '../core/encode.ts';
import { applyEncodingDefaults } from '../core/stages.ts';
import { devWarnings } from '../core/warnings.ts';
import {
  defaults,
  toFinderShape,
  toGeometryDesign,
  toPaints,
  type QRCodeOptions,
} from '../core/options.ts';
import { buildGeometry, paintScene, type Geometry, type Scene } from '../core/scene.ts';

/**
 * Derives the matrix, geometry and scene from options, which may be a reactive props object.
 * A colour change repaints the scene only; it does not encode or rebuild paths.
 */
export function createQRCode(options: QRCodeOptions): {
  matrix: Accessor<QRMatrix>;
  geometry: Accessor<Geometry>;
  scene: Accessor<Scene>;
} {
  // A new image src must not re-encode, so the matrix tracks presence only.
  const hasImage = createMemo(() => !!options.image);
  const matrix = createMemo(
    () => encode(options.value, applyEncodingDefaults(options, hasImage())),
    {
      name: 'qr.matrix',
    },
  );
  // `finder={{ outer, color: c() }}` makes a new object per colour change; compare its shape only.
  const finderShape = createMemo(() => toFinderShape(options.finder), {
    name: 'qr.finderShape',
    equals: (a, b) => a.outer === b.outer && a.inner === b.inner,
  });
  const captionShape = createMemo(() => toCaptionShape(options.caption), {
    name: 'qr.captionShape',
    equals: sameCaptionShape,
  });
  const geometry = createMemo(
    () => buildGeometry(matrix(), toGeometryDesign(options, finderShape(), captionShape())),
    { name: 'qr.geometry' },
  );
  const scene = createMemo(() => paintScene(geometry(), toPaints(options)), {
    name: 'qr.scene',
  });
  if (isDev)
    // Joined to a string so an unchanged message list does not log again.
    createEffect(
      () =>
        devWarnings({
          fg: options.fg ?? defaults.fg,
          bg: options.bg ?? defaults.bg,
          margin: options.margin ?? defaults.margin,
          image: options.image,
          matrix: matrix(),
        })
          .concat(geometry().warnings ?? [])
          .map((w) => `[qrcodesolid] ${w}`)
          .join('\n'),
      (text) => {
        if (text) console.warn(text);
      },
    );
  return { matrix, geometry, scene };
}
