// Slots of an application in the parts of the choosers.
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createApp, defineComponent, h, inject, provide, ref } from 'vue';
import { Lookup, TagInput } from '../src/index';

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
