import type { Editor } from '../editor';
import { levels } from '../editor';
import { Choice } from './Choice';

export function BasicControls(props: { editor: Editor }) {
  const state = () => props.editor.state;
  return (
    <fieldset>
      <legend>Content</legend>
      <label>
        Value
        <textarea
          rows={3}
          value={state().value}
          onInput={(e) => props.editor.setState((s) => void (s.value = e.currentTarget.value))}
        />
      </label>
      <label>
        Size {state().size}px
        <input
          type="range"
          min={96}
          max={512}
          step={8}
          value={state().size}
          onInput={(e) =>
            props.editor.setState((s) => void (s.size = e.currentTarget.valueAsNumber))
          }
        />
      </label>
      <label>
        Margin {state().margin}
        <input
          type="range"
          min={0}
          max={8}
          value={state().margin}
          onInput={(e) =>
            props.editor.setState((s) => void (s.margin = e.currentTarget.valueAsNumber))
          }
        />
      </label>
      <Choice
        label="Error correction"
        value={state().level}
        names={levels}
        onChange={(v) => props.editor.setState((s) => void (s.level = v))}
      />
      <Choice
        label="Second preview renders as"
        value={state().renderAs}
        names={['svg', 'canvas'] as const}
        onChange={(v) => props.editor.setState((s) => void (s.renderAs = v))}
      />
    </fieldset>
  );
}
