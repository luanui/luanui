const swap = require('./swap.cjs');

// What the callback of an option receives, or `void` when it receives nothing.
const PAYLOAD = `type Payload<Listener> = Listener extends (...args: infer Args) => unknown
  ? Args extends [infer Value, ...unknown[]]
    ? Value
    : void
  : never;`;

/** Makes element references available before the first options arrive, and types the events. */
module.exports = () => ({
  code: {
    post: (source) => {
      let code = source;
      if (code.includes('@ViewChild(')) {
        code = swap(code, /@ViewChild\(("[^"]+")\)/g, '@ViewChild($1, { static: true })');
      }
      // Every event was declared as `any`, although the option of the same name says what it gives.
      if (code.includes('@Output()')) {
        const props = /import type \{[^}]*?\b(\w+Props)\b[^}]*\} from "\.\/types";/.exec(code)?.[1];
        code = swap(
          code,
          /@Output\(\) (\w+) = new EventEmitter<any>\(\);/g,
          `@Output() $1 = new EventEmitter<Payload<${props}["$1"]>>();`,
        );
        code = swap(code, /^@Component\(/m, `${PAYLOAD}\n\n@Component(`);
      }
      return code;
    },
  },
});
