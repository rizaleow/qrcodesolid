import solid from 'unplugin-solid/rolldown';
import { defineConfig, type UserConfig } from 'tsdown';

const shared: UserConfig = {
  format: 'esm' as const,
  outDir: 'dist',
  fixedExtension: false,
  deps: { neverBundle: [/^solid-js/, /^@solidjs\//] },
};

export default defineConfig([
  {
    ...shared,
    entry: { index: 'src/index.ts', payload: 'src/payload/index.ts' },
    dts: true,
    clean: true,
    plugins: [solid({ ssr: false })],
  },
  { ...shared, entry: { server: 'src/index.ts' }, plugins: [solid({ ssr: true })] },
]);
