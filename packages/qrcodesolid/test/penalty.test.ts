import { describe, expect, it } from 'vitest';
import { encode, type Level } from '../src/core/encode';
import qrcodegen from '../src/core/qrcodegen';

/** The upstream qrcodegen scoring, kept here as the reference for the local rewrite. */
function referencePenalty(modules: boolean[][]): number {
  const size = modules.length;
  const [N1, N2, N3, N4] = [3, 3, 40, 10];
  const addHistory = (length: number, history: number[]) => {
    if (history[0] === 0) length += size;
    history.pop();
    history.unshift(length);
  };
  const countPatterns = (h: number[]) => {
    const n = h[1]!;
    const core = n > 0 && h[2] === n && h[3] === n * 3 && h[4] === n && h[5] === n;
    return (
      (core && h[0]! >= n * 4 && h[6]! >= n ? 1 : 0) +
      (core && h[6]! >= n * 4 && h[0]! >= n ? 1 : 0)
    );
  };
  const terminate = (color: boolean, length: number, history: number[]) => {
    if (color) {
      addHistory(length, history);
      length = 0;
    }
    addHistory(length + size, history);
    return countPatterns(history);
  };
  let result = 0;
  for (const at of [
    (i: number, j: number) => modules[i]![j]!,
    (i: number, j: number) => modules[j]![i]!,
  ]) {
    for (let i = 0; i < size; i++) {
      let runColor = false;
      let run = 0;
      const history = [0, 0, 0, 0, 0, 0, 0];
      for (let j = 0; j < size; j++) {
        if (at(i, j) === runColor) {
          run++;
          if (run === 5) result += N1;
          else if (run > 5) result++;
        } else {
          addHistory(run, history);
          if (!runColor) result += countPatterns(history) * N3;
          runColor = at(i, j);
          run = 1;
        }
      }
      result += terminate(runColor, run, history) * N3;
    }
  }
  for (let y = 0; y < size - 1; y++)
    for (let x = 0; x < size - 1; x++) {
      const c = modules[y]![x];
      if (c === modules[y]![x + 1] && c === modules[y + 1]![x] && c === modules[y + 1]![x + 1])
        result += N2;
    }
  const dark = modules.flat().filter(Boolean).length;
  const total = size * size;
  return result + (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * N4;
}

const toRows = (dark: Uint8Array, size: number) =>
  Array.from({ length: size }, (_, y) => [...dark.subarray(y * size, (y + 1) * size)].map(Boolean));

const values = ['', 'HELLO WORLD', '0123456789', 'https://example.com/?q=1', 'é漢字 mixed'];
const levels: Level[] = ['L', 'M', 'Q', 'H'];

describe('getPenaltyScore', () => {
  const versions = Array.from({ length: 40 }, (_, i) => i + 1);
  it.each(versions)(
    'matches the upstream scoring for every mask and level at version %i',
    (version) => {
      for (const [i, level] of levels.entries()) {
        const value = values[(version + i) % values.length]!;
        const options = { level, minVersion: version, boostLevel: false };
        const scores = Array.from({ length: 8 }, (_, mask) => {
          const m = encode(value, { ...options, mask });
          const score = qrcodegen.getPenaltyScore(m.dark, m.size);
          expect(score, `${level} mask ${mask}`).toBe(referencePenalty(toRows(m.dark, m.size)));
          return score;
        });
        expect(encode(value, options).mask).toBe(scores.indexOf(Math.min(...scores)));
      }
    },
  );

  it('scores uniform and striped grids like the upstream scoring', () => {
    const size = 21;
    const grids = [
      new Uint8Array(size * size),
      new Uint8Array(size * size).fill(1),
      Uint8Array.from({ length: size * size }, (_, p) => (p % size) % 2),
      Uint8Array.from({ length: size * size }, (_, p) => [1, 0, 1, 1, 1, 0, 1][(p % size) % 7]!),
    ];
    for (const grid of grids)
      expect(qrcodegen.getPenaltyScore(grid, size)).toBe(referencePenalty(toRows(grid, size)));
  });
});
