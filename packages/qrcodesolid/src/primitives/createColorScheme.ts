import { isServer } from '@solidjs/web';
import { createSignal, onSettled, type Accessor } from 'solid-js';

export type ColorScheme = 'light' | 'dark';

/** Tracks `prefers-color-scheme`. 'light' on the server. */
export function createColorScheme(): Accessor<ColorScheme> {
  if (isServer) return () => 'light';
  const query = matchMedia('(prefers-color-scheme: dark)');
  const read = (): ColorScheme => (query.matches ? 'dark' : 'light');
  const [scheme, setScheme] = createSignal(read());
  onSettled(() => {
    const onChange = () => setScheme(read());
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  });
  return scheme;
}
