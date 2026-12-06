import { captureArtifact, expectNoDiagnostics } from '@solidjs/diagnostics';
import { fireEvent, render } from '@solidjs/testing-library';
import { flush } from 'solid-js';
import { describe, expect, it, vi } from 'vitest';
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
    // HOT_SCOPE_TIME measures wall-clock time: slower CI machines exceed its budget.
    expectNoDiagnostics(artifact, { allow: ['HOT_SCOPE_TIME'] });
  });

  it('shows the error for an oversize value and keeps the app running', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { getByLabelText, getByRole, findByRole } = render(() => <App />);
    fireEvent.input(getByLabelText('Value'), { target: { value: 'x'.repeat(3000) } });
    flush();
    expect((await findByRole('alert')).textContent).toContain('Data too long');
    expect(getByRole('heading', { name: 'qrcodesolid playground' })).toBeInTheDocument();
    expect(getByLabelText('Value')).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
