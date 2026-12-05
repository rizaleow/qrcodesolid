import type { JSX } from '@solidjs/web';
import { For, Match, Switch } from 'solid-js';
import type { ResolvedPaint } from '../core/paint';

export type ResolvedGradient = Exclude<ResolvedPaint, string>;

/** One `<defs>` gradient in user-space units, as `sceneToSVGString` writes it. */
export function GradientDef(props: { id: string; paint: ResolvedGradient }): JSX.Element {
  const stops = () => (
    <For each={props.paint.stops} keyed={false}>
      {(stop) => <stop offset={stop()[0]} stop-color={stop()[1]} />}
    </For>
  );
  return (
    <Switch>
      <Match when={props.paint.type === 'linear' && props.paint}>
        {(p) => (
          <linearGradient
            id={props.id}
            gradientUnits="userSpaceOnUse"
            x1={p().x1}
            y1={p().y1}
            x2={p().x2}
            y2={p().y2}
          >
            {stops()}
          </linearGradient>
        )}
      </Match>
      <Match when={props.paint.type === 'radial' && props.paint}>
        {(p) => (
          <radialGradient
            id={props.id}
            gradientUnits="userSpaceOnUse"
            cx={p().cx}
            cy={p().cy}
            r={p().r}
          >
            {stops()}
          </radialGradient>
        )}
      </Match>
    </Switch>
  );
}
