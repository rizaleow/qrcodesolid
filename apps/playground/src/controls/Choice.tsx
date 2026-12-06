import { For } from 'solid-js';

/** A labelled select over a fixed list of names. */
export function Choice<T extends string>(props: {
  label: string;
  value: T;
  names: readonly T[];
  onChange: (value: T) => void;
}) {
  return (
    <label>
      {props.label}
      <select value={props.value} onChange={(e) => props.onChange(e.currentTarget.value as T)}>
        <For each={props.names}>{(name) => <option value={name}>{name}</option>}</For>
      </select>
    </label>
  );
}
