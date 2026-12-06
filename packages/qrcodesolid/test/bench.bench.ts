import { expect, test } from 'vitest';
import { encode, type EncodeOptions } from '../src/core/encode';
import { toGeometryDesign, toPaints, type QRCodeOptions } from '../src/core/options';
import { buildGeometry, paintScene } from '../src/core/scene';
import { dots, square } from '../src/shapes/modules';

const value = 'x'.repeat(1200);
// A fixed mask skips the 8-mask penalty search, which dominates encode at version 40.
const cases: [string, QRCodeOptions['modules'], EncodeOptions][] = [
  ['square', square, { level: 'L', minVersion: 40 }],
  ['dots', dots, { level: 'L', minVersion: 40 }],
  ['square, mask 0', square, { level: 'L', minVersion: 40, mask: 0 }],
];

for (const [name, modules, encoding] of cases) {
  test(`encode + buildGeometry + paintScene at version 40 (${name})`, async ({ bench }) => {
    const options: QRCodeOptions = { value, modules };
    expect(encode(value, encoding).version).toBe(40);
    await bench(name, () => {
      const matrix = encode(value, encoding);
      paintScene(buildGeometry(matrix, toGeometryDesign(options)), toPaints(options));
    }).run();
  });
}
