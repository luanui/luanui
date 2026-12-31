import { describe, expect, test } from 'vitest';
import angularPlugin from '../../build/angular-plugin.cjs';
import webComponentPlugin from '../../build/web-component-plugin.cjs';

const generated = `
class DateInput extends HTMLElement {
  constructor() {
    this.componentProps = ["value", "onValueChange"];
  }
  connectedCallback() {
    this.getAttributeNames().forEach((attr) => {
      const jsVar = attr.replace(/-/g, "");
      const regexp = new RegExp(jsVar, "i");
      this.componentProps.forEach((prop) => {
        if (regexp.test(prop)) {
          this.props[prop] = this.getAttribute(attr);
        }
      });
    });

    this._root.innerHTML = "";
  }
  onMount() {
    follow(self._field);
  }
  onUpdate() {
    const __hasChange = __prev.find((val, index) => val !== __next[index]);
    if (__hasChange !== undefined) {
    }
  }
  update() {
    this.render();
    this.onUpdate();
  }
  render() {
    // grab previous input state
    const preStateful = this.getStateful(this._root);
    const preValues = this.prepareHydrate(preStateful);

    this.updateBindings();

    // hydrate input state
    if (preValues.length) {
      const nextStateful = this.getStateful(this._root);
      this.hydrateDom(preValues, nextStateful);
    }
  }

  getStateful(el) {
    return [];
  }
  prepareHydrate(stateful) {
    return stateful;
  }
  hydrateDom(preValues, stateful) {
    return stateful;
  }

  updateBindings() {
    el.setAttribute("id", this.props.inputId);
  }
}

customElements.define("date-input", DateInput);
`;

describe('Web Components plugin', () => {
  const run = webComponentPlugin().code.post;
  const fixed = run(generated);

  test('attributes with no value are removed instead of written', () => {
    expect(fixed).toContain('setAttr(el, "id", this.props.inputId)');
    expect(fixed).not.toContain('el.setAttribute(');
  });

  test('options are not read by partial names, and are listed only for `define`', () => {
    expect(fixed).not.toContain('regexp');
    expect(fixed).not.toContain('componentProps');
  });

  test('a helper that is never called is left out, with what only it used', () => {
    const helper = `
  destroyAnyNodes() {
    this.nodesToDestroy.forEach((el) => el.remove());
  }

  // Helper to render content
  renderTextNode(el, text) {
    this.nodesToDestroy.push(el);
  }
}`;
    const written = generated
      .replace(
        '  }\n  connectedCallback',
        `    // used to keep track of all nodes created by show/for
    this.nodesToDestroy = [];
    this.destroyAnyNodes(); // clean up
  }
  connectedCallback`,
      )
      .replace(/\n}\n\ncustomElements/, `\n${helper}\n\ncustomElements`);
    expect(run(written)).not.toMatch(/renderTextNode|nodesToDestroy|destroyAnyNodes/);
    // One that is shown and hidden keeps its nodes, and one that writes text keeps the helper.
    const shown = written.replace('this.updateBindings();', 'this.nodesToDestroy.push(child);');
    expect(run(shown)).toContain('destroyAnyNodes() {');
    expect(run(shown)).not.toContain('renderTextNode');
    const text = written.replace('this.updateBindings();', 'this.renderTextNode(el, text);');
    expect(run(text)).toContain('renderTextNode(el, text) {');
  });

  test('a change from an undefined value is noticed', () => {
    expect(fixed).toContain('__prev.some(');
    expect(fixed).toContain('if (__hasChange) {');
  });

  test('a new value is not overwritten by the text already in the field', () => {
    expect(fixed).not.toMatch(/preValues|getStateful|hydrate/i);
  });

  test('changes made while updating are shown', () => {
    expect(fixed).toMatch(/this\.onUpdate\(\);\s+this\.render\(\);/);
  });

  test('the element is used when it starts, not the window', () => {
    expect(fixed).toMatch(/onMount\(\) \{\s+const self = this;/);
  });

  test('the element has the prefix and receives its options as properties', () => {
    expect(fixed).toContain('define("lu-date-input", DateInput, ["value", "onValueChange"]);');
    expect(fixed).toMatch(/^import \{ Base, define, setAttr \} from "\.\.\/core\/element";/);
  });

  test('the element is exported, as the index expects', () => {
    // Not `HTMLElement` itself, which a server does not have.
    expect(fixed).toContain('export default class DateInput extends Base');
  });

  test('a component that draws no field keeps its input state', () => {
    const drawn = run(
      generated.replace(/el\.setAttribute\(/g, 'el.toggle(').replace(/getStateful/g, 'x'),
    );
    expect(drawn).toContain('const preValues');
  });

  test('a missing pattern stops the build', () => {
    expect(() => run(generated.replace('__prev.find(', '__prev.other('))).toThrow(
      /pattern not found/,
    );
  });
});

describe('Angular plugin', () => {
  const run = angularPlugin().code.post;

  test('the field is available before the first change is received', () => {
    expect(run('@ViewChild("field") field!: ElementRef;')).toBe(
      '@ViewChild("field", { static: true }) field!: ElementRef;',
    );
  });

  test('a component without references is not changed', () => {
    expect(run('class Label {}')).toBe('class Label {}');
  });

  test('a missing pattern stops the build', () => {
    expect(() => run('@ViewChild(field) field;')).toThrow(/pattern not found/);
  });
});
