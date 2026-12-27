// Render functions of an application that return React content.
import { createContext, createElement as h, useContext, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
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
const Theme = createContext('none');

let destroy = () => {};
afterEach(() => {
  destroy();
  document.body.replaceChildren();
});

const all = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector), (node) => node.textContent);
const find = <Type extends HTMLElement>(selector: string) =>
  document.querySelector<Type>(selector)!;

function open(App: () => React.ReactNode) {
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  flushSync(() => root.render(h(App)));
  destroy = () => root.unmount();
}

test('draws the parts of the Lookup with the context and state of the application', async () => {
  const used: string[] = [];
  let mark!: (sign: string) => void;
  let plain!: () => void;
  function Option({ person, sign }: { person: Person; sign: string }) {
    const theme = useContext(Theme);
    return h(
      'div',
      { className: 'mine' },
      `${person.name} ${theme} ${sign} `,
      h('button', { type: 'button', onClick: () => used.push(person.name) }, 'i'),
    );
  }
  open(function App() {
    const [sign, setSign] = useState('*');
    const [templates, setTemplates] = useState(true);
    mark = setSign;
    plain = () => setTemplates(false);
    return h(
      Theme.Provider,
      { value: 'dark' },
      h(Lookup, {
        options: people,
        locale: 'en-US',
        ...(templates && {
          renderOption: (person: Person) => h(Option, { person, sign }),
          renderSelected: (person: Person) => h('b', null, person.name, sign),
          renderGroup: (name: string) => h('i', null, name.toUpperCase()),
          renderEmpty: ({ text }: { text: string }) => h('u', null, `no ${text}`),
        }),
      }),
    );
  });
  const field = find<HTMLInputElement>('.lu-lookup__field');
  await userEvent.click(field);
  await vi.waitFor(() => expect(all('.mine')).toEqual(['Ana dark * i', 'Bia dark * i']));
  expect(all('.lu-lookup__group-name i')).toEqual(['ADULTS']);
  await userEvent.click(find('.mine button'));
  expect(used).toEqual(['Ana']);
  expect(field.value).toBe('');
  mark('!');
  await vi.waitFor(() => expect(all('.mine')[0]).toBe('Ana dark ! i'));
  await userEvent.keyboard('zz');
  await vi.waitFor(() => expect(all('.lu-lookup__status u')).toEqual(['no zz']));
  await userEvent.keyboard('{Backspace}{Backspace}{ArrowDown}{ArrowDown}{Enter}');
  await vi.waitFor(() => expect(all('.lu-lookup__selected b')).toEqual(['Bia!']));
  expect(field.value).toBe('Bia');
  // What was closed is discarded.
  await vi.waitFor(() => expect(all('.mine')).toEqual([]));
  await userEvent.click(field);
  await vi.waitFor(() => expect(all('.mine')).toHaveLength(2));
  plain();
  await vi.waitFor(() => expect(all('.mine')).toEqual([]));
  await vi.waitFor(() => expect(all('.lu-lookup__label')).toEqual(['Ana', 'Bia']));
});

test('draws the tags', async () => {
  let drop!: () => void;
  open(function App() {
    const [value, setValue] = useState<unknown[]>([1, 'new one']);
    drop = () => setValue([]);
    return h(TagInput, {
      options: people,
      allow: 'both',
      value: [value[0], { new: value[1] }].slice(0, value.length),
      renderTag: (person: Person | string, { isNew }: { isNew: boolean }) =>
        h('em', null, typeof person === 'string' ? person : person.name, isNew ? '?' : ''),
    });
  });
  await vi.waitFor(() => expect(all('.lu-tag em')).toEqual(['Ana', 'new one?']));
  drop();
  await vi.waitFor(() => expect(all('.lu-tag')).toEqual([]));
});
