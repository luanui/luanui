// An application with one component and hydration, the same on the server and in the browser.
import '@angular/compiler';
import {
  Component,
  inject,
  InjectionToken,
  reflectComponentType,
  type EnvironmentProviders,
  type Provider,
  type Type,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  bootstrapApplication,
  provideClientHydration,
  type BootstrapContext,
} from '@angular/platform-browser';
import * as library from '../../output/angular-compiled/packages/angular/src/index.js';
import { tags, type Component as Name } from './host';

const OPTIONS = new InjectionToken<object>('options');
// One class for each template: Angular warns of two alike, which it could not tell apart.
const pages = new Map<string, Type<unknown>>();

function pageOf(name: Name, options: object) {
  const tag = tags[name];
  const used = library[name] as Type<unknown>;
  // The options of a scenario are for every component it is about, which Angular would complain of.
  // With `bound`, the value is that of a control of a form, as `formControlName` gives it.
  const bound = 'bound' in options;
  const forms = (library as Record<string, unknown>)[`${name}Forms`] as Type<unknown>;
  const bindings = reflectComponentType(used)!
    .inputs.filter(({ propName }) => propName in options && !(bound && propName === 'value'))
    .map(({ propName }) => `[${propName}]="options.${propName}"`);
  const drawn = `<${tag} ${bound ? 'formControlName="field" ' : ''}${bindings.join(' ')}></${tag}>`;
  const template = bound ? `<form [formGroup]="group">${drawn}</form>` : drawn;
  let page = pages.get(template);
  if (!page) {
    page = class {
      options = inject(OPTIONS) as { value?: unknown };
      group = new FormGroup({ field: new FormControl(this.options.value) });
    };
    Component({
      selector: 'app-root',
      imports: bound ? [used, forms, ReactiveFormsModule] : [used],
      template,
      host: { 'data-page': template },
    })(page);
    pages.set(template, page);
  }
  return page;
}

export async function start(
  name: Name,
  options: object,
  providers: (Provider | EnvironmentProviders)[] = [],
  context?: BootstrapContext,
) {
  const page = pageOf(name, options);
  return bootstrapApplication(
    page,
    {
      providers: [
        provideClientHydration(),
        // Given before the component is drawn, as its first options.
        { provide: OPTIONS, useValue: options },
        ...providers,
      ],
    },
    context,
  );
}
