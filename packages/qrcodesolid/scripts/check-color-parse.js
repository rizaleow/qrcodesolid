// Checks the `#color-parse` import map from the built package: the `development` condition gets
// the parser, and the default gets the stub. Node resolves `#` imports from the package directory.
import { execFileSync } from 'node:child_process';

const packageRoot = new URL('..', import.meta.url).pathname;
const probe = `
  await import('./dist/server.js');
  const { parseColor } = await import('#color-parse');
  console.log(JSON.stringify(parseColor('rebeccapurple')));
`;
const parse = (...flags) =>
  execFileSync('node', [...flags, '--input-type=module', '-e', probe], {
    cwd: packageRoot,
    encoding: 'utf8',
  }).trim();

const development = parse('--conditions=development');
const production = parse();
if (development !== '[102,51,153]' || production !== 'null') {
  console.error(`#color-parse: development gave ${development}, default gave ${production}.`);
  process.exit(1);
}
console.log('#color-parse: development parses named colours, default uses the stub.');
