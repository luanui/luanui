import { svelte } from '@sveltejs/vite-plugin-svelte';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

export const root = fileURLToPath(new URL('../', import.meta.url));

/** Entry of the code generated for each target. Angular goes through its own compiler first. */
export const entries = {
  react: 'packages/react/src/index.ts',
  vue: 'packages/vue/src/index.ts',
  svelte: 'packages/svelte/src/index.ts',
  angular: 'output/angular-compiled/packages/angular/src/index.js',
  webcomponent: 'output/webcomponent/src/index.ts',
};

/** Joins the generated files of a target into one, leaving the framework out. */
export async function bundle(entry, options = {}) {
  const { minify = false, banner = '', define = {}, treeshake, separate, also = [] } = options;
  // The plugins read this to tell a production build apart. A test runner sets it to `test`, which
  // would leave development code and paths of this computer in the packages.
  process.env.NODE_ENV = 'production';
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
        lib: {
          // With separate files, others may be entries too, which keeps all they give.
          entry: separate ? [entry, ...also].map((file) => root + file) : root + entry,
          formats: ['es'],
          fileName: separate ? (...[, name]) => `${name}.js` : 'index',
        },
        rolldownOptions: {
          external: (id) => /^@?[a-z][\w-]+(\/|$)/i.test(id),
          treeshake,
          // Keeps each file of the generated code as a file.
          output: {
            banner,
            ...(separate && { preserveModules: true, preserveModulesRoot: separate }),
          },
        },
      },
    }),
  ].flat();
  // With separate files, gives each one with its name.
  return separate ? result.output : result.output[0].code;
}
