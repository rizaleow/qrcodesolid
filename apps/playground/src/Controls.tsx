import { BasicControls } from './controls/BasicControls';
import { ColorControls } from './controls/ColorControls';
import { ExtraControls } from './controls/ExtraControls';
import { ShapeControls } from './controls/ShapeControls';
import type { Editor } from './editor';

export function Controls(props: { editor: Editor }) {
  return (
    <form class="controls" onSubmit={(e) => e.preventDefault()}>
      <BasicControls editor={props.editor} />
      <ColorControls editor={props.editor} />
      <ShapeControls editor={props.editor} />
      <ExtraControls editor={props.editor} />
    </form>
  );
}
