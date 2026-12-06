import { captureArtifact, expectNoDiagnostics } from '@solidjs/diagnostics';
import { fireEvent, render } from '@solidjs/testing-library';
import { flush } from 'solid-js';
import { describe, expect, it } from 'vitest';
import App from './App';

const modulesPath = (container: HTMLElement) =>
  container.querySelector('.preview svg path:nth-of-type(2)')!.getAttribute('d');

describe('<App />', () => {
  it('redraws the SVG preview when the value changes', async () => {
    const { artifact } = await captureArtifact(
      () => {
        const { container, getByLabelText } = render(() => <App />);
        const before = modulesPath(container);
        fireEvent.input(getByLabelText('Value'), { target: { value: 'hello playground' } });
        flush();
        expect(container.querySelector('.preview svg title')).toHaveTextContent('hello playground');
        expect(modulesPath(container)).not.toBe(before);
      },
      { scenario: 'playground-value' },
    );
    expectNoDiagnostics(artifact);
  });
});
