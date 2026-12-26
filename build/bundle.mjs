import { svelte } from '@sveltejs/vite-plugin-svelte';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

export const root = fileURLToPath(new URL('../', import.meta.url));

/** Entry of the code generated for each target. Angular goes through its own compiler first. */
export const entries = {
  react: 'output/react/src/index.ts',
  vue: 'packages/vue/src/index.ts',
  svelte: 'output/svelte/src/index.ts',
  angular: 'output/angular-compiled/packages/angular/src/index.js',
  webcomponent: 'output/webcomponent/src/index.ts',
};

/** Joins the generated files of a target into one, leaving the framework out. */
export async function bundle(entry, { minify = false, banner = '', define = {} } = {}) {
  const [result] = [
    await build({
      root,
      configFile: false,
      define,
      logLevel: 'error',
      plugins: [vue(), svelte({ configFile: false, onwarn: () => {} })],
      build: {
        write: false,
        minify,
        lib: { entry: root + entry, formats: ['es'], fileName: 'index' },
        rolldownOptions: {
          external: (id) => /^@?[a-z][\w-]+(\/|$)/i.test(id),
          output: { banner },
        },
      },
    }),
  ].flat();
  return result.output[0].code;
}
