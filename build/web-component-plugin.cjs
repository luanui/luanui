const swap = require('./swap.cjs');

/** Corrects the defects of the generated elements listed in research R3 of 001-date-time-inputs. */
module.exports = () => ({
  code: {
    post: (source) => {
      let code = source;
      const fix = (pattern, replacement) => {
        code = swap(code, pattern, replacement);
      };
      const options = /this\.componentProps = (\[[^\]]*\]);/.exec(code)[1];

      // A component that draws no field itself, such as the Toaster, has no input state to restore.
      const typed = code.includes('<input') || code.includes('getStateful');

      // An option without a value must not become the text "undefined".
      if (code.includes('el.setAttribute(')) fix(/el\.setAttribute\(/g, 'setAttr(el, ');
      // Attribute names were compared partially, so "value" also matched "onValueChange". The options
      // are read by `define`, which also receives their only list.
      fix(/\n {4}this\.getAttributeNames\(\)\.forEach[\s\S]*?\n {4}\}\);/, '');
      fix(/\n[^\n]*this\.componentProps = \[[^\]]*\];/, '');
      // Restoring the previous text would undo a new value from the application.
      if (typed) {
        fix(
          / *\/\/ grab previous input state\s+const preStateful[^;]*;\s+const preValues[^;]*;\n/,
          '',
        );
        fix(/ *\/\/ hydrate input state\s+if \(preValues\.length\) \{[\s\S]*?\n {4}\}\n/, '');
        fix(/\n {2}getStateful\(el\) \{[\s\S]*?(?=\n {2}updateBindings\(\))/, '');
      }
      // Written in every element, even in the ones that never call it.
      if (code.split('renderTextNode(').length === 2) {
        fix(/\n {2}\/\/ Helper to render content\n {2}renderTextNode[\s\S]*?\n {2}\}/, '');
        // Without content that is shown and hidden, there are no nodes to keep and remove.
        if (!code.includes('nodesToDestroy.push')) {
          fix(/[^\n]*show\/for\n[^\n]*this\.nodesToDestroy = \[\];\n/, '');
          fix(/[^\n]*this\.destroyAnyNodes\(\);[^\n]*\n/g, '');
          fix(/\n {2}destroyAnyNodes\(\) \{[\s\S]*?\n {2}\}\n/, '');
        }
      }
      // A change from an undefined value was not noticed.
      fix(/__prev\.find\(/g, '__prev.some(');
      fix(/__hasChange !== undefined/g, '__hasChange');
      // Of assignments in a row, only the last one needs to show the state. Each one drew the element.
      code = code.replace(
        /\n *self\.update\(\);(?=\n *self\.state\.\w+ = (?:(?!;\n)[\s\S])*;\n *self\.update\(\);)/g,
        '',
      );
      // Only used to restore the previous text, which is not done.
      if (typed) code = code.replace(/\s+data-dom-state="[^"]*"/g, '');
      // The names of the listeners are long, and a minifier keeps the names of properties.
      const listeners = new Map();
      code = code.replace(/\bthis\.(on[A-Z]\w*\d+\w+)/g, (_, name) => {
        if (!listeners.has(name)) listeners.set(name, `_${listeners.size}`);
        return `this.${listeners.get(name)}`;
      });
      // The options that each update hook watches were written twice.
      const watched = [];
      code = code.replace(/\}\)\(self\.updateDeps\[(\d+)\], (\[[\s\S]*?\])\);/g, (_, at, list) => {
        watched[at] = list;
        return `})(self.updateDeps[${at}], self.deps${at}());`;
      });
      if (watched.length) {
        const calls = watched.map((_, at) => `this.deps${at}()`);
        const methods = watched.map(
          (list, at) => `\n  deps${at}() {\n    const self = this;\n    return ${list};\n  }\n`,
        );
        fix(/this\.updateDeps = \[[\s\S]*?\n {4}\];/, () => `this.updateDeps = [${calls}];`);
        fix(/\n {2}connectedCallback\(\) \{/, (found) => methods.join('') + found);
      }
      // What is written again for each node, listener and hook is kept in one place.
      code = code
        .replace(
          /el\.removeEventListener\("(\w+)", (this\.\w+)\);\s*el\.addEventListener\("\1", \2\);/g,
          'listen(el, "$1", $2);',
        )
        .replace(
          /this\._root\s*\.querySelectorAll\("\[data-el='([\w-]+)'\]"\)\s*\.forEach\(\(el\) => \{/g,
          'each(this._root, "$1", (el) => {',
        )
        .replace(
          /\(function \(__prev, __next\) \{\s*const __hasChange = __prev\.some\(\(val, index\) => val !== __next\[index\]\);\s*if \(__hasChange\) \{([\s\S]*?)self\.updateDeps\[(\d+)\] = __next;\s*\}\s*\}\)\(self\.updateDeps\[\d+\], (self\.deps\d+\(\))\);/g,
          'if (changed(self.updateDeps, $2, $3)) {$1}',
        );
      // Fields alike, as the two of a period, get one listener of each event between them.
      const first = new Map();
      const alias = new Map();
      code = code.replace(
        /this\._(\d+) = \(event\) => \{\s*this\.state\.(\w+)\(event\);\s*\};/g,
        (_, at, name) => {
          if (first.has(name)) {
            alias.set(at, first.get(name));
            return '';
          }
          first.set(name, at);
          return `this._${at} = (event) => this.state.${name}(event);`;
        },
      );
      code = code.replace(/\bthis\._(\d+)\b/g, (found, at) =>
        alias.has(at) ? `this._${alias.get(at)}` : found,
      );
      // Changes made by update hooks were not shown.
      fix(/this\.onUpdate\(\);/, 'this.onUpdate();\n    this.render();');
      // The generated index imports the element, which was not exported.
      fix(/\nclass (\w+) extends HTMLElement/, '\nexport default class $1 extends Base');
      // Without this, "self" is the window.
      fix(/onMount\(\) \{/, 'onMount() {\n    const self = this;');
      fix(
        /customElements\.define\("([^"]+)", (\w+)\);/,
        (_, name, type) => `define("lu-${name}", ${type}, ${options.replace(/\s+/g, ' ')});`,
      );
      const helpers = ['listen', 'each', 'changed'].filter((name) => code.includes(`${name}(`));
      const imports = ['Base', 'define', 'setAttr', ...helpers].join(', ');
      return `import { ${imports} } from "../core/element";\n` + code;
    },
  },
});
