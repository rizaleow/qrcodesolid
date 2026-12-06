import type { Editor } from '../editor';
import { innerNames, moduleShapes, outerNames } from '../editor';
import { Choice } from './Choice';

const moduleNames = Object.keys(moduleShapes) as (keyof typeof moduleShapes)[];

export function ShapeControls(props: { editor: Editor }) {
  const state = () => props.editor.state;
  return (
    <fieldset>
      <legend>Shapes</legend>
      <Choice
        label="Modules"
        value={state().modules}
        names={moduleNames}
        onChange={(v) => props.editor.setState((s) => void (s.modules = v))}
      />
      <Choice
        label="Finder outer"
        value={state().outer}
        names={outerNames}
        onChange={(v) => props.editor.setState((s) => void (s.outer = v))}
      />
      <Choice
        label="Finder inner"
        value={state().inner}
        names={innerNames}
        onChange={(v) => props.editor.setState((s) => void (s.inner = v))}
      />
    </fieldset>
  );
}
