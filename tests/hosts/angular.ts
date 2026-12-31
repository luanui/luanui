// Angular's own packages are finished by the Angular CLI, or by the compiler when it is not used.
import '@angular/compiler';
import { createComponent, type OutputEmitterRef, type Type } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import * as library from '../../output/angular-compiled/packages/angular/src/index.js';
import { keepValue, tags, type Options, type Start } from './host';

export const start: Start = async (container, initial, component = 'DateInput') => {
  const app = await createApplication();
  const tag = tags[component];
  const hostElement = document.createElement(tag);
  container.append(hostElement);
  const view = createComponent(library[component] as Type<unknown>, {
    environmentInjector: app.injector,
    hostElement,
  });
  const outputs = view.instance as unknown as Record<string, OutputEmitterRef<unknown>>;
  let listeners: Record<string, unknown> = {};
  for (const name of [
    'onValueChange',
    'onChange',
    'onFocus',
    'onBlur',
    'onError',
    'onOpen',
    'onClose',
    'fieldRef',
    'onSearch',
    'onResults',
    'onCreate',
    'onAdd',
    'onRemove',
    'onRefuse',
    'onSearchOpen',
    'onSearchClose',
    'onFilterChange',
    'onSelectionChange',
    'onRowActivate',
    'onSortChange',
    'onPageChange',
    'onSlot',
    'onMove',
    'onDateChange',
    'onViewChange',
  ]) {
    outputs[name]?.subscribe((event) => (listeners[name] as (event: unknown) => void)?.(event));
  }
  const set = (next: Options) => {
    for (const [name, value] of Object.entries(next)) {
      // A listener the component does not have, such as of a Tag Input, is left out.
      const listener = name.startsWith('on') && typeof value === 'function';
      if (!listener && !outputs[name]?.subscribe) view.setInput(name, value);
    }
    listeners = {
      ...listeners,
      ...keepValue({ ...listeners, ...next }, (value) => view.setInput('value', value)),
    };
    view.changeDetectorRef.detectChanges();
  };
  set(initial);
  app.attachView(view.hostView);
  return {
    async set(next: Options) {
      set(next);
      await app.whenStable();
    },
    remove: () => app.destroy(),
  };
};
