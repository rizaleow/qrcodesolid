import { Show, onSettled } from 'solid-js';
import type { Editor } from '../editor';
import { frameNames } from '../editor';
import { Choice } from './Choice';

export function ExtraControls(props: { editor: Editor }) {
  const state = () => props.editor.state;
  const setLogo = (src?: string) => {
    const previous = state().logo;
    props.editor.setState((s) => void (s.logo = src));
    if (previous) URL.revokeObjectURL(previous);
  };
  onSettled(() => () => {
    if (state().logo) URL.revokeObjectURL(state().logo!);
  });
  return (
    <fieldset>
      <legend>Logo, caption, frame</legend>
      <label>
        Logo
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) setLogo(URL.createObjectURL(file));
            e.currentTarget.value = '';
          }}
        />
      </label>
      <Show when={state().logo}>
        <button type="button" onClick={() => setLogo(undefined)}>
          Remove logo
        </button>
      </Show>
      <label>
        Caption
        <input
          type="text"
          value={state().caption}
          onInput={(e) => props.editor.setState((s) => void (s.caption = e.currentTarget.value))}
        />
      </label>
      <Choice
        label="Frame"
        value={state().frame}
        names={frameNames}
        onChange={(v) => props.editor.setState((s) => void (s.frame = v))}
      />
      <Show when={state().frame === 'banner'}>
        <label>
          Banner text
          <input
            type="text"
            value={state().bannerText}
            onInput={(e) =>
              props.editor.setState((s) => void (s.bannerText = e.currentTarget.value))
            }
          />
        </label>
      </Show>
    </fieldset>
  );
}
