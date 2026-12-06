import { QRCode, QRCodeSVG } from 'qrcodesolid';
import { Errored } from 'solid-js';
import { Controls } from './Controls';
import { createEditor } from './editor';
import { Exports } from './Exports';
import { ScanBadge } from './ScanBadge';
import './styles.css';

export default function App() {
  const editor = createEditor();
  return (
    <main class="playground">
      <header>
        <h1>qrcodesolid playground</h1>
      </header>
      <Controls editor={editor} />
      <section class="previews">
        <Errored
          fallback={(err) => <p role="alert">Cannot draw this code: {(err() as Error).message}</p>}
        >
          <figure class="preview">
            <QRCodeSVG {...editor.options} />
            <figcaption>QRCodeSVG</figcaption>
          </figure>
          <figure class="preview">
            <QRCode {...editor.options} renderAs={editor.state.renderAs} />
            <figcaption>QRCode renderAs="{editor.state.renderAs}"</figcaption>
          </figure>
        </Errored>
        <ScanBadge options={editor.options} />
        <Exports options={editor.options} />
      </section>
    </main>
  );
}
