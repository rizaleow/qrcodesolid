import { isServer } from '@solidjs/web';
import { createSignal, onSettled, type Accessor } from 'solid-js';

/** Tracks `devicePixelRatio`, which changes on zoom or a move to another screen. 1 on the server. */
export function createPixelRatio(): Accessor<number> {
  if (isServer) return () => 1;
  const [ratio, setRatio] = createSignal(window.devicePixelRatio || 1);
  onSettled(() => {
    if (typeof matchMedia !== 'function') return;
    let query: MediaQueryList;
    // A resolution query matches one ratio only, so re-arm it after each change.
    const arm = () => {
      query = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      query.addEventListener('change', onChange, { once: true });
    };
    const onChange = () => {
      setRatio(window.devicePixelRatio || 1);
      arm();
    };
    arm();
    return () => query.removeEventListener('change', onChange);
  });
  return ratio;
}
