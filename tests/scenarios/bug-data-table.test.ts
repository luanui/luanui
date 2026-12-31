import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/styles/theme.css';
import '../../src/styles/data-table.css';
import {
  mountDataTable,
  unmountDataTable,
  updateDataTable,
  type DataTableConfig,
  type DataTableLink,
} from '../../src/data-table/table';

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

test('a new list of records that were changed in place is sorted again', () => {
  const rows = people();
  const table = mount({ columns, rows, sort: { key: 'age', direction: 'asc' } });
  rows[0].age = 50;
  table.set({ rows: [...rows] });
  expect(table.column(1)).toEqual(['40', '50']);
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
