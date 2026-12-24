import { svelte } from '@sveltejs/vite-plugin-svelte';
import vue from '@vitejs/plugin-vue';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// V8 coverage is only available in Chromium. Every other run uses the three browsers.
const measuring = process.argv.includes('--coverage');
const browsers = measuring ? (['chromium'] as const) : (['chromium', 'firefox', 'webkit'] as const);

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'build', environment: 'node', include: ['tests/build/**/*.test.ts'] } },
      {
        plugins: [vue(), svelte({ configFile: false })],
        test: {
          name: 'browser',
          include: ['tests/{core,scenarios}/**/*.test.ts', 'packages/*/tests/**/*.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: browsers.map((browser) => ({ browser })),
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      // The React output stands in for the .lite.tsx source, which never runs. See research R5.
      include: [
        'build/**/*.{cjs,mjs}',
        'src/core/**/*.ts',
        'output/react/src/**/*.tsx',
        'packages/*/src/**/*.ts',
      ],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});
