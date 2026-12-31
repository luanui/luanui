// Slots of an application in the parts of the choosers.
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createApp, defineComponent, h, inject, provide, ref } from 'vue';
import {
  AttachmentInput,
  DataTable,
  Lookup,
  Schedule,
  TagInput,
  toast,
  Toaster,
} from '../src/index';

interface Person {
  id: number;
  name: string;
  group?: string;
}
const people: Person[] = [
  { id: 1, name: 'Ana', group: 'Adults' },
  { id: 2, name: 'Bia', group: 'Adults' },
];

let destroy = () => {};
afterEach(() => {
  destroy();
  document.body.replaceChildren();
});

const all = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector), (node) => node.textContent);
const find = <Type extends HTMLElement>(selector: string) =>
  document.querySelector<Type>(selector)!;

function open(App: ReturnType<typeof defineComponent>) {
  const app = createApp(App);
  app.mount(document.body.appendChild(document.createElement('div')));
  destroy = () => app.unmount();
}

test('draws the parts of the Lookup with what the application provides', async () => {
  const used: string[] = [];
  const sign = ref('*');
  const templates = ref(true);
  const Theme = defineComponent({ setup: () => () => h('span', inject<string>('theme')) });
  open(
    defineComponent({
      setup() {
        provide('theme', 'dark');
        return () =>
          h(
            Lookup,
            { options: people, locale: 'en-US' },
            templates.value
              ? {
                  option: ({ record }: { record: Person }) =>
                    h('div', { class: 'mine' }, [
                      `${record.name} `,
                      h(Theme),
                      ` ${sign.value} `,
                      h('button', { type: 'button', onClick: () => used.push(record.name) }, 'i'),
                    ]),
                  selected: ({ record }: { record: Person }) => h('b', record.name + sign.value),
                  group: ({ name }: { name: string }) => h('i', name.toUpperCase()),
                  empty: ({ text }: { text: string }) => h('u', `no ${text}`),
                }
              : {},
          );
      },
    }),
  );
  const field = find<HTMLInputElement>('.lu-lookup__field');
  await userEvent.click(field);
  await vi.waitFor(() => expect(all('.mine')).toEqual(['Ana dark * i', 'Bia dark * i']));
  expect(all('.lu-lookup__group-name i')).toEqual(['ADULTS']);
  await userEvent.click(find('.mine button'));
  expect(used).toEqual(['Ana']);
  expect(field.value).toBe('');
  sign.value = '!';
  await vi.waitFor(() => expect(all('.mine')[0]).toBe('Ana dark ! i'));
  await userEvent.keyboard('zz');
  await vi.waitFor(() => expect(all('.lu-lookup__status u')).toEqual(['no zz']));
  await userEvent.keyboard('{Backspace}{Backspace}{ArrowDown}{ArrowDown}{Enter}');
  await vi.waitFor(() => expect(all('.lu-lookup__selected b')).toEqual(['Bia!']));
  expect(field.value).toBe('Bia');
  await vi.waitFor(() => expect(all('.mine')).toEqual([]));
  await userEvent.click(field);
  await vi.waitFor(() => expect(all('.mine')).toHaveLength(2));
  templates.value = false;
  await vi.waitFor(() => expect(all('.lu-lookup__label')).toEqual(['Ana', 'Bia']));
  expect(all('.mine')).toEqual([]);
});

test('draws the tags and binds them', async () => {
  const value = ref<unknown[]>([1, { new: 'pollen' }]);
  open(
    defineComponent({
      setup: () => () =>
        h(
          TagInput,
          { options: people, allow: 'both', modelValue: value.value },
          {
            tag: ({ record, isNew }: { record: Person | string; isNew: boolean }) =>
              h('em', (typeof record === 'string' ? record : record.name) + (isNew ? '?' : '')),
          },
        ),
    }),
  );
  await vi.waitFor(() => expect(all('.lu-tag em')).toEqual(['Ana', 'pollen?']));
  value.value = [];
  await vi.waitFor(() => expect(all('.lu-tag')).toEqual([]));
});

test('draws the files and the messages', async () => {
  const files = ref([{ id: 1, name: 'draft.pdf' }]);
  open(
    defineComponent({
      setup: () => () => [
        h(
          AttachmentInput,
          { value: files.value },
          {
            item: ({ record, status }: { record: { name: string }; status: string }) =>
              h('em', `${record.name} ${status}`),
          },
        ),
        h(Toaster, null, {
          message: ({ record }: { record: { text: string } }) => h('em', record.text),
        }),
      ],
    }),
  );
  await vi.waitFor(() => expect(all('.lu-attachment-input__item em')).toEqual(['draft.pdf ready']));
  // The same saved file, changed by the application.
  files.value = [{ id: 1, name: 'exam.pdf' }];
  await vi.waitFor(() => expect(all('.lu-attachment-input__item em')).toEqual(['exam.pdf ready']));
  const shown = toast({ text: 'Saved', duration: 0 });
  await vi.waitFor(() => expect(all('.lu-toaster__content em')).toEqual(['Saved']));
  shown.update({ text: 'Sent' });
  await vi.waitFor(() => expect(all('.lu-toaster__content em')).toEqual(['Sent']));
  shown.close();
});
test('draws the cells, titles and messages of the table', async () => {
  const columns = [{ key: 'name', title: 'Name' }];
  open(
    defineComponent({
      setup: () => () => [
        h(
          DataTable,
          { columns, rows: people },
          {
            title: ({ column }: { column: { title: string } }) =>
              h('i', column.title.toUpperCase()),
            cell: ({ value }: { value: unknown }) => h('em', String(value)),
          },
        ),
        h(DataTable, { columns, rows: [] }, { empty: () => h('u', 'nobody') }),
        h(
          DataTable,
          { columns, load: () => Promise.reject(new Error('down')) },
          { failure: () => h('s', 'down') },
        ),
      ],
    }),
  );
  await vi.waitFor(() => expect(all('tbody em')).toEqual(['Ana', 'Bia']));
  expect(all('thead i')).toEqual(['NAME']);
  await vi.waitFor(() => expect(all('u')).toEqual(['nobody']));
  await vi.waitFor(() => expect(all('s')).toEqual(['down']));
});
test('draws the appointments and the titles of the schedule', async () => {
  open(
    defineComponent({
      setup: () => () =>
        h(
          Schedule,
          {
            date: '2026-12-24',
            displayZone: 'UTC',
            resources: [{ id: 1, name: 'Ana' }],
            appointments: [
              {
                id: 1,
                start: '2026-12-24T09:00:00Z',
                end: '2026-12-24T10:00:00Z',
                resource: 1,
                title: 'x',
              },
            ],
          },
          {
            appointment: ({ record }: { record: { title: string } }) => h('em', record.title),
            resource: ({ record }: { record: { name: string } }) =>
              h('i', record.name.toUpperCase()),
          },
        ),
    }),
  );
  await vi.waitFor(() => expect(all('em')).toEqual(['x']));
  expect(all('i')).toEqual(['ANA']);
});
