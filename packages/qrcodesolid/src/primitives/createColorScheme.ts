import { isServer } from '@solidjs/web';
import { createSignal, onSettled, type Accessor } from 'solid-js';

export type ColorScheme = 'light' | 'dark';

/** Tracks `prefers-color-scheme`. 'light' on the server and where `matchMedia` is missing. */
export function createColorScheme(): Accessor<ColorScheme> {
  if (isServer) return () => 'light';
  const [scheme, setScheme] = createSignal<ColorScheme>('light');
  onSettled(() => {
    if (typeof matchMedia !== 'function') return;
    const query = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setScheme(query.matches ? 'dark' : 'light');
    onChange();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  });
  return scheme;
}
