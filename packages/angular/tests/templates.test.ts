// `ng-template` of an application in the parts of the choosers.
import '@angular/compiler';
import {
  Component,
  createComponent,
  inject,
  InjectionToken,
  signal,
  type Type,
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  Lookup,
  LookupTemplates,
  TagInput,
} from '../../../output/angular-compiled/packages/angular/src/index.js';

const THEME = new InjectionToken<string>('theme');
const people = [
  { id: 1, name: 'Ana', group: 'Adults' },
  { id: 2, name: 'Bia', group: 'Adults' },
];

let destroy = () => {};
afterEach(() => {
  destroy();
  document.body.replaceChildren();
});

const all = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector), (node) =>
    node.textContent!.replace(/\s+/g, ' ').trim(),
  );
const find = <Type extends HTMLElement>(selector: string) =>
  document.querySelector<Type>(selector)!;

async function open<Host>(type: Type<Host>) {
  const app = await createApplication();
  const hostElement = document.body.appendChild(document.createElement('div'));
  const component = createComponent(type, { environmentInjector: app.injector, hostElement });
  app.attachView(component.hostView);
  destroy = () => app.destroy();
  component.changeDetectorRef.detectChanges();
  await app.whenStable();
  return component.instance;
}

@Component({ selector: 'test-theme', template: '{{ theme }}' })
class Theme {
  readonly theme = inject(THEME);
}

@Component({
  selector: 'test-lookup',
  imports: [Lookup, LookupTemplates, Theme],
  providers: [{ provide: THEME, useValue: 'dark' }],
  template: `<lu-lookup [options]="people" locale="en-US">
    @if (templates()) {
      <ng-template luOption let-record>
        <div class="mine">
          {{ record.name }} <test-theme /> {{ sign() }}
          <button type="button" (click)="used.push(record.name)">i</button>
        </div>
      </ng-template>
    }
    <ng-template luSelected let-record>
      <b>{{ record.name }}{{ sign() }}</b>
    </ng-template>
    <ng-template luGroup let-name
      ><i>{{ name }}?</i></ng-template
    >
    <ng-template luEmpty let-text
      ><u>no {{ text }}</u></ng-template
    >
    <ng-template luTag let-record>never</ng-template>
  </lu-lookup>`,
})
class Choosing {
  readonly people = people;
  readonly used: string[] = [];
  readonly sign = signal('*');
  readonly templates = signal(true);
}

@Component({
  selector: 'test-tags',
  imports: [TagInput, LookupTemplates],
  template: `<lu-tag-input [options]="people" allow="both" [value]="value()">
    <ng-template luTag let-record let-isNew="isNew">
      <em>{{ record.name || record }}{{ isNew ? '?' : '' }}</em>
    </ng-template>
  </lu-tag-input>`,
})
class Tagging {
  readonly people = people;
  readonly value = signal<unknown[]>([1, { new: 'pollen' }]);
}

test('draws the parts of the Lookup with what the application provides', async () => {
  const host = await open(Choosing);
  const field = find<HTMLInputElement>('.lu-lookup__field');
  await userEvent.click(field);
  await vi.waitFor(() => expect(all('.mine')).toEqual(['Ana dark * i', 'Bia dark * i']));
  expect(all('.lu-lookup__group-name i')).toEqual(['Adults?']);
  await userEvent.click(find('.mine button'));
  expect(host.used).toEqual(['Ana']);
  expect(field.value).toBe('');
  host.sign.set('!');
  await vi.waitFor(() => expect(all('.mine')[0]).toBe('Ana dark ! i'));
  await userEvent.keyboard('zz');
  await vi.waitFor(() => expect(all('.lu-lookup__status u')).toEqual(['no zz']));
  await userEvent.keyboard('{Backspace}{Backspace}{ArrowDown}{ArrowDown}{Enter}');
  await vi.waitFor(() => expect(all('.lu-lookup__selected b')).toEqual(['Bia!']));
  expect(field.value).toBe('Bia');
  await vi.waitFor(() => expect(all('.mine')).toEqual([]));
  await userEvent.click(field);
  await vi.waitFor(() => expect(all('.mine')).toHaveLength(2));
  host.templates.set(false);
  await vi.waitFor(() => expect(all('.lu-lookup__label')).toEqual(['Ana', 'Bia']));
  expect(all('.mine')).toEqual([]);
});

test('draws the tags', async () => {
  const host = await open(Tagging);
  await vi.waitFor(() => expect(all('.lu-tag em')).toEqual(['Ana', 'pollen?']));
  // One leaves and the other stays.
  host.value.set([1]);
  await vi.waitFor(() => expect(all('.lu-tag em')).toEqual(['Ana']));
  host.value.set([]);
  await vi.waitFor(() => expect(all('.lu-tag')).toEqual([]));
});
