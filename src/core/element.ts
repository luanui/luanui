// Used only by the generated Web Components. See build/web-component-plugin.cjs.

import { stillOwed, valueKey } from './codec';

interface Element extends HTMLElement {
  /** What was delivered to the application and it has not written back, from the oldest. */
  owed?: string[];
  owedAt?: number;
  props: Record<string, unknown>;
  state: Record<string, unknown>;
  pendingUpdate?: boolean;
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

/** The same listener is taken off first, which puts it after the others, as on each drawing before. */
export function listen(
  element: HTMLElement | globalThis.Element,
  type: string,
  listener: EventListener,
): void {
  element.removeEventListener(type, listener);
  element.addEventListener(type, listener);
}

/** Runs for each element of the markup with a name. */
export function each(root: ParentNode, name: string, run: (element: HTMLElement) => void): void {
  root.querySelectorAll<HTMLElement>(`[data-el='${name}']`).forEach(run);
}

/** Says whether what an update hook watches is other than the last time, and keeps it. */
export function changed(all: unknown[][], at: number, next: unknown[]): boolean {
  const some = all[at].some((value, index) => value !== next[index]);
  if (some) all[at] = next;
  return some;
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
      // Enter that nothing in the element takes sends the form: what comes next is not an echo.
      this.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.defaultPrevented) this.owed = [];
      });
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

interface Listener {
  (change: { value: unknown }): void;
  /** The one the application gave, when this one notes what it is told. */
  given?: Listener;
}

/** Notes each value told to the application, which may write it back. */
function noting(element: Element, given: Listener): Listener {
  const noted: Listener = (change) => {
    const { onValueChange } = element.props;
    // What `onChange` tells was already told by `onValueChange`, when there is one.
    if (!onValueChange || onValueChange === noted) {
      const owed = (element.owed = stillOwed(element.owed || [], element.owedAt));
      element.owedAt = Date.now();
      // An application that never writes back does not need them all.
      if (owed.push(valueKey(change.value)) > 100) owed.shift();
    }
    given(change);
  };
  noted.given = given;
  return noted;
}

/**
 * What the element does with a value before it is its option. A value may be written back late, as
 * after a server, and the rule is that of `createSync`: while the person is in the element, one that
 * it delivered and has not had back yet is such an echo. Says whether the value is to be ignored.
 */
function receive(element: Element, value: unknown): boolean {
  const owed = element.owed || [];
  const key = valueKey(value);
  const inside = element.contains((element.getRootNode() as Document).activeElement);
  const at = inside && stillOwed(owed, element.owedAt).includes(key) ? owed.indexOf(key) : -1;
  if (at >= 0) {
    // The older ones will not come anymore. With newer ones on the way, this one is late.
    owed.splice(0, at + 1);
    return owed.length > 0;
  }
  element.owed = [];
  // `value = null` must empty the element even when it was already `null`, as the person may have
  // written since. A moment without a value makes the null that follows news to it. What delivers no
  // value yet is kept, or writing each change back would erase what is being typed. The same goes for
  // the value given last, when the person has since delivered another that was never written back.
  const again =
    owed.length && owed[owed.length - 1] !== key && valueKey(element.props.value) === key;
  if (value === null || again) {
    const { state } = element;
    // The date fields keep what they show. A period without both ends delivers nothing.
    if (state.known && state.known !== '|') state.received = state.known = '?';
    element.props.value = undefined;
    element.update();
  }
  return false;
}

/** Registers an element whose options are properties and, except for events, attributes. */
export function define(name: string, type: CustomElementConstructor, options: string[]): void {
  if (!globalThis.customElements || customElements.get(name)) return;
  const attributes: Record<string, string> = {};
  for (const option of options) {
    Object.defineProperty(type.prototype, option, {
      configurable: true,
      get(this: Element) {
        const held = this.props[option] as Listener | undefined;
        return held?.given || held;
      },
      set(this: Element, value: unknown) {
        if (option === 'value') {
          if (this.isConnected && receive(this, value)) return;
        } else if (/^on(Value)?Change$/.test(option) && typeof value === 'function') {
          value = noting(this, value as Listener);
        } else if (option === 'fieldRef' && !this.props.fieldRef) {
          // The element gives its field when it is built, so one that arrives later gets it here.
          const field = this.querySelector('[data-ref$="ield"]');
          if (field) (value as ((field: Element) => void) | undefined)?.(field as Element);
        }
        this.props[option] = value;
        if (!this.isConnected) return;
        // An element that is drawing itself would ignore this, as for a value written from `onChange`.
        if (this.pendingUpdate) queueMicrotask(() => this.update());
        else this.update();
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
