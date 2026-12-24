const swap = require('./swap.cjs');

/** Makes element references available before the first options arrive. */
module.exports = () => ({
  code: {
    post: (code) =>
      code.includes('@ViewChild(')
        ? swap(code, /@ViewChild\(("[^"]+")\)/g, '@ViewChild($1, { static: true })')
        : code,
  },
});
