import type { PlacedPaint } from '../core/paint.ts';
import type { Scene } from '../core/scene.ts';
import { coord } from '../shapes/types.ts';

const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => entities[c]!);

/** Square-only scenes contain no curves or diagonals, so crisp edges cannot hurt them. */
export const isRectilinear = (d: string) => /^[MHVhvZz\d .-]*$/.test(d);

function gradient(id: string, paint: Exclude<PlacedPaint, string>): string {
  const stops = paint.stops
    .map(([offset, color]) => `<stop offset="${offset}" stop-color="${escape(color)}"/>`)
    .join('');
  const attrs =
    paint.type === 'linear'
      ? `x1="${paint.x1}" y1="${paint.y1}" x2="${paint.x2}" y2="${paint.y2}"`
      : `cx="${paint.cx}" cy="${paint.cy}" r="${paint.r}"`;
  const tag = paint.type === 'linear' ? 'linearGradient' : 'radialGradient';
  return `<${tag} id="${escape(id)}" gradientUnits="userSpaceOnUse" ${attrs}>${stops}</${tag}>`;
}

/** Serialises a scene to a standalone SVG document string. */
export function sceneToSVGString(
  scene: Scene,
  options: { size: number; idPrefix: string; title?: string },
): string {
  const { width, height, image } = scene;
  const defs: string[] = [];
  const fill = (id: string, paint: PlacedPaint) => {
    if (typeof paint === 'string') return escape(paint);
    const ref = `${options.idPrefix}-${id}`;
    defs.push(gradient(ref, paint));
    return `url(#${escape(ref)})`;
  };

  const body: string[] = scene.layers.map((layer) => {
    const rule = layer.fillRule ? ` fill-rule="${layer.fillRule}"` : '';
    return `<path d="${escape(layer.d)}" fill="${fill(layer.id, layer.fill)}"${rule}/>`;
  });
  if (image) {
    const clip = `${options.idPrefix}-image-clip`;
    const box = `x="${coord(image.x)}" y="${coord(image.y)}" width="${coord(image.width)}" height="${coord(image.height)}"`;
    const r = coord(image.radius);
    defs.push(`<clipPath id="${escape(clip)}"><rect ${box} rx="${r}" ry="${r}"/></clipPath>`);
    const crossOrigin =
      image.crossOrigin === undefined ? '' : ` crossorigin="${image.crossOrigin}"`;
    body.push(
      `<image href="${escape(image.href)}" ${box} opacity="${image.opacity}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${escape(clip)})"${crossOrigin}/>`,
    );
  }
  scene.texts.forEach((t, i) => {
    const font = `font-size="${coord(t.fontSize)}" font-family="${escape(t.fontFamily)}" font-weight="${escape(String(t.fontWeight))}"`;
    body.push(
      `<text x="${coord(t.x)}" y="${coord(t.y)}" ${font} fill="${fill(`text-${i}`, t.fill)}" text-anchor="middle" dominant-baseline="central">${escape(t.text)}</text>`,
    );
  });

  const crisp = scene.layers.every((l) => isRectilinear(l.d))
    ? ' shape-rendering="crispEdges"'
    : '';
  const title = options.title ? `<title>${escape(options.title)}</title>` : '';
  const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${coord(width)} ${coord(height)}" width="${coord(options.size)}" height="${coord((options.size * height) / width)}"${crisp}>`;
  return `${head}${title}${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${body.join('')}</svg>`;
}
