// Strict ESM resolvers, such as webpack with `fullySpecified`, need the file extension on every
// relative import in the `solid` export. Fails when dist/source has an import without one.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../dist/source', import.meta.url).pathname;
const specifier = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g;
const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) =>
  /\.jsx?$/.test(f),
);
const missing = files.flatMap((file) =>
  [...readFileSync(join(root, file), 'utf8').matchAll(specifier)]
    .map((match) => match[1])
    .filter((path) => !/\.jsx?$/.test(path))
    .map((path) => `dist/source/${file}: ${path}`),
);

if (files.length === 0) throw new Error('No files in dist/source: run the build first.');
if (missing.length > 0) {
  console.error(`Relative imports without a file extension:\n${missing.join('\n')}`);
  process.exit(1);
}
console.log(`dist/source: ${files.length} files, every relative import has an extension.`);
