import { createElement as h, useState, type FunctionComponent } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/styles/theme.css';
import '../../src/styles/data-table.css';
import { DataTable } from '../../packages/react/src/index';
import {
  mountDataTable,
  unmountDataTable,
  updateDataTable,
  type DataTableConfig,
  type DataTableLink,
} from '../../src/data-table/table';
import { start as webcomponent } from '../hosts/webcomponent';
import type { Options } from '../hosts/host';

const columns = [
  { key: 'name', title: 'Name', sortable: true },
  { key: 'age', title: 'Age', sortable: true },
];
const people = () => [
  { id: 1, name: 'Ana', age: 30 },
  { id: 2, name: 'Bia', age: 40 },
];

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanups.splice(0).forEach((done) => done());
  getSelection()!.removeAllRanges();
  document.body.replaceChildren();
});

const settle = async () => {
  for (let round = 0; round < 4; round++) {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  }
};

function mount(config: DataTableConfig, parent: Element | ShadowRoot = document.body) {
  const root = parent.appendChild(document.createElement('div'));
  root.className = 'lu-data-table';
  const link: DataTableLink = {};
  mountDataTable(link, root);
  updateDataTable(link, { locale: 'en-US', ...config });
  cleanups.push(() => unmountDataTable(link));
  return {
    root,
    set: (next: DataTableConfig) => updateDataTable(link, { locale: 'en-US', ...config, ...next }),
    column: (at: number) =>
      Array.from(
        root.querySelectorAll('tbody tr'),
        (row) => row.querySelectorAll('.lu-data-table__value')[at].textContent!,
      ),
  };
}

function react(App: FunctionComponent) {
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  flushSync(() => root.render(h(App)));
  cleanups.push(() => root.unmount());
}

test('a new list of records that were changed in place is sorted again', () => {
  const rows = people();
  const table = mount({ columns, rows, sort: { key: 'age', direction: 'asc' } });
  rows[0].age = 50;
  table.set({ rows: [...rows] });
  expect(table.column(1)).toEqual(['40', '50']);
});

test('the focus stays on a button of a cell that updates its record (React)', async () => {
  react(function App() {
    const [rows, setRows] = useState(people);
    return h(DataTable, {
      columns,
      rows,
      renderCell: (row, { column, value }) =>
        column.key === 'name'
          ? h(
              'button',
              {
                type: 'button',
                onClick: () =>
                  setRows((all) => all.map((one) => (one === row ? { ...one, age: 31 } : one))),
              },
              String(value),
            )
          : String(value),
    });
  });
  await settle();
  const button = () => document.querySelector<HTMLButtonElement>('tbody button')!;
  button().focus();
  await userEvent.keyboard('{Enter}');
  await settle();
  expect(document.querySelectorAll('tbody td')[1].textContent).toBe('31');
  expect(document.activeElement).toBe(button());
});

test('a cell template receives the record of the current list (React)', async () => {
  let reload = () => {};
  const edited: boolean[] = [];
  react(function App() {
    const [rows, setRows] = useState(people);
    // The same records fetched again.
    reload = () => flushSync(() => setRows(people()));
    return h(DataTable, {
      columns,
      rows,
      renderCell: (row, { column, value }) =>
        column.key === 'name'
          ? h(
              'button',
              { type: 'button', onClick: () => edited.push(rows.includes(row as never)) },
              String(value),
            )
          : String(value),
    });
  });
  await settle();
  reload();
  await settle();
  await userEvent.click(document.querySelector('tbody button')!);
  expect(edited).toEqual([true]);
});

test('a Web Component in a flex row has a width', async () => {
  const container = document.body.appendChild(document.createElement('div'));
  container.style.cssText = 'display:flex;width:800px';
  const app = await webcomponent(
    container,
    { columns, rows: people() } as unknown as Options,
    'DataTable',
  );
  cleanups.push(() => app.remove());
  await settle();
  expect(container.querySelector('table')!.getBoundingClientRect().width).toBeGreaterThan(300);
});

test('a table in a dialog has a width', async () => {
  const dialog = document.body.appendChild(document.createElement('dialog'));
  mount({ columns, rows: people() }, dialog);
  dialog.showModal();
  await settle();
  expect(dialog.querySelector('table')!.getBoundingClientRect().width).toBeGreaterThan(200);
});

test('a reset of the form around the table keeps what is shown true', async () => {
  const form = document.body.appendChild(document.createElement('form'));
  const rows = Array.from({ length: 30 }, (_, at) => ({ id: at, name: `P${at}`, age: at }));
  mount({ columns, rows, selectable: true, selected: [0], pageSizes: [5, 10], pageSize: 10 }, form);
  form.reset();
  await settle();
  expect(form.querySelector<HTMLInputElement>('tbody input')!.checked).toBe(true);
  expect(form.querySelector('select')!.value).toBe('10');
});

test('selecting text of a row does not activate it, in a shadow root too', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  const onRowActivate = vi.fn();
  const table = mount({ columns, rows: people(), activatable: true, onRowActivate }, shadow);
  const text = table.root.querySelector('.lu-data-table__value')!;
  await userEvent.dblClick(text);
  onRowActivate.mockClear();
  const range = document.createRange();
  range.selectNodeContents(text);
  getSelection()!.removeAllRanges();
  getSelection()!.addRange(range);
  table.root
    .querySelector('tbody tr')!
    .dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
  expect(onRowActivate).not.toHaveBeenCalled();
});

test('negative big integers are sorted by their value', () => {
  const table = mount({
    columns,
    rows: [
      { id: 1, name: 'a', age: -3n },
      { id: 2, name: 'b', age: -5n },
    ],
    sort: { key: 'age', direction: 'asc' },
  });
  expect(table.column(1)).toEqual(['-5', '-3']);
});
