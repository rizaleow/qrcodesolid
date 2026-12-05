import { render } from '@solidjs/testing-library';
import { expect, it } from 'vitest';
import { Probe } from '../src/components/Probe';

it('renders the title', () => {
  const { getByRole } = render(() => <Probe label="x" />);
  expect(getByRole('img')).toHaveAccessibleName('x');
  expect(getByRole('img').querySelector('title')).toHaveTextContent('x');
});
