// A component drawn by a controller on the page of each target, handled as a person would.
import { afterEach, describe, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  mountMaskedInput,
  unmountMaskedInput,
  updateMaskedInput,
} from '../../src/masked-input/masked-field';
import {
  mountAttachmentInput,
  unmountAttachmentInput,
  updateAttachmentInput,
} from '../../src/attachment-input/attachment-field';
import {
  mountNumberInput,
  unmountNumberInput,
  updateNumberInput,
} from '../../src/number-input/number-field';
import {
  mountTimeRange,
  unmountTimeRange,
  updateTimeRange,
} from '../../src/time-range/range-field';
import { start as angular } from '../hosts/angular';
import { keepValue, type App, type Component, type Options, type Start } from '../hosts/host';
import { start as react } from '../hosts/react';
import { start as svelte } from '../hosts/svelte';
import { start as vue } from '../hosts/vue';
import { start as webcomponent } from '../hosts/webcomponent';

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Source {
  classes: string;
  /** Empty when the controller makes its own fields. */
  field: string;
  mount(link: any, root: HTMLElement, field: HTMLInputElement): void;

  update(link: any, config: any): void;
  unmount(link: any): void;
}

const sources: Partial<Record<Component, Source>> = {
  TimeRange: {
    classes: 'lu-date-input lu-time-range',
    field: '',
    mount: mountTimeRange,
    update: updateTimeRange,
    unmount: unmountTimeRange,
  },
  MaskedInput: {
    classes: 'lu-date-input lu-masked-input',
    field: 'lu-date-input__field',
    mount: mountMaskedInput,
    update: updateMaskedInput,
    unmount: unmountMaskedInput,
  },
  NumberInput: {
    classes: 'lu-date-input lu-number-input',
    field: 'lu-date-input__field',
    mount: mountNumberInput,
    update: updateNumberInput,
    unmount: unmountNumberInput,
  },
  AttachmentInput: {
    classes: 'lu-attachment-input',
    field: 'lu-attachment-input__field',
    mount: mountAttachmentInput,
    update: updateAttachmentInput,
    unmount: unmountAttachmentInput,
  },
};

/** The controllers of `src/`, on the page the components would draw. The other targets use a copy. */
const source: Start = (container, initial, component) => {
  const made = sources[component!]!;
  let options = { ...initial } as any;
  const root = document.createElement('div');
  root.className = [made.classes, options.rootClass].filter(Boolean).join(' ');
  root.dataset.size = options.size || 'medium';
  const field = document.createElement('input');
  if (component === 'AttachmentInput') field.type = 'file';
  field.className = made.field;
  field.autocomplete = 'off';
  if (options.inputId) field.id = options.inputId;
  if (made.field) root.append(field);
  container.append(root);
  const link = {};
  made.mount(link, root, field);
  const render = () => {
    const config = keepValue(options, (value) => {
      options = { ...options, value };
      render();
    });
    made.update(link, config);
  };
  render();
  if (made.field) {
    options.fieldRef?.(field);
    if (options.autoFocus) setTimeout(() => field.focus());
  }
  return {
    set(next) {
      options = { ...options, ...(next as object) };
      render();
    },
    remove() {
      if (made.field) options.fieldRef?.(null);
      made.unmount(link);
      root.remove();
    },
  };
};

const targets: Record<string, Start> = { source, react, vue, svelte, angular, webcomponent };

export interface Screen {
  form: HTMLFormElement;
  root: HTMLElement;
  field: HTMLInputElement;
  /** Events received by the application, by name. */
  events: Record<string, any[]>;
  /** The last change. */
  last(): any;
  set(options: object): Promise<void>;
  /** Places the cursor, or selects from `from` to `to`. */
  select(from: number, to?: number): void;
  /** Keys go to whatever has the focus, which starts in the field. */
  press(keys: string): Promise<void>;
  paste(text: string): Promise<void>;
  click(target: string | Element): Promise<void>;
  leave(): Promise<void>;
  settle(): Promise<void>;
  find<Type extends Element = HTMLElement>(selector: string): Type;
  all(selector: string): HTMLElement[];
  /** What the form would send. */
  sent(): string[];
  remove(): void;
}

export async function settle() {
  for (let round = 0; round < 3; round++) {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  }
}

const eventNames = ['onValueChange', 'onChange', 'onFocus', 'onBlur', 'onError', 'onRefuse'];

export type Open = (options?: object) => Promise<Screen>;

type Scenarios = (name: string, component: Component, scenarios: (open: Open) => void) => void;

/** For what connects a component to a framework, such as values, events and templates. */
export const inEveryTarget: Scenarios = (...given) => describeIn(targets, ...given);

/** For behavior, which is in the controllers of `src/`. */
export const inSource: Scenarios = (...given) => describeIn({ source }, ...given);

function describeIn(
  targets: Record<string, Start>,
  name: string,
  component: Component,
  scenarios: (open: Open) => void,
): void {
  describe.each(Object.entries(targets))(`${name} in %s`, (_target, start) => {
    let app: App | undefined;

    afterEach(() => {
      app?.remove();
      app = undefined;
      document.body.innerHTML = '';
      vi.restoreAllMocks();
    });

    scenarios(async (options = {}) => {
      const form = document.createElement('form');
      form.addEventListener('submit', (event) => event.preventDefault());
      const container = document.createElement('div');
      form.append(container);
      document.body.append(form);
      const events: Record<string, any[]> = {};
      const listeners: Record<string, unknown> = {};
      const given = options as Record<string, ((value: unknown) => void) | undefined>;
      for (const event of eventNames) {
        events[event] = [];
        listeners[event] = (value: unknown) => {
          events[event].push(value);
          given[event]?.(value);
        };
      }
      const current = await start(
        container,
        { locale: 'en-US', name: 'entry', ...options, ...listeners } as unknown as Options,
        component,
      );
      app = current;
      await settle();
      const root = container.querySelector<HTMLElement>('[class*="lu-"]')!;
      const field = root.querySelector<HTMLInputElement>('input')!;
      const find = <Type extends Element = HTMLElement>(selector: string) =>
        root.querySelector(selector) as unknown as Type;
      /** Keys start in the field, unless something else of the component has the focus. */
      const enter = () => {
        if (!root.contains(document.activeElement)) field.focus();
      };
      return {
        form,
        root,
        field,
        events,
        last: () => events.onValueChange.at(-1),
        async set(next) {
          await current.set(next as Options);
          await settle();
        },
        select(from, to = from) {
          field.focus();
          field.setSelectionRange(from, to);
        },
        async press(keys) {
          enter();
          await userEvent.keyboard(keys);
          await settle();
        },
        async paste(text) {
          enter();
          document.execCommand('insertText', false, text);
          await settle();
        },
        async click(target) {
          await userEvent.click(typeof target === 'string' ? find(target) : target);
          await settle();
        },
        async leave() {
          (document.activeElement as HTMLElement).blur();
          await settle();
        },
        settle,
        find,
        all: (selector) => Array.from(root.querySelectorAll<HTMLElement>(selector)),
        sent: () => new FormData(form).getAll('entry').map(String),
        remove() {
          current.remove();
          app = undefined;
        },
      };
    });
  });
}
