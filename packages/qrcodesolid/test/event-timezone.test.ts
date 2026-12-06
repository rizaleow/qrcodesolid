import { afterEach, describe, expect, it, vi } from 'vitest';
import { event } from '../src/payload';

afterEach(() => vi.unstubAllEnvs());

describe('event in a non-UTC zone', () => {
  const cases = [
    ['Asia/Jakarta', 0],
    ['America/Los_Angeles', 23],
  ] as const;
  for (const [zone, hour] of cases) {
    it(`all-day dates use the local day in ${zone}`, () => {
      vi.stubEnv('TZ', zone);
      const start = new Date(2026, 11, 25, hour);
      // Guards the test: the zone must move the UTC day away from the local day.
      expect(start.toISOString().slice(0, 10)).not.toBe('2026-12-25');
      const e = event({ title: 't', start, allDay: true });
      expect(e).toContain('DTSTART;VALUE=DATE:20261225');
      expect(e).toContain('DTEND;VALUE=DATE:20261226');
    });
  }

  it('timed events stay UTC', () => {
    vi.stubEnv('TZ', 'Asia/Jakarta');
    expect(event({ title: 't', start: new Date(2026, 11, 25, 9) })).toContain(
      'DTSTART:20261225T020000Z',
    );
  });
});
