const swap = require('./swap.cjs');

// `useEffect` may run a task after the component is drawn. A key pressed in between is handled first,
// and the effect, which still holds the state from before it, then writes the old text over what was
// typed. A layout effect runs before anything else can happen. A server has no layout, and React 18
// warns about asking for one there. Chosen by position, as the server never runs in a browser.
const HOOK = `const useUpdate = [useEffect, useLayoutEffect][Number(typeof window !== "undefined")];`;

/** Runs what the components do after they are drawn before the next event. */
module.exports = () => ({
  code: {
    post: (source) => {
      let code = swap(source, /\buseEffect\(\(\) =>/g, 'useUpdate(() =>');
      code = swap(
        code,
        /import \{([^}]*\buseEffect) \} from "react";/,
        (_, names) => `import {${names}, useLayoutEffect } from "react";\n\n${HOOK}`,
      );
      return code;
    },
  },
});
