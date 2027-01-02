import { svelte } from '@sveltejs/vite-plugin-svelte';
import vue from '@vitejs/plugin-vue';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import { renderAngular, renderSvelte } from './tests/hosts/server.mts';

// The zones of FR-067. `npm run test:zones` runs the conversions on a device set to each of them.
// The components only show what they give, so their scenarios are not repeated.
const zones = [
  'America/Sao_Paulo',
  'UTC',
  'America/New_York',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Pacific/Honolulu',
];
// The input follows the language of the browser, which must not be the one of this computer.
const device = (timezoneId?: string) =>
  playwright({ contextOptions: { locale: 'en-US', timezoneId } });

// V8 coverage is only available in Chromium, which runs everything. Firefox and WebKit run the
// scenarios, where the engines differ.
const measuring = process.argv.includes('--coverage');
const browsers = measuring ? (['chromium'] as const) : (['chromium', 'firefox', 'webkit'] as const);

export default defineConfig(({ mode }) => ({
  test: {
    projects: [
      { test: { name: 'build', environment: 'node', include: ['tests/build/**/*.test.ts'] } },
      {
        // Found only by the tests of the adapter, which would reload the page in the middle of a run.
        optimizeDeps: { include: ['@angular/forms', 'react-dom/server', 'vue/server-renderer'] },
        plugins: [vue(), svelte({ configFile: false })],
        test: {
          name: 'browser',
          include:
            mode === 'zones'
              ? ['tests/core/{calendar-date,date-time,formats,time,time-of-day}.test.ts']
              : ['tests/{core,scenarios}/**/*.test.ts', 'packages/*/tests/**/*.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: device(),
            commands: { renderAngular, renderSvelte },
            instances:
              mode === 'zones'
                ? zones.map((zone) => ({
                    browser: 'chromium' as const,
                    name: zone,
                    provider: device(zone),
                  }))
                : browsers.map((browser) => ({
                    browser,
                    ...(browser !== 'chromium' && { include: ['tests/scenarios/**/*.test.ts'] }),
                  })),
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      // The React output stands in for the .lite.tsx source, which never runs. See research R5.
      include: [
        'build/**/*.{cjs,mjs}',
        'src/{core,pickers,formats,addons,lookup,tag-input,toaster,time-range,data-table,schedule}/**/*.ts',
        'src/*-input/*.ts',
        'output/react/src/**/*.tsx',
        'packages/*/src/**/*.{ts,svelte}',
        'output/angular-compiled/packages/**/*.js',
      ],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
}));
