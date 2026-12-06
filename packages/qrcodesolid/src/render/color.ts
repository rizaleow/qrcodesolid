import type { ResolvedPaint } from '../core/paint';
import type { Scene } from '../core/scene';

/**
 * Follows nested `var(--x, fallback)` to the innermost fallback.
 * A var with no fallback becomes black: canvas rejects a bare var() without a word.
 */
export function parseVarFallback(value: string): string {
  let v = value.trim();
  while (v.startsWith('var(')) {
    const comma = v.indexOf(',');
    if (comma < 0) return '#000';
    v = v.slice(comma + 1, v.lastIndexOf(')')).trim();
  }
  return v;
}

/**
 * Turns a CSS colour into one canvas accepts. With `el`, custom properties and
 * `currentColor` resolve against `el` through a hidden probe child.
 */
export function resolveColor(value: string, el?: Element): string {
  if (el?.isConnected) {
    const probe = document.createElement('span');
    probe.style.color = value;
    if (probe.style.color) {
      probe.style.display = 'none';
      el.appendChild(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      if (color) return color;
    }
  }
  const color = parseVarFallback(value);
  return color === 'currentColor' ? '#000' : color;
}

function resolvePaintColors(paint: ResolvedPaint): ResolvedPaint {
  if (typeof paint === 'string') return resolveColor(paint);
  return { ...paint, stops: paint.stops.map(([offset, c]) => [offset, resolveColor(c)]) };
}

/** Replaces var() and currentColor in every paint, for output that has no page CSS. */
export function resolveSceneColors(scene: Scene): Scene {
  return {
    ...scene,
    layers: scene.layers.map((l) => ({ ...l, fill: resolvePaintColors(l.fill) })),
    texts: scene.texts.map((t) => ({ ...t, fill: resolvePaintColors(t.fill) })),
  };
}
