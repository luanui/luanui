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
  AttachmentInput,
  AttachmentItem,
  Schedule,
  ScheduleAppointment,
  ScheduleResource,
  DataTable,
  TableCellTemplate,
  TableFailureTemplate,
  TableTitleTemplate,
  Lookup,
  LookupTemplates,
  TagInput,
  toast,
  Toaster,
  ToastMessageTemplate,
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

@Component({
  selector: 'test-others',
  imports: [AttachmentInput, AttachmentItem, Toaster, ToastMessageTemplate],
  template: `<lu-attachment-input [value]="files">
      <ng-template luItem let-file let-status="status">
        <em>{{ file.name }} {{ status }}</em>
      </ng-template>
    </lu-attachment-input>
    <lu-toaster>
      <ng-template luMessage let-message
        ><em>{{ message.text }}</em></ng-template
      >
    </lu-toaster>`,
})
class Others {
  readonly files = [{ id: 1, name: 'exam.pdf' }];
}

test('draws the files and the messages', async () => {
  await open(Others);
  await vi.waitFor(() => expect(all('.lu-attachment-input__item em')).toEqual(['exam.pdf ready']));
  const shown = toast({ text: 'Saved', duration: 0 });
  await vi.waitFor(() => expect(all('.lu-toaster__content em')).toEqual(['Saved']));
  shown.update({ text: 'Sent' });
  await vi.waitFor(() => expect(all('.lu-toaster__content em')).toEqual(['Sent']));
  shown.close();
});
@Component({
  selector: 'test-table',
  imports: [
    DataTable,
    LookupTemplates,
    TableCellTemplate,
    TableTitleTemplate,
    TableFailureTemplate,
  ],
  template: `<lu-data-table [columns]="columns" [rows]="people()">
      <ng-template luTitle let-column
        ><i>{{ column.title }}?</i></ng-template
      >
      <ng-template luCell let-record let-value="value"
        ><em>{{ record.id }} {{ value }}</em></ng-template
      >
    </lu-data-table>
    <lu-data-table [columns]="columns" [rows]="[]">
      <ng-template luEmpty><u>nobody</u></ng-template>
    </lu-data-table>
    <lu-data-table [columns]="columns" [load]="fail">
      <ng-template luFailure><s>down</s></ng-template>
    </lu-data-table>`,
})
class Tabled {
  readonly people = signal(people);
  readonly columns = [{ key: 'name', title: 'Name' }];
  readonly fail = () => Promise.reject(new Error('down'));
}

test('draws the cells, titles and messages of the table', async () => {
  const app = await open(Tabled);
  await vi.waitFor(() => expect(all('tbody em')).toEqual(['1 Ana', '2 Bia']));
  expect(all('thead i')).toEqual(['Name?']);
  await vi.waitFor(() => expect(all('u')).toEqual(['nobody']));
  await vi.waitFor(() => expect(all('s')).toEqual(['down']));
  // The cell stays when its record changes.
  const cell = find('tbody em');
  app.people.set([{ ...people[0], name: 'Ann' }, people[1]]);
  await vi.waitFor(() => expect(all('tbody em')).toEqual(['1 Ann', '2 Bia']));
  expect(find('tbody em')).toBe(cell);
});
@Component({
  selector: 'test-schedule',
  imports: [Schedule, ScheduleAppointment, ScheduleResource],
  template: `<lu-schedule
    date="2026-12-24"
    displayZone="UTC"
    [resources]="resources"
    [appointments]="appointments"
  >
    <ng-template luAppointment let-appointment
      ><em>{{ appointment.title }}</em></ng-template
    >
    <ng-template luResource let-resource
      ><i>{{ resource.name }}?</i></ng-template
    >
  </lu-schedule>`,
})
class Booked {
  readonly resources = [{ id: 1, name: 'Ana' }];
  readonly appointments = [
    {
      id: 1,
      start: '2026-12-24T09:00:00Z',
      end: '2026-12-24T10:00:00Z',
      resource: 1,
      title: 'x',
    },
  ];
}

test('draws the appointments and the titles of the schedule', async () => {
  await open(Booked);
  await vi.waitFor(() => expect(all('em')).toEqual(['x']));
  expect(all('i')).toEqual(['Ana?']);
});
