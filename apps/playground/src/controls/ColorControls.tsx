import { For, Show } from 'solid-js';
import type { Editor } from '../editor';
import { Choice } from './Choice';

export function ColorControls(props: { editor: Editor }) {
  const state = () => props.editor.state;
  const stops = () => state().gradient.stops;
  return (
    <fieldset>
      <legend>Colours</legend>
      <div class="row">
        <label>
          Foreground
          <input
            type="color"
            value={state().fg}
            disabled={state().useGradient}
            onInput={(e) => props.editor.setState((s) => void (s.fg = e.currentTarget.value))}
          />
        </label>
        <label>
          Background
          <input
            type="color"
            value={state().bg}
            onInput={(e) => props.editor.setState((s) => void (s.bg = e.currentTarget.value))}
          />
        </label>
      </div>
      <label class="inline">
        <input
          type="checkbox"
          checked={state().useGradient}
          onChange={(e) =>
            props.editor.setState((s) => void (s.useGradient = e.currentTarget.checked))
          }
        />
        Gradient foreground
      </label>
      <Show when={state().useGradient}>
        <Choice
          label="Gradient type"
          value={state().gradient.type}
          names={['linear', 'radial'] as const}
          onChange={(v) => props.editor.setState((s) => void (s.gradient.type = v))}
        />
        <label>
          Rotate {state().gradient.rotate}°
          <input
            type="range"
            min={0}
            max={360}
            step={15}
            value={state().gradient.rotate}
            disabled={state().gradient.type === 'radial'}
            onInput={(e) =>
              props.editor.setState((s) => void (s.gradient.rotate = e.currentTarget.valueAsNumber))
            }
          />
        </label>
        <div class="row">
          <For each={stops()} keyed={false}>
            {(stop, i) => (
              <input
                type="color"
                aria-label={`Stop ${i + 1}`}
                value={stop()}
                onInput={(e) =>
                  props.editor.setState((s) => void (s.gradient.stops[i] = e.currentTarget.value))
                }
              />
            )}
          </For>
          <button
            type="button"
            disabled={stops().length >= 4}
            onClick={() =>
              props.editor.setState((s) => void s.gradient.stops.push(s.gradient.stops.at(-1)!))
            }
          >
            + stop
          </button>
          <button
            type="button"
            disabled={stops().length <= 2}
            onClick={() => props.editor.setState((s) => void s.gradient.stops.pop())}
          >
            − stop
          </button>
        </div>
      </Show>
    </fieldset>
  );
}
