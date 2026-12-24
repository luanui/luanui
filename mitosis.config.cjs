/** @type {import('@builder.io/mitosis').MitosisConfig} */
module.exports = {
  files: 'src/**',
  targets: ['angular', 'react', 'vue', 'svelte', 'webcomponent'],
  dest: 'output',
  commonOptions: {
    typescript: true,
  },
  options: {},
};
