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
          exclude: ['test/**/*.browser.test.tsx'],
          setupFiles: ['./vitest-setup.ts'],
        },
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
