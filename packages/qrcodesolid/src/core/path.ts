import { coord } from '../shapes/types.ts';

/** The axis each argument of an absolute command moves along: x, y, or none (-). */
const axes: Record<string, string> = {
  M: 'xy',
  L: 'xy',
  T: 'xy',
  H: 'x',
  V: 'y',
  C: 'xyxyxy',
  S: 'xyxy',
  Q: 'xyxy',
  A: '-----xy',
  Z: '',
};
const numberPattern = /^[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/i;
const flagPattern = /^[\s,]*([01])/;

/**
 * Moves SVG path data by (dx, dy). Relative commands keep their values; absolute commands and
 * the first pair of a leading `m` move.
 */
export function translatePath(d: string, dx: number, dy: number): string {
  if (!dx && !dy) return d;
  let first = true;
  return d.replace(/([a-df-z])([^a-df-z]*)/gi, (_, command: string, args: string) => {
    const leadingMove = first && command === 'm';
    first = false;
    const upper = command.toUpperCase();
    if (command !== upper && !leadingMove) return command + args;
    const pattern = leadingMove ? 'xy' : axes[upper]!;
    const values: string[] = [];
    for (let i = 0; ; i++) {
      const axis = pattern[i % pattern.length];
      const isFlag = upper === 'A' && (i % 7 === 3 || i % 7 === 4);
      const match = (isFlag ? flagPattern : numberPattern).exec(args);
      // A leading `m` moves its first pair only; later pairs are relative.
      if (!match || !axis || (leadingMove && i >= 2)) break;
      args = args.slice(match[0].length);
      const value = Number(match[1]);
      values.push(axis === 'x' ? coord(value + dx) : axis === 'y' ? coord(value + dy) : match[1]!);
    }
    return command + values.join(' ') + args;
  });
}
