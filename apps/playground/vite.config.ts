import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vitest/config';

const librarySource = (path: string) =>
  decodeURIComponent(new URL(`../../packages/qrcodesolid/src/${path}`, import.meta.url).pathname);

export default defineConfig({
  // Turnkey client mode: the plugin generates index.html and the mount around src/App.tsx.
  plugins: [solid({ start: true, diagnostics: true })],
  resolve: {
    // Library source, not dist: edits hot-reload without a build.
    alias: [
      { find: /^qrcodesolid$/, replacement: librarySource('index.ts') },
      { find: /^qrcodesolid\/payload$/, replacement: librarySource('payload/index.ts') },
      { find: /^#color-parse$/, replacement: librarySource('core/color-parse.ts') },
    ],
  },
  server: { host: '127.0.0.1', port: 13000, strictPort: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest-setup.ts'],
  },
  build: { target: 'esnext' },
});
