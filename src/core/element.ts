// Used only by the generated Web Components. See build/web-component-plugin.cjs.

interface Element extends HTMLElement {
  props: Record<string, unknown>;
  update(): void;
  connectedCallback(): void;
  disconnectedCallback(): void;
}

// A server has no `HTMLElement`, and only imports the elements without ever making one.
export const Base = (globalThis.HTMLElement || class {}) as typeof HTMLElement;

export function setAttr(element: HTMLElement, name: string, value: unknown): void {
  if (value === undefined || value === null || value === false) element.removeAttribute(name);
  else element.setAttribute(name, value === true ? '' : String(value));
}

/** Keeps the options that were set before the browser knew the element. */
function adoptOptions(element: HTMLElement, options: string[]): void {
  const target = element as unknown as Record<string, unknown>;
  for (const option of options) {
    if (Object.prototype.hasOwnProperty.call(target, option)) {
      const value = target[option];
      delete target[option];
      target[option] = value;
    }
  }
}

/**
 * The browser disconnects and connects again an element that is only moved. Building it again would
 * lose what the person has written, drawn or chosen, so it is built once, and released only when it
 * is still out of the page after what took it out has finished.
 */
function keep(element: Element, options: string[]): void {
  const { connectedCallback: build, disconnectedCallback: release } = element;
  const built = new WeakSet<Element>();
  element.connectedCallback = function () {
    if (!built.has(this)) {
      built.add(this);
      adoptOptions(this, options);
      return build.call(this);
    }
    // What was open has left the top of the page, and a form may now be heard somewhere else.
    for (const node of this.querySelectorAll('*')) {
      node.dispatchEvent(new Event('lu-moved'));
      if (node.matches('dialog[class^="lu-"]')) (node as HTMLDialogElement).close();
    }
    // Options given while it was out of the page.
    this.update();
  };
  element.disconnectedCallback = function () {
    queueMicrotask(() => {
      if (!this.isConnected && built.delete(this)) release.call(this);
    });
  };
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
  keep(type.prototype as Element, options);
  customElements.define(name, type);
}
