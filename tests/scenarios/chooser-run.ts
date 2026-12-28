// A Lookup or a Tag Input on the page of each target, handled as a person would.
import { afterEach, describe, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountLookup, unmountLookup, updateLookup } from '../../src/lookup/lookup-field';
import type { ChooserConfig } from '../../src/lookup/types';
import { mountTagInput, unmountTagInput, updateTagInput } from '../../src/tag-input/tag-field';
import { start as angular } from '../hosts/angular';
import { keepValue, type App, type Component, type Options, type Start } from '../hosts/host';
import { start as react } from '../hosts/react';
import { start as svelte } from '../hosts/svelte';
import { start as vue } from '../hosts/vue';
import { start as webcomponent } from '../hosts/webcomponent';

/** The controllers of `src/`, on the page the components would draw. The other targets use a copy. */
const source: Start = (container, initial, component) => {
  let options = { ...initial } as ChooserConfig & { value?: unknown };
  const tagged = component === 'TagInput';
  const root = document.createElement('div');
  root.className = ['lu-lookup', tagged && 'lu-tag-input', options.rootClass]
    .filter(Boolean)
    .join(' ');
  root.dataset.size = options.size || 'medium';
  const field = document.createElement('input');
  field.className = 'lu-lookup__field';
  field.autocomplete = 'off';
  if (options.inputId) field.id = options.inputId;
  root.append(field);
  container.append(root);
  const link = {};
  if (tagged) mountTagInput(link, root, field);
  else mountLookup(link, root, field);
  const render = () => {
    const config = keepValue(options as Options, (value) => {
      options = { ...options, value };
      render();
    }) as never;
    if (tagged) updateTagInput(link, config);
    else updateLookup(link, config);
  };
  render();
  options.fieldRef?.(field);
  if (options.autoFocus) setTimeout(() => field.focus());
  return {
    set(next) {
      options = { ...options, ...(next as object) };
      render();
    },
    remove() {
      options.fieldRef?.(null);
      if (tagged) unmountTagInput(link);
      else unmountLookup(link);
      root.remove();
    },
  };
};

const targets: Record<string, Start> = { source, react, vue, svelte, angular, webcomponent };

export interface Person {
  id: number;
  name: string;
  details?: string;
  group?: string;
  disabled?: boolean;
}

export const cities = [
  { id: 1, name: 'São Paulo' },
  { id: 2, name: 'Santos' },
  { id: 3, name: 'Recife' },
  { id: 4, name: 'Rio Branco' },
];

export interface Screen {
  form: HTMLFormElement;
  root: HTMLElement;
  field: HTMLInputElement;
  /** Events received by the application, by name. */
  events: Record<string, unknown[]>;
  /** The last change. */
  last(): Record<string, unknown> | undefined;
  set(options: object): Promise<void>;
  focus(): Promise<void>;
  /** Keys go to whatever has the focus. */
  press(keys: string): Promise<void>;
  click(target: string | Element): Promise<void>;
  leave(): Promise<void>;
  settle(): Promise<void>;
  find<Type extends Element = HTMLElement>(selector: string): Type;
  all(selector: string): HTMLElement[];
  /** Text of each option in view. */
  options(selector?: string): string[];
  /** What the form would send. */
  sent(): string[];
  remove(): void;
}

export async function settle() {
  for (let round = 0; round < 3; round++) {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  }
}

export const wait = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const eventNames = [
  'onValueChange',
  'onChange',
  'onFocus',
  'onBlur',
  'onOpen',
  'onClose',
  'onError',
  'onSearch',
  'onResults',
  'onAdd',
  'onRemove',
  'onRefuse',
  'onFilterChange',
  'onCreate',
  'onSearchOpen',
  'onSearchClose',
];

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
      // Some scenarios are inside a window of the application. Nothing is moved after it starts.
      const window = (options as { inWindow?: boolean }).inWindow
        ? document.body.appendChild(document.createElement('dialog'))
        : undefined;
      (window || document.body).append(form);
      window?.showModal();
      const events: Record<string, unknown[]> = {};
      const listeners: Record<string, unknown> = {};
      const given = options as Record<string, ((value: unknown) => void) | undefined>;
      // Some scenarios are an application that listens to nothing.
      const quiet = (options as { quiet?: boolean }).quiet;
      for (const event of eventNames) {
        events[event] = [];
        if (quiet) continue;
        listeners[event] = (value: unknown) => {
          events[event].push(value);
          given[event]?.(value);
        };
      }
      app = await start(
        container,
        { locale: 'en-US', name: 'choice', ...options, ...listeners } as Options,
        component,
      );
      const current = app;
      await settle();
      const root = form.querySelector<HTMLElement>('.lu-lookup')!;
      const field = root.querySelector<HTMLInputElement>('.lu-lookup__field')!;
      const all = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
      const find = <Type extends Element = HTMLElement>(selector: string) =>
        root.querySelector(selector) as unknown as Type;
      return {
        form,
        root,
        field,
        events,
        last: () => events.onValueChange.at(-1) as Record<string, unknown> | undefined,
        async set(next) {
          await current.set(next as Options);
          await settle();
        },
        async focus() {
          field.focus();
          await settle();
        },
        async press(keys) {
          await userEvent.keyboard(keys);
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
        all,
        options: (selector = '[role="option"]') =>
          all(selector).map((node) => node.textContent!.trim()),
        sent: () => new FormData(form).getAll('choice').map(String),
        remove() {
          current.remove();
          app = undefined;
        },
      };
    });
  });
}
