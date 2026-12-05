/** Follows nested `var(--x, fallback)` to the innermost fallback. */
export function parseVarFallback(value: string): string {
  let v = value.trim();
  while (v.startsWith('var(')) {
    const comma = v.indexOf(',');
    if (comma < 0) return v;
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
