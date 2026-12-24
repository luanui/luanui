const angularPlugin = require('./build/angular-plugin.cjs');
const webComponentPlugin = require('./build/web-component-plugin.cjs');

/** @type {import('@builder.io/mitosis').MitosisConfig} */
module.exports = {
  files: 'src/**',
  targets: ['angular', 'react', 'vue', 'svelte', 'webcomponent'],
  dest: 'output',
  commonOptions: {
    typescript: true,
  },
  options: {
    // Angular rejects the default, which declares components in modules. See research R2.
    angular: { standalone: true, plugins: [angularPlugin] },
    webcomponent: { plugins: [webComponentPlugin] },
  },
};
