import solid from 'unplugin-solid/rolldown';
import { defineConfig, type UserConfig } from 'tsdown';

const shared: UserConfig = {
  format: 'esm' as const,
  outDir: 'dist',
  fixedExtension: false,
  // `#color-parse` stays an import: the consumer's bundler picks the dev parser or the stub.
  deps: { neverBundle: [/^solid-js/, /^@solidjs\//, /^#color-parse$/] },
};

export default defineConfig([
  {
    ...shared,
    entry: {
      index: 'src/index.ts',
      payload: 'src/payload/index.ts',
      'color-parse': 'src/core/color-parse.ts',
      'color-parse-empty': 'src/core/color-parse-empty.ts',
    },
    dts: true,
    clean: true,
    plugins: [solid({ ssr: false })],
  },
  { ...shared, entry: { server: 'src/index.ts' }, plugins: [solid({ ssr: true })] },
]);
