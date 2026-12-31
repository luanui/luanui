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
      return 'import { Base, define, setAttr } from "../core/element";\n' + code;
    },
  },
});
