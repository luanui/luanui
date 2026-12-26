// Angular's own packages are finished by the Angular CLI, or by the compiler when it is not used.
import '@angular/compiler';
import { createComponent, type OutputEmitterRef } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { DateInput } from '../../output/angular-compiled/packages/angular/src/index.js';
import { keepValue, type Options, type Start } from './host';

export const start: Start = async (container, initial) => {
  const app = await createApplication();
  const hostElement = document.createElement('lu-date-input');
  container.append(hostElement);
  const component = createComponent(DateInput, {
    environmentInjector: app.injector,
    hostElement,
  });
  const outputs = component.instance as unknown as Record<string, OutputEmitterRef<unknown>>;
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
  ]) {
    outputs[name].subscribe((event) => (listeners[name] as (event: unknown) => void)?.(event));
  }
  const set = (next: Options) => {
    for (const [name, value] of Object.entries(next)) {
      if (!(name in outputs) || !outputs[name]?.subscribe) component.setInput(name, value);
    }
    listeners = {
      ...listeners,
      ...keepValue({ ...listeners, ...next }, (value) => component.setInput('value', value)),
    };
    component.changeDetectorRef.detectChanges();
  };
  set(initial);
  app.attachView(component.hostView);
  return {
    async set(next: Options) {
      set(next);
      await app.whenStable();
    },
    remove: () => app.destroy(),
  };
};
