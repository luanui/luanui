import axe from 'axe-core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { frameworks } from '../hosts/every';
import type { Options } from '../hosts/host';
import '../../src/styles/theme.css';
import '../../src/styles/data-table.css';
import {
  mountDataTable,
  unmountDataTable,
  updateDataTable,
  type DataTableConfig,
  type DataTableLink,
} from '../../src/data-table/table';
import type { TableQuery, TableResult, TableRow } from '../../src/data-table/types';
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { DataTable } from '../../packages/react/src/index';

interface Patient {
  id: number;
  name: string;
  age?: number | null;
}

const columns = [
  { key: 'name', title: 'Name', sortable: true },
  { key: 'age', title: 'Age', sortable: true, align: 'end' as const, width: 120 },
];
const patients: Patient[] = [
  { id: 1, name: 'Carla', age: 40 },
  { id: 2, name: 'ana', age: 9 },
  { id: 3, name: 'Bruno' },
  { id: 4, name: 'Davi', age: 31 },
  { id: 5, name: 'Elisa', age: null },
];

const links: DataTableLink[] = [];
afterEach(() => {
  links.splice(0).forEach(unmountDataTable);
  document.body.replaceChildren();
});

const settle = async () => {
  for (let round = 0; round < 3; round++) {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  }
};

/** The controller on the element the component would draw. */
function mount(given: DataTableConfig = {}, width = 900) {
  const root = document.body.appendChild(document.createElement('div'));
  root.className = 'lu-data-table';
  root.dataset.size = 'medium';
  const link: DataTableLink = {};
  links.push(link);
  mountDataTable(link, root);
  // Given as an option, since the table writes the style of its element.
  let config: DataTableConfig = { locale: 'en-US', rootStyle: { width }, ...given };
  updateDataTable(link, config);

  const find = <Type extends Element = HTMLElement>(selector: string) =>
    root.querySelector(selector) as unknown as Type;
  const all = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
  return {
    root,
    link,
    find,
    all,
    set(next: DataTableConfig = {}) {
      config = { ...config, ...next };
      updateDataTable(link, config);
    },
    /** The text of one column, from the top. */
    column: (at = 0) =>
      all('tbody tr').map(
        (row) => row.querySelectorAll('.lu-data-table__value')[at].textContent as string,
      ),
    rows: () => all('tbody tr'),
    title: (name: string) =>
      all('.lu-data-table__sort').find((node) => node.textContent!.startsWith(name))!,
    move: (name: string) => find<HTMLButtonElement>(`[aria-label="${name} page"]`),
    status: () => find('[role="status"]').textContent,
    note: () => find('.lu-data-table__note').textContent,
    footer: () => find('.lu-data-table__footer'),
    range: () => find('.lu-data-table__summary span').textContent,
    position: () => find('.lu-data-table__position').textContent,
    boxes: () => all('tbody input[type="checkbox"]') as HTMLInputElement[],
    selectAll: () => find<HTMLInputElement>('thead input'),
    chosen: () => find('.lu-data-table__summary span:nth-child(2)').textContent,
    clear: () => find<HTMLButtonElement>('.lu-data-table__clear'),
  };
}

const click = async (target: Element) => {
  await userEvent.click(target);
  await settle();
};
const press = async (keys: string) => {
  await userEvent.keyboard(keys);
  await settle();
};

/** A server of 100,000 patients, which answers when the test says so. */
function server(total = 100_000) {
  const patient = (at: number) => ({ id: at + 1, name: `Patient ${at + 1}`, age: at % 90 });
  const calls: {
    query: TableQuery;
    signal: AbortSignal;
    answer(count?: number): Promise<void>;
    fail(): Promise<void>;
  }[] = [];
  const load = (query: TableQuery, { signal }: { signal: AbortSignal }) =>
    new Promise<TableResult>((resolve, reject) => {
      calls.push({
        query,
        signal,
        async answer(count = total) {
          const start = (query.page - 1) * query.pageSize;
          const length = Math.max(0, Math.min(query.pageSize, count - start));
          const down = query.sort?.direction === 'desc';
          const rows = Array.from({ length }, (_, at) =>
            patient(down ? count - 1 - start - at : start + at),
          );
          resolve({ rows, total: count });
          await settle();
        },
        async fail() {
          reject(new Error('offline'));
          await settle();
        },
      });
    });
  return { load, calls, last: () => calls.at(-1)! };
}

describe('a list of the application', () => {
  test('is shown under the titles, sorted and paged', async () => {
    const onSortChange = vi.fn();
    const onPageChange = vi.fn();
    const table = mount({
      columns,
      rows: patients,
      pageSizes: [2, 10],
      label: 'Patients',
      onSortChange,
      onPageChange,
    });
    expect(table.find('caption').textContent).toBe('Patients');
    expect(table.all('th').map((cell) => cell.firstElementChild!.textContent)).toEqual([
      'Name↕',
      'Age↕',
    ]);
    expect(table.all('col')[1].style.width).toBe('120px');
    expect(table.column()).toEqual(['Carla', 'ana']);
    expect(table.column(1)).toEqual(['40', '9']);
    expect(table.range()).toBe('1–2 of 5');
    expect(table.position()).toBe('Page 1 of 3');

    await click(table.move('Next'));
    expect(table.column()).toEqual(['Bruno', 'Davi']);
    expect(onPageChange).toHaveBeenLastCalledWith({ page: 2, pageSize: 2 });
    expect(table.status()).toBe('3–4 of 5');

    await click(table.title('Name'));
    expect(table.column()).toEqual(['ana', 'Bruno']);
    expect(table.find('th').getAttribute('aria-sort')).toBe('ascending');
    expect(table.status()).toBe('Sorted by Name, ascending. 1–2 of 5');
    expect(onSortChange).toHaveBeenLastCalledWith({ key: 'name', direction: 'asc' });
    expect(onPageChange).toHaveBeenLastCalledWith({ page: 1, pageSize: 2 });
    onPageChange.mockClear();
    await click(table.title('Name'));
    expect(table.column()).toEqual(['Elisa', 'Davi']);
    expect(table.status()).toBe('Sorted by Name, descending. 1–2 of 5');
    expect(onPageChange).not.toHaveBeenCalled();
    await click(table.title('Name'));
    expect(table.column()).toEqual(['Carla', 'ana']);
    expect(table.find('th').hasAttribute('aria-sort')).toBe(false);
    expect(onSortChange).toHaveBeenLastCalledWith(null);
    expect(table.status()).toBe('Sorting removed. 1–2 of 5');
    // The same again, such as on a render of the application, says nothing more.
    table.set({ rows: [...patients] });
    expect(table.status()).toBe('Sorting removed. 1–2 of 5');
    // It was said of the change, not of the pages after it.
    await click(table.move('Next'));
    expect(table.status()).toBe('3–4 of 5');
    await click(table.move('First'));
    // Also when the application takes the order away.
    table.set({ sort: { key: 'name', direction: 'asc' } });
    table.set({ sort: null });
    expect(table.status()).toBe('Sorting removed. 1–2 of 5');

    // Numbers by their value, and records without one at the end in both directions.
    table.set({ pageSize: 5 });
    await click(table.title('Age'));
    expect(table.column()).toEqual(['ana', 'Davi', 'Carla', 'Bruno', 'Elisa']);
    // WebKit does not focus a button that is clicked.
    table.title('Age').focus();
    await press('{Enter}');
    expect(table.column()).toEqual(['Carla', 'Davi', 'ana', 'Bruno', 'Elisa']);
    expect(document.activeElement).toBe(table.title('Age'));

    const size = table.find<HTMLSelectElement>('select');
    expect(Array.from(size.options, (option) => option.value)).toEqual(['2', '5', '10']);
    await userEvent.selectOptions(size, '2');
    expect(onPageChange).toHaveBeenLastCalledWith({ page: 1, pageSize: 2 });
    await click(table.move('Last'));
    expect(table.position()).toBe('Page 3 of 3');
    expect(table.move('Next').getAttribute('aria-disabled')).toBe('true');
    table.move('Last').focus();
    onPageChange.mockClear();
    await press('{Enter}');
    // Not disabled, so the focus stays on it.
    expect(document.activeElement).toBe(table.move('Last'));
    await click(table.find('nav'));
    expect(onPageChange).not.toHaveBeenCalled();
    await click(table.move('Previous'));
    await click(table.move('First'));
    expect(table.position()).toBe('Page 1 of 3');
  });

  test('follows what the application changes, without losing the focus for the same', async () => {
    const onPageChange = vi.fn();
    const onRowActivate = vi.fn();
    const table = mount({
      columns,
      rows: patients,
      pageSize: 2,
      page: 3,
      sort: { key: 'name', direction: 'asc' },
      activatable: true,
      onPageChange,
      onRowActivate,
    });
    expect(table.column()).toEqual(['Elisa']);
    await click(table.move('Previous'));
    expect(table.column()).toEqual(['Carla', 'Davi']);
    const row = table.rows()[1];
    row.focus();
    // Written again on each render: the same page and order, and new arrays and functions.
    for (let round = 0; round < 2; round++) {
      table.set({
        columns: structuredClone(columns),
        rows: [...patients],
        page: 3,
        sort: { key: 'name', direction: 'asc' },
        onRowActivate: (given) => onRowActivate(given),
      });
    }
    expect(table.rows()[1]).toBe(row);
    expect(document.activeElement).toBe(row);
    expect(table.position()).toBe('Page 2 of 3');

    // New objects with the same content keep their rows, and are the ones given from then on.
    const copies = patients.map((patient) => ({ ...patient }));
    table.set({ rows: copies });
    expect(table.rows()[1]).toBe(row);
    await press('{Enter}');
    expect(onRowActivate).toHaveBeenLastCalledWith(copies[3]);

    // A row that changed is drawn again, with the focus where it was.
    table.set({ rows: copies.map((patient) => ({ ...patient, age: 50 })) });
    expect(table.rows()[1]).not.toBe(row);
    expect(document.activeElement).toBe(table.rows()[1]);
    // And also when it moves up.
    table.set({ rows: copies.filter((patient) => patient.id !== 1) });
    expect(table.column()).toEqual(['Davi', 'Elisa']);
    expect(document.activeElement).toBe(table.rows()[0]);
    // When it leaves, the focus goes to what took its place, and then to the table.
    table.set({ rows: copies.filter((patient) => patient.id !== 4) });
    expect(document.activeElement).toBe(table.rows()[0]);
    table.set({ rows: [] });
    expect(document.activeElement).toBe(table.find('.lu-data-table__frame'));
    expect(table.note()).toBe('No records found.');
    expect(table.status()).toBe('No records found.');
    expect(table.footer().hidden).toBe(true);
    // Without records the page is kept, as they may still be coming.
    expect(onPageChange).toHaveBeenCalledTimes(1);
    table.set({ rows: patients });
    expect(table.position()).toBe('Page 2 of 3');

    // A page that stopped existing gives way to the last one.
    table.set({ rows: patients.slice(0, 2) });
    expect(table.position()).toBe('Page 1 of 1');
    await settle();
    expect(onPageChange).toHaveBeenLastCalledWith({ page: 1, pageSize: 2 });

    table.set({ rows: patients, page: 2 });
    expect(table.column()).toEqual(['Carla', 'Davi']);
    table.set({ sort: null, page: 0, pageSize: -1 });
    expect(table.column()).toEqual(['Carla']);
    table.set({ pageSize: 0 });
    expect(table.rows()).toHaveLength(5);
  });

  test('compares dates, accepts odd records and writes everything as text', () => {
    const loop: Record<string, unknown> = { id: 'x', name: '<img src=x>', when: new Date(2026, 0) };
    loop.self = loop;
    const rows = [
      loop,
      { id: 7, name: 'b10', when: new Date(2025, 0) },
      { id: 7, name: 'b9', when: new Date(2024, 0) },
      { name: 'none' },
    ];
    const table = mount({
      columns: [
        { key: 'name', title: 'Name', width: '50%', align: 'center' },
        { key: 'when', title: 'When' },
      ],
      rows,
      sort: { key: 'name', direction: 'asc' },
    });
    expect(table.column()).toEqual(['<img src=x>', 'b9', 'b10', 'none']);
    expect(table.find('img')).toBeNull();
    expect(table.all('col')[0].style.width).toBe('50%');
    const [first] = table.rows();
    table.set({ rows: [...rows] });
    expect(table.rows()[0]).toBe(first);
    table.set({ sort: { key: 'when', direction: 'asc' } });
    expect(table.column()).toEqual(['b9', 'b10', '<img src=x>', 'none']);
    // A new list of records that were changed in place is sorted again.
    rows[1].when = new Date(2023, 0);
    table.set({ rows: [...rows] });
    expect(table.column()).toEqual(['b10', 'b9', '<img src=x>', 'none']);
    // Big integers by their value, also negative ones and beside numbers.
    table.set({ rows: [-3n, -5n, -4, -3n].map((when, id) => ({ id, name: `${when}`, when })) });
    expect(table.column()).toEqual(['-5', '-4', '-3', '-3']);
  });

  test('says nothing before there is something to show', () => {
    const table = mount();
    expect(table.status()).toBe('');
    expect(table.note()).toBe('');
    expect(table.footer().hidden).toBe(true);
    expect(table.find('caption')).toBeNull();
    table.set({ rows: patients });
    expect(table.rows()).toHaveLength(5);
  });
});

describe('a function that gives the pages', () => {
  test('is asked only for the page shown, and a late answer changes nothing', async () => {
    const api = server();
    const onPageChange = vi.fn();
    const table = mount({ columns, load: api.load, pageSize: 20, onPageChange });
    // Options set one after another ask once.
    table.set({ page: 2 });
    table.set({ sort: { key: 'name', direction: 'asc' } });
    await settle();
    expect(api.calls).toHaveLength(1);
    expect(api.last().query).toEqual({
      page: 2,
      pageSize: 20,
      sort: { key: 'name', direction: 'asc' },
    });
    expect(table.note()).toBe('Loading…');
    expect(table.status()).toBe('Loading…');
    expect(table.find('table').getAttribute('aria-busy')).toBe('true');
    expect(table.footer().hidden).toBe(true);
    await api.last().answer();
    expect(table.column()[0]).toBe('Patient 21');
    expect(table.range()).toBe('21–40 of 100,000');
    expect(table.position()).toBe('Page 2 of 5,000');
    expect(table.status()).toBe('Sorted by Name, ascending. 21–40 of 100,000');
    expect(table.find('table').getAttribute('aria-busy')).toBe('false');

    // The same again, with a new function, asks nothing.
    table.set({ load: (query, control) => api.load(query, control), page: 2 });
    await settle();
    expect(api.calls).toHaveLength(1);

    await click(table.move('Next'));
    expect(table.column()[0]).toBe('Patient 21');
    await click(table.title('Name'));
    expect(api.calls).toHaveLength(3);
    expect(api.calls[1].signal.aborted).toBe(true);
    await api.calls[2].answer();
    await api.calls[1].answer();
    expect(table.column()[0]).toBe('Patient 100000');
    expect(table.position()).toBe('Page 1 of 5,000');

    await click(table.move('Last'));
    await click(table.move('Previous'));
    await api.calls[3].fail();
    await api.last().answer();
    expect(table.position()).toBe('Page 4,999 of 5,000');
    expect(table.rows()).toHaveLength(20);

    // After a filter the application asks again, and the page may be gone.
    table.set({ reloadKey: 'filtered' });
    await settle();
    expect(api.last().query.page).toBe(4999);
    await api.last().answer(45);
    expect(api.last().query.page).toBe(3);
    expect(onPageChange).toHaveBeenLastCalledWith({ page: 3, pageSize: 20 });
    await api.last().answer(45);
    expect(table.rows()).toHaveLength(5);
  });

  test('tells loading, empty and failure apart, and tries again', async () => {
    const api = server();
    const onError = vi.fn();
    const table = mount({ columns, load: api.load, onError });
    await settle();
    await api.last().answer(0);
    expect(table.note()).toBe('No records found.');
    expect(table.status()).toBe('No records found.');
    expect(table.footer().hidden).toBe(true);

    table.set({ reloadKey: 1 });
    await settle();
    await api.last().fail();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'offline' }));
    expect(table.note()).toBe('The records could not be loaded.Try again');
    expect(table.status()).toBe('The records could not be loaded.');
    table.find('.lu-data-table__retry').focus();
    await press('{Enter}');
    expect(table.note()).toBe('Loading…');
    expect(document.activeElement).toBe(table.find('.lu-data-table__frame'));
    await api.last().answer(30);
    expect(table.rows()).toHaveLength(10);
    expect(table.note()).toBe('');

    // A function that throws, or that answers something else, is a failure too.
    table.set({
      load: () => {
        throw new Error('no');
      },
      reloadKey: 2,
    });
    await settle();
    expect(table.note()).toContain('could not be loaded');
    expect(table.rows()).toHaveLength(0);
    table.set({ load: () => undefined as unknown as TableResult, reloadKey: 3 });
    await settle();
    expect(onError).toHaveBeenCalledTimes(3);
    // Without a total, the records given are all of them.
    table.set({ load: () => ({ rows: patients }) as TableResult, reloadKey: 4 });
    await settle();
    expect(table.range()).toBe('1–5 of 5');
  });

  test('draws the empty message and the failure of the application', async () => {
    const api = server();
    let retry: () => void = () => {};
    const renderEmpty = vi.fn(({ text }: { text: string }) => `Nothing. ${text}`);
    const table = mount({ columns, load: api.load, renderEmpty });
    await settle();
    await api.last().answer(0);
    table.set();
    table.set();
    expect(renderEmpty).toHaveBeenCalledTimes(1);
    expect(table.note()).toBe('Nothing. No records found.');
    table.set({
      reloadKey: 1,
      renderFailure: (state) => {
        retry = state.retry;
        return Object.assign(document.createElement('em'), { textContent: 'Broken' });
      },
    });
    await settle();
    await api.last().fail();
    expect(table.find('em').textContent).toBe('Broken');
    retry();
    await settle();
    expect(api.calls).toHaveLength(3);
    expect(table.note()).toBe('Loading…');
  });

  test('stops waiting when a list replaces it, or when the table leaves', async () => {
    const api = server();
    const onError = vi.fn();
    const table = mount({ columns, load: api.load, onError });
    await settle();
    table.set({ load: undefined, rows: patients });
    expect(api.calls[0].signal.aborted).toBe(true);
    await api.calls[0].fail();
    expect(table.rows()).toHaveLength(5);
    expect(table.note()).toBe('');

    table.set({ load: api.load });
    await settle();
    expect(api.calls).toHaveLength(2);
    unmountDataTable(table.link);
    expect(api.calls[1].signal.aborted).toBe(true);
    await api.calls[1].answer();
    expect(table.root.childElementCount).toBe(0);
    expect(onError).not.toHaveBeenCalled();
    // Without the table, nothing is done.
    updateDataTable(table.link, {});
    unmountDataTable(table.link);

    // Removed before the first question was made.
    const early = mount({ columns, load: api.load });
    unmountDataTable(early.link);
    await settle();
    expect(api.calls).toHaveLength(2);
  });
});

describe('choosing records', () => {
  test('keeps the marks across pages and gives the records', async () => {
    const api = server();
    const onSelectionChange = vi.fn();
    const table = mount({
      columns,
      load: api.load,
      pageSize: 3,
      selectable: true,
      onSelectionChange,
    });
    await settle();
    expect(table.selectAll().disabled).toBe(true);
    await api.last().answer();
    expect(table.boxes()[0].getAttribute('aria-label')).toBe('Select: Patient 1');
    await click(table.boxes()[1]);
    expect(onSelectionChange).toHaveBeenLastCalledWith({
      keys: [2],
      rows: [{ id: 2, name: 'Patient 2', age: 1 }],
    });
    expect(table.chosen()).toBe('1 selected');
    expect(table.selectAll().indeterminate).toBe(true);
    expect(table.rows()[1].hasAttribute('data-selected')).toBe(true);

    await click(table.move('Next'));
    await api.last().answer();
    expect(table.selectAll().checked).toBe(false);
    await click(table.selectAll());
    expect(onSelectionChange.mock.lastCall![0].keys).toEqual([2, 4, 5, 6]);
    expect(table.selectAll().checked).toBe(true);
    await click(table.move('Previous'));
    await api.last().answer();
    expect(table.boxes().map((box) => box.checked)).toEqual([false, true, false]);
    await click(table.boxes()[1]);
    expect(onSelectionChange.mock.lastCall![0].keys).toEqual([4, 5, 6]);
    await click(table.move('Next'));
    await api.last().answer();
    await click(table.selectAll());
    expect(onSelectionChange).toHaveBeenLastCalledWith({ keys: [], rows: [] });
    expect(table.chosen()).toBe('');
  });

  test('follows the marks of the application, by the identifier', async () => {
    const onSelectionChange = vi.fn();
    const rows = patients.map(({ id, ...rest }) => ({ ...rest, code: `p${id}` }));
    const table = mount({
      columns,
      rows: [...rows, { name: 'No code', age: 1 }, { code: 'p9', name: '' }],
      rowKey: 'code',
      pageSize: 10,
      selectable: true,
      selected: ['p2', 'p5'],
      onSelectionChange,
    });
    const checked = () => table.boxes().map((box) => box.checked);
    expect(checked()).toEqual([false, true, false, false, true, false, false]);
    expect(table.boxes()[5].disabled).toBe(true);
    expect(table.boxes()[5].getAttribute('aria-label')).toBe('Select: No code');
    expect(table.boxes()[6].getAttribute('aria-label')).toBe('Select: p9');

    // The order changes and the marks follow.
    await click(table.title('Name'));
    expect(
      table
        .rows()
        .filter((row) => row.querySelector('input')!.checked)
        .map((row) => row.querySelector('.lu-data-table__value')!.textContent),
    ).toEqual(['ana', 'Elisa']);

    await click(table.selectAll());
    const { keys, rows: records } = onSelectionChange.mock.lastCall![0];
    expect(keys).toEqual(['p2', 'p5', 'p3', 'p1', 'p4', 'p9']);
    expect(records.map((row: TableRow) => (row as { code: string }).code)).toEqual(keys);
    // Given back, then changed by the application.
    table.set({ selected: keys });
    table.set({ selected: ['p3', 'gone'] });
    expect(table.chosen()).toBe('2 selected, 1 not in the list');
    expect(checked().filter(Boolean)).toHaveLength(1);
    await click(table.boxes()[0]);
    expect(onSelectionChange.mock.lastCall![0].keys).toEqual(['p3', 'gone', 'p2']);
    expect(onSelectionChange.mock.lastCall![0].rows).toHaveLength(2);
    table.set({ selected: null });
    expect(table.chosen()).toBe('');

    table.set({ selectable: false });
    expect(table.boxes()).toHaveLength(0);
    expect(table.selectAll()).toBeNull();
  });

  test('is not undone by a choice written back late', async () => {
    const told: (string | number)[][] = [];
    const table = mount({
      columns,
      rows: patients,
      selectable: true,
      selected: [],
      onSelectionChange: ({ keys }) => told.push(keys),
    });
    const checked = () => table.boxes().map((box) => box.checked);
    // A click by script focuses nothing, as a click of a person does not in Safari.
    const choose = (at: number) => table.boxes()[at].click();
    choose(0);
    choose(1);
    table.set({ selected: told[0] });
    expect(checked().slice(0, 3)).toEqual([true, true, false]);
    table.set({ selected: told[1] });
    expect(checked().slice(0, 3)).toEqual([true, true, false]);
    // From outside the table, an earlier choice is what the application wants.
    choose(2);
    (document.activeElement as HTMLElement).blur();
    table.set({ selected: [1] });
    expect(checked().slice(0, 3)).toEqual([true, false, false]);
    // A hundred choices without an answer are remembered, no more.
    for (let round = 0; round < 101; round++) choose(1);
    table.set({ selected: [] });
    expect(checked().filter(Boolean)).toHaveLength(0);
    // After a while, a choice it had told is what the application wants, also from inside.
    table.boxes()[0].focus();
    choose(0);
    const earlier = told.at(-1);
    choose(1);
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + 11_000);
    table.set({ selected: earlier });
    expect(checked().slice(0, 3)).toEqual([true, false, false]);
  });

  test('stays as shown after a reset of the form around it', () => {
    const table = mount({
      columns,
      rows: patients,
      selectable: true,
      selected: patients.map((patient) => patient.id).slice(0, 2),
      pageSizes: [2, 4],
      pageSize: 4,
    });
    const form = document.body.appendChild(document.createElement('form'));
    form.append(table.root);
    const shown = () => [
      table.boxes().map((box) => box.checked),
      table.selectAll().checked,
      table.find<HTMLSelectElement>('select').value,
    ];
    form.reset();
    expect(shown()).toEqual([[true, true, false, false], false, '4']);
    table.set({ selected: patients.map((patient) => patient.id) });
    form.reset();
    expect(shown()).toEqual([[true, true, true, true], true, '4']);
  });

  test('says which marks are not in the list, and clears them all', async () => {
    const onSelectionChange = vi.fn();
    const table = mount({ columns, rows: patients, selectable: true, onSelectionChange });
    expect(table.clear().hidden).toBe(true);
    table.set({ selected: [1, 2, 9] });
    expect(table.chosen()).toBe('3 selected, 1 not in the list');
    expect(table.clear().textContent).toBe('Clear selection');
    table.set({ rows: patients.slice(1) });
    expect(table.chosen()).toBe('3 selected, 2 not in the list');
    // Records that may still be coming are not missed.
    table.set({ rows: undefined });
    expect(table.chosen()).toBe('3 selected');
    table.set({ rows: [] });
    expect(table.chosen()).toBe('3 selected, 3 not in the list');

    // Without records, the focus stays in the table when the whole footer leaves.
    table.clear().focus();
    await press('{Enter}');
    expect(onSelectionChange).toHaveBeenLastCalledWith({ keys: [], rows: [] });
    expect(document.activeElement).toBe(table.find('.lu-data-table__frame'));
    expect(table.footer().hidden).toBe(true);
    expect(table.status()).toBe('Selection cleared.');

    table.set({ rows: patients, locale: 'pt-BR', selected: [2, 9] });
    expect(table.chosen()).toBe('Selecionados: 2, 1 fora da lista');
    expect(table.clear().textContent).toBe('Limpar seleção');
    table.clear().focus();
    await press(' ');
    expect(table.boxes().map((box) => box.checked)).toEqual([false, false, false, false, false]);
    expect(table.clear().hidden).toBe(true);
    expect(document.activeElement).toBe(table.selectAll());

    // Also when the application takes the marks away.
    table.set({ locale: 'es-ES', selected: [1, 8, 9] });
    expect(table.chosen()).toBe('Seleccionados: 3, 2 fuera de la lista');
    expect(table.clear().textContent).toBe('Borrar selección');
    table.clear().focus();
    table.set({ selected: [] });
    expect(document.activeElement).toBe(table.selectAll());

    table.set({ selected: [1], selectable: false });
    expect(table.clear().hidden).toBe(true);
    expect(getComputedStyle(table.clear()).display).toBe('none');
  });

  test('clears the marks of other pages of a function, which it cannot miss', async () => {
    const api = server();
    const onSelectionChange = vi.fn();
    const table = mount({
      columns,
      load: api.load,
      selectable: true,
      selected: [1, 500],
      onSelectionChange,
    });
    await settle();
    await api.last().answer(30);
    expect(table.chosen()).toBe('2 selected');
    await click(table.clear());
    expect(onSelectionChange).toHaveBeenLastCalledWith({ keys: [], rows: [] });
    expect(table.chosen()).toBe('');
    expect(table.boxes()[0].checked).toBe(false);
    expect((await axe.run(table.root)).violations).toEqual([]);
  });

  test('activates a row with the pointer and the keyboard', async () => {
    const onRowActivate = vi.fn();
    const onSelectionChange = vi.fn();
    const table = mount({
      columns,
      rows: patients,
      selectable: true,
      activatable: true,
      onRowActivate,
      onSelectionChange,
      renderCell: (row, { column, value }) => {
        if (column.key !== 'name') return String(value ?? '');
        const node = document.createElement('span');
        node.append(String(value), document.createElement('button'));
        node.lastElementChild!.textContent = 'edit';
        return node;
      },
    });
    const stops = () => table.rows().map((row) => row.tabIndex);
    expect(stops()).toEqual([0, -1, -1, -1, -1]);
    await click(table.rows()[1].querySelectorAll('td')[2]);
    expect(onRowActivate).toHaveBeenLastCalledWith(patients[1]);
    expect(stops()).toEqual([-1, 0, -1, -1, -1]);
    // What has its own use does not activate the row.
    onRowActivate.mockClear();
    await click(table.rows()[2].querySelector('.lu-data-table__value button')!);
    await click(table.boxes()[2]);
    await click(table.boxes()[2].parentElement!);
    table.find('tbody').click();
    expect(onRowActivate).not.toHaveBeenCalled();
    expect(onSelectionChange).toHaveBeenCalledTimes(2);

    table.rows()[0].focus();
    await press('{ArrowUp}{ArrowDown}{ArrowDown}');
    expect(document.activeElement).toBe(table.rows()[2]);
    await press('{End}');
    expect(document.activeElement).toBe(table.rows()[4]);
    await press('{Home}{ArrowDown}{Enter}');
    expect(onRowActivate).toHaveBeenLastCalledWith(patients[1]);
    await press(' ');
    expect(onSelectionChange.mock.lastCall![0].keys).toEqual([2]);
    expect(document.activeElement).toBe(table.rows()[1]);
    await press(' x');
    expect(onSelectionChange.mock.lastCall![0].keys).toEqual([]);
    // A key held down activates once.
    onRowActivate.mockClear();
    await press('{Enter>3/}');
    expect(onRowActivate).toHaveBeenCalledTimes(1);

    // Keys of what is inside a row belong to it, and the focus stays when the row is drawn again.
    const inner = () => table.rows()[2].querySelector<HTMLElement>('.lu-data-table__value button')!;
    onRowActivate.mockClear();
    inner().focus();
    await press('{Enter}{ArrowDown}');
    expect(onRowActivate).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(inner());
    table.set({ rows: patients.map((patient) => ({ ...patient, age: 1 })) });
    expect(document.activeElement).toBe(inner());

    table.set({ selectable: false });
    table.rows()[0].focus();
    await press(' ');
    expect(onSelectionChange).toHaveBeenCalledTimes(4);
    table.set({ activatable: false });
    expect(table.rows()[0].hasAttribute('tabindex')).toBe(false);
    onRowActivate.mockClear();
    await click(table.rows()[0]);
    inner().focus();
    await press('{Enter}');
    expect(onRowActivate).not.toHaveBeenCalled();
  });
});

describe('never another record, and nothing old as current', () => {
  const names = (rows: TableRow[]) => rows.map((row) => (row as Patient).name);

  test('cannot mark records that share an identifier', async () => {
    const onSelectionChange = vi.fn();
    const rows = [
      { id: 1, name: 'Carla' },
      { id: 1, name: 'Paulo' },
      { id: 2, name: 'Rita' },
    ];
    const table = mount({ columns, rows, selectable: true, pageSize: 1, onSelectionChange });
    // The other one is on another page, and is known all the same.
    expect(table.boxes()[0].disabled).toBe(true);
    table.set({ pageSize: 10, selected: [1] });
    expect(table.boxes().map((box) => box.disabled)).toEqual([true, true, false]);
    expect(table.boxes().map((box) => box.checked)).toEqual([false, false, false]);
    await click(table.selectAll());
    expect(onSelectionChange.mock.lastCall![0].keys).toEqual([1, 2]);
    expect(names(onSelectionChange.mock.lastCall![0].rows)).toEqual(['Rita']);
    // The same records, told apart by something else.
    table.set({ rowKey: 'name', selected: [] });
    expect(table.boxes().map((box) => box.disabled)).toEqual([false, false, false]);
    // One that was marked alone, and is no longer: which one it was cannot be told.
    table.set({ rowKey: 'id', rows: rows.slice(0, 1), selected: [1] });
    table.set({ rows });
    await click(table.boxes()[2]);
    expect(names(onSelectionChange.mock.lastCall![0].rows)).toEqual(['Rita']);
  });

  test('marks and activates nothing while another page is on its way', async () => {
    const api = server();
    const onSelectionChange = vi.fn();
    const onRowActivate = vi.fn();
    const table = mount({
      columns,
      load: api.load,
      selectable: true,
      activatable: true,
      onSelectionChange,
      onRowActivate,
    });
    await settle();
    await api.last().answer(30);
    await click(table.move('Next'));
    // The old records are still there, and the range of the new page is not said of them.
    expect(table.range()).toBe('');
    await click(table.boxes()[0]);
    await click(table.selectAll());
    await click(table.rows()[1].querySelectorAll('td')[1]);
    table.rows()[1].focus();
    await press('{Enter} ');
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(onRowActivate).not.toHaveBeenCalled();
    expect(table.boxes()[0].checked).toBe(false);
    expect(table.selectAll().checked).toBe(false);
    await api.last().answer(30);
    expect(table.range()).toBe('11–20 of 30');
    // Nor after a failure, when there are no records of that range.
    table.set({ reloadKey: 1 });
    await settle();
    await api.last().fail();
    expect(table.range()).toBe('');
  });

  test('stays whole when a function of the application throws', async () => {
    const report = vi.spyOn(window, 'reportError').mockImplementation(() => {});
    const onRowActivate = vi.fn();
    const rows = patients.map((patient) => ({ ...patient }));
    Object.defineProperty(rows[3], 'age', {
      enumerable: true,
      get: () => {
        throw new Error('no birth date');
      },
    });
    const broken = () => {
      throw new Error('template');
    };
    const table = mount({ columns, rows, pageSize: 2, activatable: true, onRowActivate });
    table.set({
      page: 2,
      renderTitle: broken,
      renderCell: (_row, { column, value }) =>
        column.key === 'name' && value === 'Davi' ? broken() : (value as string),
    });
    // What is on screen is what is acted on. A value its template failed to draw is not shown,
    // as the template may be what hides it.
    expect(table.column()).toEqual(['Bruno', '⚠\uFE0E']);
    const mark = () => table.rows()[1].querySelector('.lu-data-table__value [role="img"]')!;
    expect(mark().getAttribute('aria-label')).toBe('Could not be shown');
    table.set({ locale: 'pt-BR' });
    expect(mark().getAttribute('aria-label')).toBe('Não foi possível exibir');
    table.set({ locale: 'es-ES' });
    expect(mark().getAttribute('aria-label')).toBe('No se pudo mostrar');
    // Nor is the value of the first column said in the name of the checkbox.
    table.set({ locale: 'en-US', selectable: true });
    // As a reader says it: the label of the box, then whatever the cell it points to shows.
    const names = () =>
      table.boxes().map((box) => {
        const [, cell] = box.getAttribute('aria-labelledby')?.split(' ') || [];
        const shows = cell ? ` ${document.getElementById(cell)!.textContent}` : '';
        return box.getAttribute('aria-label') + shows;
      });
    expect(names()).toEqual(['Select: Bruno', 'Select: 4']);
    expect((await axe.run(table.root)).violations).toEqual([]);
    table.set({ renderCell: broken });
    expect(names()).toEqual(['Select: 3', 'Select: 4']);
    // A template that hides part of the value hides it from a reader too.
    table.set({ renderCell: () => 'B***' });
    expect(names()).toEqual(['Select: B***', 'Select: B***']);
    await expect
      .element(page.getByRole('checkbox', { name: 'Select: B***' }).first())
      .toBeInTheDocument();
    // One that shows nothing leaves the identifier, so the boxes can be told apart.
    table.set({ renderCell: () => '' });
    expect(names()).toEqual(['Select: 3', 'Select: 4']);
    table.set({ renderCell: broken });
    expect(table.column(1)).toEqual(['⚠\uFE0E', '⚠\uFE0E']);
    table.set({ selectable: false, renderCell: undefined });
    // Nothing is written for a value that is not there.
    expect(table.column(1)).toEqual(['', '']);
    expect(table.title('Age').textContent).toBe('Age↕');
    await click(table.rows()[1].querySelector('td')!);
    expect(onRowActivate).toHaveBeenLastCalledWith(rows[3]);
    table.set({ rows: [], renderEmpty: broken });
    expect(table.note()).toBe('No records found.');
    table.set({ rows: undefined, load: () => Promise.reject(1), renderFailure: broken });
    await settle();
    expect(table.find('.lu-data-table__retry')).not.toBeNull();
    // An answer that is not a list is a failure, not an empty list.
    table.set({ load: () => ({ rows: {}, total: 3 }) as TableResult, reloadKey: 1 });
    await settle();
    expect(table.note()).toContain('could not be loaded');
    expect(report).toHaveBeenCalled();
    report.mockRestore();
  });

  test('does not activate a row for a click meant for something else', async () => {
    const onRowActivate = vi.fn();
    if (!customElements.get('own-action')) {
      class OwnAction extends HTMLElement {
        connectedCallback() {
          if (this.shadowRoot) return;
          this.attachShadow({ mode: 'open' }).innerHTML = '<button>x</button>';
        }
      }
      customElements.define('own-action', OwnAction);
    }
    const table = mount({
      columns,
      rows: patients,
      selectable: true,
      activatable: true,
      onRowActivate,
      renderCell: (_row, { column, value }) => {
        const node = document.createElement('span');
        node.innerHTML =
          '<span role="button">role</span><own-action></own-action><audio controls></audio>';
        if (column.key === 'name') node.prepend(String(value));
        return node;
      },
    });
    const row = table.rows()[1];
    // Beside the checkbox, in its cell.
    row.querySelector<HTMLElement>('.lu-data-table__select')!.click();
    row.querySelector<HTMLElement>('[role="button"]')!.click();
    row.querySelector('own-action')!.shadowRoot!.querySelector('button')!.click();
    row.querySelector('audio')!.click();
    // Text of the row was just selected, to be copied.
    getSelection()!.selectAllChildren(row.querySelector('.lu-data-table__value')!);
    row.click();
    expect(onRowActivate).not.toHaveBeenCalled();
    getSelection()!.removeAllRanges();
    row.click();
    expect(onRowActivate).toHaveBeenCalledTimes(1);
    // Also in a shadow root, which hides the selection, with the text dragged over by the mouse.
    const shadow = document.body.appendChild(document.createElement('div'));
    shadow.attachShadow({ mode: 'open' }).append(table.root);
    const value = row.querySelector<HTMLElement>('.lu-data-table__value')!;
    await userEvent.dragAndDrop(value, value, {
      sourcePosition: { x: 1, y: 8 },
      targetPosition: { x: 22, y: 8 },
    });
    expect(onRowActivate).toHaveBeenCalledTimes(1);
    // Only a caret in the text, or nothing at all, is not a selection.
    getSelection()!.collapse(value.firstChild!.firstChild, 1);
    row.click();
    getSelection()!.removeAllRanges();
    row.click();
    expect(onRowActivate).toHaveBeenCalledTimes(3);
    // A browser without the call that reads it, or with another form of it, still activates.
    const real = Selection.prototype.getComposedRanges;
    for (const other of [undefined, (...roots: ShadowRoot[]) => roots[0].host]) {
      Object.assign(Selection.prototype, { getComposedRanges: other });
      row.click();
    }
    Object.assign(Selection.prototype, { getComposedRanges: real });
    expect(onRowActivate).toHaveBeenCalledTimes(5);
  });

  test('keeps the focus in the table, and never on a control of another record', async () => {
    const edit = (_row: TableRow, { value }: { value: unknown }) => {
      const node = document.createElement('button');
      node.textContent = String(value ?? '');
      return node;
    };
    const table = mount({
      columns,
      rows: patients,
      pageSizes: [2],
      selectable: true,
      renderCell: edit,
    });
    const frame = table.find('.lu-data-table__frame');
    table.boxes()[0].focus();
    table.set({ rows: patients.slice(1) });
    expect(document.activeElement).toBe(frame);
    // Without an identifier, the same place says nothing about the record.
    table.set({ rows: [{ name: 'one' }, { name: 'two' }] });
    table.rows()[0].querySelector('button')!.focus();
    table.set({ rows: [{ name: 'two' }] });
    expect(document.activeElement).toBe(frame);

    // The titles may be drawn again, such as with a count in them.
    table.set({ rows: patients });
    table.title('Age').focus();
    table.set({ columns: [columns[0], { ...columns[1], title: 'Age (3)' }] });
    expect(document.activeElement).toBe(table.title('Age'));
    table.selectAll().focus();
    table.set({ locale: 'pt-BR' });
    expect(document.activeElement).toBe(table.selectAll());
    table.set({ columns: [columns[0]], selectable: false });
    expect(document.activeElement).toBe(frame);

    // The pages go away with the records, but not what says that some are marked.
    table.set({ locale: 'en-US', selectable: true, selected: [1, 2] });
    table.find('[aria-label="Next page"]').focus();
    table.set({ rows: [] });
    expect(document.activeElement).toBe(frame);
    expect(table.footer().hidden).toBe(false);
    expect(table.chosen()).toBe('2 selected, 2 not in the list');
    expect(table.range()).toBe('');
    expect(getComputedStyle(table.find('nav')).display).toBe('none');
  });

  test('sorts what is not a number with the empty, and names the scroll with the title', async () => {
    const rows = [
      { id: 1, name: 'a', age: 30, seen: new Date(2026, 0) },
      { id: 2, name: 'b', age: NaN, seen: new Date('x') },
      { id: 3, name: 'c', age: 20, seen: new Date(2025, 0) },
    ];
    const sort = { key: 'age', direction: 'asc' as const };
    const table = mount({ columns, rows, sort, rootStyle: { width: 60 } });
    expect(table.column()).toEqual(['c', 'a', 'b']);
    table.set({ sort: { key: 'seen', direction: 'desc' } });
    expect(table.column()).toEqual(['a', 'c', 'b']);
    await settle();
    table.set({ label: 'Of Ana' });
    await settle();
    table.set({ label: 'Of Eva' });
    expect(table.find('.lu-data-table__frame').getAttribute('aria-label')).toBe('Of Eva');
  });
});

describe('content and appearance', () => {
  test('uses the titles and cells of the application, and keeps them while the same', async () => {
    const renderCell = vi.fn((_row: TableRow, { value }: { value: unknown }) => {
      const node = document.createElement('span');
      node.innerHTML = '<input type="checkbox" aria-label="Own">';
      node.append(`> ${value}`);
      return node;
    });
    const onSelectionChange = vi.fn();
    const onSortChange = vi.fn();
    const table = mount({
      columns,
      rows: patients.slice(0, 1),
      renderCell,
      renderTitle: (column) => {
        const node = document.createElement('span');
        node.innerHTML = '<b></b><a href="#help">?</a><input type="checkbox" aria-label="Filter">';
        node.firstChild!.textContent = column.title;
        return node;
      },
      onSortChange,
      selectable: true,
      onSelectionChange,
    });
    table.set({ columns: structuredClone(columns), rows: [...patients.slice(0, 1)] });
    expect(renderCell).toHaveBeenCalledTimes(2);
    expect(table.column()).toEqual(['> Carla']);
    await click(table.find('th a'));
    expect(onSortChange).not.toHaveBeenCalled();
    await click(table.find('th b'));
    expect(onSortChange).toHaveBeenCalledTimes(1);
    // Fields of the application are not the marks of the table.
    await click(table.find('th[data-sortable] input'));
    await click(table.find('td input[aria-label="Own"]'));
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  test('has a width where its place takes the width of what it holds', async () => {
    const dialog = document.body.appendChild(document.createElement('dialog'));
    const table = mount({ columns, rows: patients });
    table.root.style.width = '';
    dialog.append(table.root);
    dialog.showModal();
    await settle();
    expect(table.find('table').getBoundingClientRect().width).toBeGreaterThan(200);
  });

  test('speaks the language of the page, with texts that can be replaced', () => {
    const table = mount({ columns, rows: [], locale: 'pt-BR' });
    expect(table.note()).toBe('Nenhum registro encontrado.');
    table.set({ locale: 'es-ES' });
    expect(table.note()).toBe('No se encontraron registros.');
    table.set({ texts: { empty: 'Vazio' }, rootStyle: { marginTop: 4 } });
    expect(table.note()).toBe('Vazio');
    expect(table.root.style.marginTop).toBe('4px');
  });

  test('puts one record below another on a narrow screen, still as a table', async () => {
    const table = mount({ columns, rows: patients, narrow: 'stack', selectable: true }, 360);
    const cell = table.all('tbody td')[1];
    const label = cell.querySelector<HTMLElement>('.lu-data-table__label')!;
    expect(label.textContent).toBe('Name');
    expect(label.getAttribute('aria-hidden')).toBe('true');
    expect(getComputedStyle(cell).display).toBe('grid');
    const [name, age] = Array.from(table.rows()[0].querySelectorAll('.lu-data-table__value'));
    expect(age.getBoundingClientRect().top).toBeGreaterThan(name.getBoundingClientRect().top);
    expect(table.all('[role="row"]')).toHaveLength(6);
    expect(table.all('[role="cell"]')).toHaveLength(15);
    expect(table.all('[role="columnheader"]')).toHaveLength(3);
    // The titles that sort are still there.
    await click(table.title('Name'));
    expect(table.column()[0]).toBe('ana');
    expect((await axe.run(table.root)).violations).toEqual([]);

    table.set({ rootStyle: { width: 900 } });
    await settle();
    expect(getComputedStyle(label).display).toBe('none');
  });

  test('keeps its layout and alignment to itself, not to a table inside a cell', () => {
    const inner = document.createElement('table');
    inner.innerHTML = '<tbody><tr><td><b data-align="center">1</b></td></tr></tbody>';
    mount(
      {
        columns: columns.slice(0, 1),
        rows: patients.slice(0, 1),
        narrow: 'stack',
        renderCell: () => inner,
      },
      360,
    );
    expect(getComputedStyle(inner).display).toBe('table');
    expect(getComputedStyle(inner.querySelector('td')!).display).toBe('table-cell');
    expect(getComputedStyle(inner.querySelector('b')!).textAlign).not.toBe('center');
  });

  test('scrolls on a narrow screen, with the keyboard too', async () => {
    const long = Array.from({ length: 6 }, (_, at) => ({ key: `c${at}`, title: `Column ${at}` }));
    const rows = [
      { id: 1, ...Object.fromEntries(long.map(({ key }) => [key, 'Some long value'])) },
    ];
    const table = mount({ columns: long, rows }, 360);
    const frame = table.find('.lu-data-table__frame');
    await settle();
    expect(table.find('.lu-data-table__label')).toBeNull();
    expect(frame.scrollWidth).toBeGreaterThan(frame.clientWidth);
    expect(frame.tabIndex).toBe(0);
    expect(frame.getAttribute('aria-label')).toBe('Table');
    expect((await axe.run(table.root)).violations).toEqual([]);
    table.set({ columns: long.slice(0, 1) });
    await settle();
    expect(frame.tabIndex).toBe(-1);
    expect(frame.hasAttribute('role')).toBe(false);
    table.set({ columns: long, label: 'Wide' });
    await settle();
    expect(frame.getAttribute('aria-label')).toBe('Wide');
  });

  test('has no accessibility violation', async () => {
    const api = server();
    const table = mount({
      columns,
      load: api.load,
      label: 'Patients',
      pageSizes: [5, 10],
      selectable: true,
      activatable: true,
      sort: { key: 'name', direction: 'asc' },
    });
    const check = async () =>
      expect(
        (await axe.run(document.body, { rules: { region: { enabled: false } } })).violations,
      ).toEqual([]);
    await settle();
    await check();
    await api.last().answer();
    await click(table.boxes()[0]);
    await check();
    table.set({ reloadKey: 1 });
    await settle();
    await api.last().fail();
    await check();
    document.documentElement.dataset.luTheme = 'dark';
    document.body.style.background = 'Canvas';
    await check();
    delete document.documentElement.dataset.luTheme;
    document.body.style.background = '';
  });
});

describe.each(frameworks)('a data table in %s', (_name, start) => {
  test('shows the records, takes new ones and tells what was chosen', async () => {
    const container = document.body.appendChild(document.createElement('div'));
    // Where an element with no width of its own would collapse.
    container.style.cssText = 'display:flex;width:800px';
    const onRowActivate = vi.fn();
    const onSelectionChange = vi.fn();
    const app = await start(
      container,
      {
        columns,
        rows: patients,
        selectable: true,
        activatable: true,
        onRowActivate,
        onSelectionChange,
      } as unknown as Options,
      'DataTable',
    );
    await settle();
    const rows = () => container.querySelectorAll<HTMLElement>('tbody tr');
    expect(rows()).toHaveLength(5);
    expect(container.querySelector('table')!.getBoundingClientRect().width).toBeGreaterThan(700);
    await userEvent.click(rows()[1].querySelectorAll('td')[1]);
    expect(onRowActivate).toHaveBeenCalledWith(patients[1]);
    await userEvent.click(rows()[2].querySelector('input')!);
    expect(onSelectionChange).toHaveBeenLastCalledWith(expect.objectContaining({ keys: [3] }));
    await app.set({ rows: patients.slice(0, 2) } as unknown as Options);
    await settle();
    expect(rows()).toHaveLength(2);
    app.remove();
  });
});

describe('a table inside a page of the application', () => {
  const columns = [
    { key: 'name', title: 'Name' },
    { key: 'price', title: 'Price' },
  ];

  function mount(given: DataTableConfig, parent: HTMLElement = document.body) {
    const root = parent.appendChild(document.createElement('div'));
    root.className = 'lu-data-table';
    const link: DataTableLink = {};
    links.push(link);
    mountDataTable(link, root);
    let config: DataTableConfig = { locale: 'en-US', ...given };
    updateDataTable(link, config);
    return {
      root,
      set(next: DataTableConfig) {
        config = { ...config, ...next };
        updateDataTable(link, config);
      },
      rows: () => Array.from(root.querySelectorAll<HTMLElement>(':scope > div table > tbody > tr')),
    };
  }

  test('a checkbox of a table inside a cell does not mark a record of the outer table', async () => {
    const onSelectionChange = vi.fn();
    mount({
      columns,
      rows: [{ id: 1, name: 'Outer', price: 1 }],
      selectable: true,
      onSelectionChange,
      // A master and its details: a second table drawn in a cell.
      renderCell: (_row, { column }) => {
        if (column.key !== 'name') return '';
        const holder = document.createElement('div');
        mount({ columns, rows: [{ id: 50, name: 'Detail', price: 2 }], selectable: true }, holder);
        return holder;
      },
    });
    const inner = document.querySelector<HTMLInputElement>(
      '.lu-data-table .lu-data-table tbody input',
    )!;
    await userEvent.click(inner);
    await settle();
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  test('a row is neither marked nor activated inside a disabled fieldset', async () => {
    const onSelectionChange = vi.fn();
    const onRowActivate = vi.fn();
    const fieldset = document.body.appendChild(document.createElement('fieldset'));
    fieldset.disabled = true;
    const table = mount(
      {
        columns,
        rows: [{ id: 1, name: 'Ana', price: 1 }],
        selectable: true,
        activatable: true,
        onSelectionChange,
        onRowActivate,
      },
      fieldset,
    );
    expect(table.root.querySelector('tbody input')!.matches(':disabled')).toBe(true);
    table.rows()[0].focus();
    await userEvent.keyboard(' {Enter}');
    table.rows()[0].click();
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(onRowActivate).not.toHaveBeenCalled();
    fieldset.disabled = false;
    table.rows()[0].click();
    expect(onRowActivate).toHaveBeenCalledTimes(1);
  });

  test('keys with Alt, Ctrl or Meta on a row are left to the browser', () => {
    const table = mount({
      columns,
      rows: [
        { id: 1, name: 'Ana', price: 1 },
        { id: 2, name: 'Bia', price: 2 },
      ],
      activatable: true,
    });
    const row = table.rows()[0];
    row.focus();
    const taken = (
      [
        ['Home', { altKey: true }],
        ['End', { ctrlKey: true }],
        ['ArrowDown', { metaKey: true }],
      ] as const
    ).filter(([key, modifier]) => {
      const event = new KeyboardEvent('keydown', {
        key,
        ...modifier,
        bubbles: true,
        cancelable: true,
      });
      row.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(taken).toEqual([]);
  });

  test('a new value that JSON cannot tell apart is shown', () => {
    class Money {
      #cents: number;
      constructor(cents: number) {
        this.#cents = cents;
      }
      toString() {
        return `$${(this.#cents / 100).toFixed(2)}`;
      }
    }
    const table = mount({ columns, rows: [{ id: 1, name: 'Ana', price: new Money(100) }] });
    const price = () => table.rows()[0].querySelectorAll('.lu-data-table__value')[1].textContent;
    expect(price()).toBe('$1.00');
    table.set({ rows: [{ id: 1, name: 'Ana', price: new Money(999) }] });
    expect(price()).toBe('$9.99');
  });

  test('keeps the focus in the table when a focused custom element is drawn again', () => {
    if (!customElements.get('app-action')) {
      customElements.define(
        'app-action',
        class extends HTMLElement {
          constructor() {
            super();
            this.attachShadow({ mode: 'open', delegatesFocus: true }).innerHTML =
              '<button>edit</button>';
          }
        },
      );
    }
    const table = mount({
      columns,
      rows: [{ id: 1, name: 'Ana', price: 1 }],
      renderCell: () => document.createElement('app-action'),
    });
    table.root.querySelector('app-action')!.shadowRoot!.querySelector('button')!.focus();
    expect(document.activeElement!.localName).toBe('app-action');
    table.set({ rows: [{ id: 1, name: 'Ana', price: 2 }] });
    expect(table.root.contains(document.activeElement)).toBe(true);
  });

  test('keeps the focus in the table when the new element cannot take it yet', () => {
    const rows = (price: number) => [{ id: 1, name: 'Ana', price }];
    const table = mount({
      columns,
      rows: rows(1),
      // Only the first one is ready when it is drawn, as a component that draws itself later.
      renderCell: (row, { column }) => {
        if (column.key !== 'name') return '';
        const node = document.createElement('app-later');
        if ((row as { price: number }).price === 1) node.tabIndex = 0;
        return node;
      },
    });
    table.root.querySelector<HTMLElement>('app-later')!.focus();
    table.set({ rows: rows(2) });
    expect(table.root.contains(document.activeElement)).toBe(true);
  });

  test('a locale of null, as of a removed attribute, is the one of the browser', () => {
    const table = mount({ columns, rows: [{ id: 1, name: 'Ana', price: 1 }] });
    expect(() => table.set({ locale: null as unknown as string })).not.toThrow();
  });

  test('two columns of the same property have cells of their own', () => {
    const spots: unknown[] = [];
    mount({
      columns: [
        { key: 'id', title: 'Code' },
        { key: 'id', title: 'Actions' },
      ],
      rows: [{ id: 7 }],
      renderCell: (_row, cell) => {
        spots.push((cell as { spot?: string }).spot);
        return '';
      },
    });
    expect(new Set(spots).size).toBe(2);
  });

  test('two columns of the same property both keep their template content in React', async () => {
    const container = document.body.appendChild(document.createElement('div'));
    const root = createRoot(container);
    flushSync(() =>
      root.render(
        createElement(DataTable, {
          columns: [
            { key: 'id', title: 'Code' },
            { key: 'id', title: 'Actions' },
          ],
          rows: [{ id: 7 }],
          renderCell: (_row: object, { column }: { column: { title: string } }) =>
            createElement('em', null, column.title),
        }),
      ),
    );
    await settle();
    const shown = Array.from(container.querySelectorAll('tbody td'), (cell) => cell.textContent);
    root.unmount();
    expect(shown).toEqual(['Code', 'Actions']);
  });
});
