import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

const conditions = ['browser', 'development'];

export default defineConfig({
  plugins: [solid()],
  test: {
    projects: [
      {
        extends: true,
        test: { name: 'unit', environment: 'node', include: ['test/**/*.test.ts'] },
      },
      {
        extends: true,
        resolve: { conditions },
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['test/**/*.test.tsx'],
          exclude: ['test/**/*.browser.test.tsx', 'test/ssr.test.tsx'],
          setupFiles: ['./vitest-setup.ts'],
        },
      },
      {
        // Own plugin instance: the plugin picks its server posture from this project's environment.
        extends: false,
        plugins: [solid()],
        test: { name: 'ssr', environment: 'node', include: ['test/ssr.test.tsx'] },
      },
      {
        extends: true,
        resolve: { conditions },
        test: {
          name: 'browser',
          include: ['test/**/*.browser.test.tsx'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
