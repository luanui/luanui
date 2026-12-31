// Used only by the generated Web Components. See build/web-component-plugin.cjs.

interface Element extends HTMLElement {
  props: Record<string, unknown>;
  update(): void;
}

// A server has no `HTMLElement`, and only imports the elements without ever making one.
export const Base = (globalThis.HTMLElement || class {}) as typeof HTMLElement;

export function setAttr(element: HTMLElement, name: string, value: unknown): void {
  if (value === undefined || value === null || value === false) element.removeAttribute(name);
  else element.setAttribute(name, value === true ? '' : String(value));
}

/** Keeps the options that were set before the browser knew the element. */
export function adoptOptions(element: HTMLElement, options: string[]): void {
  const target = element as unknown as Record<string, unknown>;
  for (const option of options) {
    if (Object.prototype.hasOwnProperty.call(target, option)) {
      const value = target[option];
      delete target[option];
      target[option] = value;
    }
  }
}

/** Registers an element whose options are properties and, except for events, attributes. */
export function define(name: string, type: CustomElementConstructor, options: string[]): void {
  if (!globalThis.customElements || customElements.get(name)) return;
  const attributes: Record<string, string> = {};
  for (const option of options) {
    Object.defineProperty(type.prototype, option, {
      configurable: true,
      get(this: Element) {
        return this.props[option];
      },
      set(this: Element, value: unknown) {
        this.props[option] = value;
        if (this.isConnected) this.update();
      },
    });
    if (!/^on[A-Z]/.test(option)) {
      attributes[option.toLowerCase()] = option;
      attributes[option.replace(/[A-Z]/g, '-$&').toLowerCase()] = option;
    }
  }
  Object.defineProperty(type, 'observedAttributes', { value: Object.keys(attributes) });
  type.prototype.attributeChangedCallback = function (
    this: Record<string, unknown>,
    attribute: string,
    _previous: string | null,
    value: string | null,
  ) {
    this[attributes[attribute]] = value;
  };
  customElements.define(name, type);
}
