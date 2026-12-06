import qrcodegen from './qrcodegen.ts';

const { QrCode, QrSegment } = qrcodegen;

export type Level = 'L' | 'M' | 'Q' | 'H';
/** An array encodes its strings in order, each in its own mode. */
export type QRValue = string | readonly string[];

export interface EncodeOptions {
  level?: Level;
  minVersion?: number;
  maxVersion?: number;
  /** -1 picks the best mask, 0-7 forces one. */
  mask?: number;
  boostLevel?: boolean;
}

export const Region = { Data: 0, Finder: 1, Alignment: 2, Timing: 3, Format: 4 } as const;
export type Region = (typeof Region)[keyof typeof Region];

/**
 * `encode` caches matrices and returns the same frozen object for the same input.
 * Do not write to `dark` or `region`: a change would reach every later caller.
 */
export interface QRMatrix {
  readonly size: number;
  readonly version: number;
  readonly level: Level;
  readonly mask: number;
  readonly dark: Uint8Array;
  readonly region: Uint8Array;
  /** Top-left corner of each 7x7 finder pattern. */
  readonly finders: readonly (readonly [number, number])[];
}

export class QRCapacityError extends Error {
  constructor(
    readonly version: number,
    readonly level: Level,
    /** Sum of segment character counts (characters or bytes, by mode). */
    readonly dataLength: number,
  ) {
    super(`Data too long for QR version ${version} at level ${level}`);
    this.name = 'QRCapacityError';
  }
}

const eccByLevel = {
  L: QrCode.Ecc.LOW,
  M: QrCode.Ecc.MEDIUM,
  Q: QrCode.Ecc.QUARTILE,
  H: QrCode.Ecc.HIGH,
};
const levelByOrdinal: Level[] = ['L', 'M', 'Q', 'H'];

export function isDark(m: QRMatrix, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < m.size && y < m.size && m.dark[y * m.size + x] === 1;
}

function makeSegments(value: QRValue): qrcodegen.QrSegment[] {
  if (typeof value === 'string') return QrSegment.makeSegments(value);
  return value.flatMap((v) => QrSegment.makeSegments(v));
}

function markRegions(qr: qrcodegen.QrCode): Uint8Array {
  const { size, version } = qr;
  const region = new Uint8Array(size * size);
  const inFinder = (x: number, y: number) =>
    (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r: number = Region.Data;
      if (inFinder(x, y)) r = Region.Finder;
      else if (
        (y === 8 && x !== 6 && (x <= 8 || x >= size - 8)) ||
        (x === 8 && y !== 6 && (y <= 8 || y >= size - 8))
      )
        r = Region.Format;
      else if (
        version >= 7 &&
        ((x < 6 && y >= size - 11 && y < size - 8) || (y < 6 && x >= size - 11 && x < size - 8))
      )
        r = Region.Format;
      else if (x === 6 || y === 6) r = Region.Timing;
      region[y * size + x] = r;
    }
  }
  const pos = qr.getAlignmentPatternPositions();
  const last = pos.length - 1;
  pos.forEach((cy, i) =>
    pos.forEach((cx, j) => {
      if ((i === 0 && (j === 0 || j === last)) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) region[(cy + dy) * size + cx + dx] = Region.Alignment;
    }),
  );
  return region;
}

const cacheSize = 16;
/** Recent matrices by input, oldest first: a Map keeps insertion order. */
const cache = new Map<string, QRMatrix>();

/**
 * Encodes `value` into a module matrix, without Solid.
 * Repeat calls with the same input return the cached object; see `QRMatrix`.
 * `level` defaults to `'L'` here. The components default to `'M'`, or `'Q'` with a logo.
 * @throws {QRCapacityError} when the data does not fit `maxVersion`.
 * @throws {RangeError} when `minVersion` exceeds `maxVersion`, or a version or mask is out of range.
 */
export function encode(value: QRValue, options: EncodeOptions = {}): QRMatrix {
  const { level = 'L', minVersion = 1, maxVersion = 40, mask = -1, boostLevel = true } = options;
  const key = JSON.stringify([value, level, minVersion, maxVersion, mask, boostLevel]);
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const matrix = encodeUncached(value, level, minVersion, maxVersion, mask, boostLevel);
  cache.set(key, matrix);
  if (cache.size > cacheSize) cache.delete(cache.keys().next().value!);
  return matrix;
}

function encodeUncached(
  value: QRValue,
  level: Level,
  minVersion: number,
  maxVersion: number,
  mask: number,
  boostLevel: boolean,
): QRMatrix {
  if (minVersion > maxVersion)
    throw new RangeError(`minVersion (${minVersion}) must not exceed maxVersion (${maxVersion})`);
  const segments = makeSegments(value);
  let qr: qrcodegen.QrCode;
  try {
    qr = QrCode.encodeSegments(
      segments,
      eccByLevel[level],
      minVersion,
      maxVersion,
      mask,
      boostLevel,
    );
  } catch (e) {
    if (e instanceof RangeError && e.message === 'Data too long') {
      const dataLength = segments.reduce((n, s) => n + s.numChars, 0);
      throw new QRCapacityError(maxVersion, level, dataLength);
    }
    throw e;
  }
  const { size } = qr;
  const dark = new Uint8Array(size * size);
  qr.getModules().forEach((row, y) => row.forEach((on, x) => (dark[y * size + x] = on ? 1 : 0)));
  return Object.freeze<QRMatrix>({
    size,
    version: qr.version,
    level: levelByOrdinal[qr.errorCorrectionLevel.ordinal],
    mask: qr.mask,
    dark,
    region: markRegions(qr),
    finders: Object.freeze([
      Object.freeze([0, 0] as const),
      Object.freeze([size - 7, 0] as const),
      Object.freeze([0, size - 7] as const),
    ]),
  });
}
