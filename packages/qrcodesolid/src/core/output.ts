import { defaults } from './options.ts';

/** The size of a drawing in CSS pixels. `size` is the width; the height keeps the scene ratio. */
export const outputSize = (
  scene: { width: number; height: number },
  size: number = defaults.size,
): { width: number; height: number } => ({
  width: size,
  height: (size * scene.height) / scene.width,
});

/** A JSX attribute may hold `false` to remove it, so only a non-empty string counts. */
const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined;

/**
 * The `aria-label` for a drawing, or undefined when another attribute names it.
 * An SVG with a title names itself through its `<title>`; a canvas has no such element,
 * so the title is its label.
 */
export function ariaLabel(
  props: { title?: unknown; 'aria-label'?: unknown; 'aria-labelledby'?: unknown },
  titleLabelsItself: boolean,
): string | undefined {
  const [title, label, labelledby] = [
    text(props.title),
    text(props['aria-label']),
    text(props['aria-labelledby']),
  ];
  if (titleLabelsItself) return title ?? label ?? (labelledby ? undefined : 'QR code');
  return title || label || labelledby ? undefined : 'QR code';
}
