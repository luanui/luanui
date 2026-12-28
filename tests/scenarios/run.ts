import { afterEach, describe, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { DateInputChange } from '../../src/date-input/types';
import { start as angular } from '../hosts/angular';
import type { App, Component, Options, Start } from '../hosts/host';
import { start as react } from '../hosts/react';
import { start as svelte } from '../hosts/svelte';
import { start as vue } from '../hosts/vue';
import { start as webcomponent } from '../hosts/webcomponent';

const targets: Record<string, Start> = { react, vue, svelte, angular, webcomponent };

/** A Date Input on the page, handled as a person would. */
export interface Screen {
  form: HTMLFormElement;
  root: HTMLElement;
  field: HTMLInputElement;
  /** Changes received by the application, from the oldest to the newest. */
  changes: DateInputChange[];
  last(): DateInputChange | undefined;
  set(options: Options): Promise<void>;
  /** Places the cursor, or selects from `from` to `to`. */
  select(from: number, to?: number): void;
  press(keys: string): Promise<void>;
  paste(text: string): Promise<void>;
  leave(): Promise<void>;
  /** Waits for the framework to show what has just changed. */
  settle(): Promise<void>;
  remove(): void;
}

export type Open = (options?: Options) => Promise<Screen>;

/** Frames are used because, under load, a fixed time may end before the framework has worked. */
async function settle() {
  for (let round = 0; round < 3; round++) {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  }
}

type Scenarios = (name: string, scenarios: (open: Open) => void, component?: Component) => void;

/** For what connects a component to a framework, such as values, events and templates. */
export const inEveryTarget: Scenarios = (...given) => describeIn(targets, ...given);

/** For behavior, which is the same code in every framework. React stands for all of them. */
export const inReact: Scenarios = (...given) => describeIn({ react }, ...given);

function describeIn(
  targets: Record<string, Start>,
  name: string,
  scenarios: (open: Open) => void,
  component: Component = 'DateInput',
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
      const changes: DateInputChange[] = [];
      const current = await start(
        container,
        {
          ...(component === 'DateInput' && { format: 'dd/MM/yyyy' }),
          onValueChange: (change) => void changes.push(change),
          ...options,
        },
        component,
      );
      app = current;
      await settle();
      const field = form.querySelector<HTMLInputElement>('.lu-date-input__field')!;
      return {
        form,
        root: form.querySelector<HTMLElement>('.lu-date-input')!,
        field,
        changes,
        last: () => changes.at(-1),
        async set(next) {
          await current.set(next);
          await settle();
        },
        select(from, to = from) {
          field.focus();
          field.setSelectionRange(from, to);
        },
        async press(keys) {
          field.focus();
          await userEvent.keyboard(keys);
          await settle();
        },
        async paste(text) {
          field.focus();
          document.execCommand('insertText', false, text);
          await settle();
        },
        async leave() {
          field.blur();
          await settle();
        },
        settle,
        remove() {
          current.remove();
          app = undefined;
        },
      };
    });
  });
}
