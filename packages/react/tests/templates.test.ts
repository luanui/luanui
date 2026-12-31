// Render functions of an application that return React content.
import { createContext, createElement as h, useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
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

test('draws the files and the messages with the context of the application', async () => {
  function File({ name, status }: { name: string; status: string }) {
    return h('em', null, `${name} ${status} ${useContext(Theme)}`);
  }
  open(function App() {
    return h(
      Theme.Provider,
      { value: 'dark' },
      h(AttachmentInput, {
        value: [{ id: 1, name: 'exam.pdf' }],
        renderItem: (file: { name: string }, { status }: { status: string }) =>
          h(File, { name: file.name, status }),
      }),
      h(Toaster, {
        renderMessage: (message: { text: string }) => h(File, { name: message.text, status: '!' }),
      }),
    );
  });
  await vi.waitFor(() =>
    expect(all('.lu-attachment-input__item em')).toEqual(['exam.pdf ready dark']),
  );
  const shown = toast({ text: 'Saved', duration: 0 });
  await vi.waitFor(() => expect(all('.lu-toaster__content em')).toEqual(['Saved ! dark']));
  shown.update({ text: 'Sent' });
  await vi.waitFor(() => expect(all('.lu-toaster__content em')).toEqual(['Sent ! dark']));
  shown.close();
});
test('draws the cells, titles and messages of the table', async () => {
  const columns = [{ key: 'name', title: 'Name' }];
  open(function App() {
    return h(
      Theme.Provider,
      { value: 'dark' },
      h(DataTable, {
        columns,
        rows: people,
        selectable: true,
        renderTitle: (column: { title: string }) => h('i', null, column.title.toUpperCase()),
        renderCell: (row: object, { value }: { value: unknown }) => h('em', null, String(value)),
      }),
      h(DataTable, { columns, rows: [], renderEmpty: () => h('u', null, 'nobody') }),
      h(DataTable, {
        columns,
        load: () => Promise.reject(new Error('down')),
        renderFailure: () => h('s', null, 'down'),
      }),
    );
  });
  await vi.waitFor(() => expect(all('tbody em')).toEqual(['Ana', 'Bia']));
  expect(all('thead i')).toEqual(['NAME']);
  // The template, which React draws later, is also what names the checkbox of its row.
  await expect.element(page.getByRole('checkbox', { name: 'Select: Ana' })).toBeInTheDocument();
  await vi.waitFor(() => expect(all('u')).toEqual(['nobody']));
  await vi.waitFor(() => expect(all('s')).toEqual(['down']));
});
test('keeps a cell, and its focus, when its record changes', async () => {
  const columns = [{ key: 'name', title: 'Name' }];
  let reload!: () => void;
  const known: boolean[] = [];
  open(function App() {
    const [rows, setRows] = useState(people);
    // The same records fetched again.
    reload = () => flushSync(() => setRows((all) => structuredClone(all)));
    return h(DataTable, {
      columns,
      rows,
      renderCell: (row: Person, { value }: { value: unknown }) =>
        h(
          'button',
          {
            type: 'button',
            onClick: () => {
              known.push(rows.includes(row));
              setRows((all) =>
                all.map((one) => (one === row ? { ...one, name: `${one.name}!` } : one)),
              );
            },
          },
          String(value),
        ),
    });
  });
  await vi.waitFor(() => expect(all('tbody button')).toEqual(['Ana', 'Bia']));
  const button = find<HTMLButtonElement>('tbody button');
  button.focus();
  await userEvent.keyboard('{Enter}');
  await vi.waitFor(() => expect(button.textContent).toBe('Ana!'));
  expect(document.activeElement).toBe(button);
  reload();
  await userEvent.keyboard('{Enter}');
  await vi.waitFor(() => expect(button.textContent).toBe('Ana!!'));
  expect(known).toEqual([true, true]);
});

test('keeps the content of a message when its modal window is removed with it', async () => {
  let save!: () => void;
  function Window() {
    const dialog = useRef<HTMLDialogElement>(null);
    useEffect(() => dialog.current!.showModal(), []);
    return h('dialog', { ref: dialog }, h('button', { type: 'button', onClick: save }, 'Save'));
  }
  open(function App() {
    const [shown, setShown] = useState(true);
    save = () => {
      setShown(false);
      toast.success('Stored');
    };
    return h(
      'div',
      null,
      h(Toaster, { renderMessage: (message: { text: string }) => h('b', null, message.text) }),
      shown && h(Window),
    );
  });
  await userEvent.click(find('dialog button'));
  await vi.waitFor(() => expect(all('.lu-toaster__content b')).toEqual(['Stored']));
  find('.lu-toaster__close').click();
});

test('draws the appointments and the titles of the schedule', async () => {
  open(function App() {
    return h(Schedule, {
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
      renderAppointment: (item: { title: string }) => h('em', null, item.title),
      renderResource: (item: { name: string }) => h('i', null, item.name.toUpperCase()),
    });
  });
  await vi.waitFor(() => expect(all('em')).toEqual(['x']));
  expect(all('i')).toEqual(['ANA']);
});
