// The Data Table: a native table with one page of records, from a list or from a function of the
// application, which it sorts, pages and lets the person mark.
import { stillOwed } from '../core/codec';
import { isOn } from '../core/field';
import { applyStyle } from '../core/style';
import { button, element } from '../pickers/dom';
import { tableTexts, type TableTexts } from './texts';
import type {
  DataTableProps,
  RowKey,
  TableColumn,
  TableResult,
  TableRow,
  TableSort,
} from './types';

/** What the component hands to the controller. */
export type DataTableConfig = DataTableProps;

/** What has its own use inside a row or a title, content of the application included. */
const CONTROLS =
  'a[href], button, input, select, textarea, label, summary, dialog, [popover], [contenteditable], audio[controls], video[controls], [role=button], [role=link], [role=checkbox], [role=switch], [role=menuitem], [tabindex]';

/** A property of a record. A getter of the application that throws gives nothing. */
function valueOf(row: TableRow, key: string): unknown {
  try {
    return (row as Record<string, unknown>)[key];
  } catch (error) {
    reportError(error);
  }
}

/** Content of a template. Nothing when it throws, so the table is drawn to the end all the same. */
function custom(make: () => unknown): Node | string | undefined {
  try {
    const made = make();
    return made instanceof Node ? made : asText(made);
  } catch (error) {
    reportError(error);
  }
}

const asText = (value: unknown) => (value === null || value === undefined ? '' : String(value));
// Ids must not repeat between the tables of a page.
let named = 0;

const fill = (text: string, values: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (_, name) => values[name]);

/** Records in the order of a column. Records without the value stay at the end. */
function sortRows(rows: TableRow[], sort: TableSort, locale?: string): TableRow[] {
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  const direction = sort.direction === 'desc' ? -1 : 1;
  const isNumber = (value: unknown) =>
    ['number', 'bigint', 'boolean'].includes(typeof value) || value instanceof Date;
  // What is not a number or a date would leave the others out of order.
  const none = (value: unknown) => (isNumber(value) ? Number.isNaN(Number(value)) : !asText(value));
  return [...rows].sort((one, other) => {
    const a = valueOf(one, sort.key);
    const b = valueOf(other, sort.key);
    if (none(a) || none(b)) return Number(none(a)) - Number(none(b));
    const numbers = isNumber(a) && isNumber(b);
    // Compared, not subtracted: a BigInt may not fit in a number.
    const step = () =>
      Number((a as number) > (b as number)) - Number((a as number) < (b as number));
    return direction * (numbers ? step() : collator.compare(String(a), String(b)));
  });
}

interface Drawn {
  node: HTMLTableRowElement;
  box?: HTMLInputElement;
  row: TableRow;
  /** What the row was drawn from: the options and the content of the record. */
  look: string;
  data: unknown;
  /** Whether its identifier tells it from the others. */
  known?: boolean;
}

export function createDataTable(container: HTMLElement) {
  let config: DataTableConfig = {};
  let page = 1;
  let size = 10;
  let sort: TableSort | null = null;
  // What the application gave last, so that the same again changes nothing.
  const given: Record<string, string> = {};
  // The keys of the marked records, and the records that are known.
  const marked = new Map<RowKey, TableRow | undefined>();
  // The choices told that the application has not given back yet, oldest first.
  let owed: string[] = [];
  let owedAt = 0;
  // Keys of the records, those that more than one has, and where they were last looked for.
  const seen = new Set<RowKey>();
  const twins = new Set<RowKey>();
  let searched: TableRow[] | undefined;
  let searchedBy: string | undefined;
  // A list of the application, what it held, and the same in the order of the screen.
  let source: TableRow[] | undefined;
  let list: TableRow[] = [];
  let ordered: TableRow[] = [];
  let order = '';
  // Of a `load` function.
  let answer: TableRow[] = [];
  let loading = false;
  let failed = false;
  let asked = '';
  let turn = 0;
  let stop: AbortController | undefined;
  // On the screen.
  let total = 0;
  let shown: TableRow[] = [];
  let drawn = new Map<string, Drawn>();
  let current = 0;
  let headLook = '';
  let noteLook = '';
  let sizesLook = '';
  let said = '';
  // False while there is an order, true from when it is taken away until the page changes.
  let unsorted: boolean | undefined;
  let titles: { cell: HTMLElement; key: string; arrow: HTMLElement }[] = [];
  let all: HTMLInputElement | undefined;

  const status = element('div', { class: 'lu-data-table__status', role: 'status' });
  const caption = element('caption');
  const columnsGroup = element('colgroup');
  const head = element('thead', { role: 'rowgroup' });
  const body = element('tbody', { role: 'rowgroup' });
  const table = element('table', { role: 'table' }, columnsGroup, head, body);
  const frame = element('div', { class: 'lu-data-table__frame', tabindex: -1 }, table);
  const note = element('div', { class: 'lu-data-table__note' });
  const range = element('span');
  const chosen = element('span');
  const clear = element('button', { type: 'button', class: 'lu-data-table__clear' });
  const position = element('span', { class: 'lu-data-table__position' });
  const sizes = element('select');
  const sizesText = element('span');
  const sizesLabel = element('label', { class: 'lu-data-table__size' }, sizesText, sizes);
  const move = (to: string, sign: string) => {
    const node = button('lu-data-table__move', to, sign);
    node.dataset.go = to;
    return node;
  };
  const moves = [move('first', '«'), move('previous', '‹'), move('next', '›'), move('last', '»')];
  const pager = element('nav', {}, moves[0], moves[1], position, moves[2], moves[3]);
  const footer = element(
    'div',
    { class: 'lu-data-table__footer' },
    element('div', { class: 'lu-data-table__summary' }, range, chosen, clear),
    sizesLabel,
    pager,
  );
  container.append(status, frame, note, footer);
  container.setAttribute('data-lu-root', '');

  const texts = () => tableTexts(config.locale, config.texts);
  const pages = () => Math.max(1, Math.ceil(total / size));
  const focused = () => (container.getRootNode() as Document).activeElement as HTMLElement | null;
  const rowOf = (node: Node) => Array.from(body.children).findIndex((row) => row.contains(node));

  function keyOf(row: TableRow): RowKey | undefined {
    const key = valueOf(row, config.rowKey || 'id');
    return typeof key === 'string' || typeof key === 'number' ? key : undefined;
  }

  /** The key that tells a record from the others, without which it cannot be marked. */
  function idOf(row: TableRow): RowKey | undefined {
    const key = keyOf(row);
    return twins.has(key!) ? undefined : key;
  }

  function findTwins(records: TableRow[]): void {
    // A new list is a new array, so the same one is not gone through at each redraw.
    if (records === searched && config.rowKey === searchedBy) return;
    searched = records;
    searchedBy = config.rowKey;
    seen.clear();
    twins.clear();
    for (const row of records) {
      const key = keyOf(row);
      if (key === undefined) continue;
      if (seen.has(key)) twins.add(key);
      seen.add(key);
    }
    // Which of them was marked can no longer be told.
    twins.forEach((key) => marked.has(key) && marked.set(key, undefined));
  }

  /** What may have the focus in a row: the controls, and the elements of the application. */
  const focusables = (row: Element) =>
    Array.from(row.querySelectorAll<HTMLElement>('*')).filter(
      (node) => node.localName.includes('-') || node.matches(CONTROLS),
    );

  /** Whether the application gave something else than the last time. */
  function changed(name: string, value: unknown): boolean {
    if (value === undefined) return false;
    const text = JSON.stringify(value);
    if (given[name] === text) return false;
    given[name] = text;
    return true;
  }

  /** Stops waiting for what was asked. */
  function forget(): void {
    turn++;
    stop?.abort();
  }

  function ask(): void {
    const query = JSON.stringify([page, size, sort, config.reloadKey]);
    if (query === asked) return;
    asked = query;
    forget();
    loading = true;
    failed = false;
    const mine = turn;
    // Options set one after another, as on a Web Component, ask only once.
    queueMicrotask(() => mine === turn && run());
  }

  function run(): void {
    const mine = turn;
    stop = new AbortController();
    const { signal } = stop;
    new Promise<TableResult>((resolve) =>
      resolve(config.load!({ page, pageSize: size, sort }, { signal })),
    )
      .then(({ rows, total }) => {
        // Anything else would be shown as an empty list.
        if (!Array.isArray(rows)) throw new TypeError('load must answer { rows, total }');
        return { rows: rows.slice(), total: Number(total) || 0 };
      })
      .then(
        (result) => {
          if (mine !== turn) return;
          answer = result.rows;
          total = Math.max(result.total, answer.length);
          loading = false;
          // The page stopped existing: the last one is asked for.
          if (page > pages()) go(pages());
          else draw();
        },
        (error) => {
          if (mine !== turn) return;
          answer = [];
          loading = false;
          failed = true;
          draw();
          config.onError?.(error);
        },
      );
  }

  function take(): void {
    if (asked) {
      forget();
      asked = '';
      answer = [];
      loading = failed = false;
    }
    const rows = config.rows || [];
    const by = JSON.stringify([sort, config.locale]);
    // Another list may hold records that were changed in place, and the same one other records.
    if (
      by !== order ||
      config.rows !== source ||
      rows.length !== list.length ||
      rows.some((row, at) => row !== list[at])
    ) {
      order = by;
      source = config.rows;
      list = rows.slice();
      ordered = sort ? sortRows(list, sort, config.locale) : list;
    }
    total = ordered.length;
    // Without records the page is kept, as they may still be coming.
    if (total && page > pages()) {
      page = pages();
      const now = { page, pageSize: size };
      // Not while the framework is still giving the options.
      queueMicrotask(() => config.onPageChange?.(now));
    }
  }

  function refresh(): void {
    if (config.load) {
      // A list given before is not what is on screen any more.
      list = ordered = [];
      ask();
    } else take();
    draw();
  }

  function go(next: number): void {
    page = next;
    current = 0;
    unsorted = undefined;
    refresh();
    config.onPageChange?.({ page, pageSize: size });
  }

  // While a page is on its way the one on screen is the old one, so nothing is done with it.
  function activate(row: TableRow): void {
    // A row is not a field, so a disabled fieldset around the table does not stop it by itself.
    if (!loading && !container.closest('fieldset:disabled')) config.onRowActivate?.(row);
  }

  function mark(rows: TableRow[], on: boolean): void {
    // Drawn again, which undoes the checkbox.
    if (loading) return draw();
    for (const row of rows) {
      const key = idOf(row);
      if (key === undefined) continue;
      if (on) marked.set(key, row);
      else marked.delete(key);
    }
    list.forEach((row) => marked.has(idOf(row)!) && marked.set(idOf(row)!, row));
    tell();
  }

  function tell(): void {
    draw();
    const keys = [...marked.keys()];
    // An application that never writes back does not need them all.
    owed = stillOwed(owed, owedAt);
    owedAt = Date.now();
    if (owed.push(JSON.stringify(keys)) > 100) owed.shift();
    config.onSelectionChange?.({
      keys,
      rows: [...marked.values()].filter((row): row is TableRow => !!row),
    });
  }

  function drawHead(columns: TableColumn[], text: TableTexts): void {
    const row = element('tr', { role: 'row' });
    const widths: HTMLElement[] = [];
    all = undefined;
    titles = [];
    if (isOn(config.selectable)) {
      all = element('input', { type: 'checkbox', 'aria-label': text.selectAll });
      const words = element('span', { class: 'lu-data-table__all' }, text.selectAll);
      row.append(
        element(
          'th',
          { scope: 'col', role: 'columnheader', class: 'lu-data-table__select' },
          element('label', {}, all, words),
        ),
      );
      widths.push(element('col', { class: 'lu-data-table__select' }));
    }
    for (const column of columns) {
      const width = element('col');
      const { width: wanted } = column;
      if (wanted) width.style.width = typeof wanted === 'number' ? `${wanted}px` : wanted;
      widths.push(width);
      const cell = element('th', {
        scope: 'col',
        role: 'columnheader',
        'data-align': column.align || 'start',
      });
      const content = element('span');
      const own = config.renderTitle && custom(() => config.renderTitle!(column));
      content.append(own ?? column.title);
      if (column.sortable) {
        const arrow = element('span', { class: 'lu-data-table__arrow', 'aria-hidden': 'true' });
        const sorter = element(
          'button',
          { type: 'button', class: 'lu-data-table__sort', 'data-key': column.key },
          content,
          arrow,
        );
        cell.setAttribute('data-sortable', '');
        cell.append(sorter);
        titles.push({ cell, key: column.key, arrow });
      } else cell.append(content);
      row.append(cell);
    }
    columnsGroup.replaceChildren(...widths);
    head.replaceChildren(row);
  }

  function buildRow(row: TableRow, id: string, columns: TableColumn[]) {
    const key = keyOf(row);
    const unique = idOf(row) !== undefined;
    const node = element('tr', { role: 'row' });
    let box: HTMLInputElement | undefined;
    if (isOn(config.selectable)) {
      const name = asText(valueOf(row, columns[0]?.key)) || asText(key);
      box = element('input', { type: 'checkbox', 'aria-label': `${texts().select}: ${name}` });
      const label = element('label', {}, box);
      node.append(element('td', { role: 'cell', class: 'lu-data-table__select' }, label));
    }
    for (const [index, column] of columns.entries()) {
      const value = valueOf(row, column.key);
      // Another column of the same property has cells of its own.
      const repeated = columns.findIndex((one) => one.key === column.key) < index;
      const cellName = repeated ? `${column.key}/${index}` : column.key;
      const content = element('div', { class: 'lu-data-table__value' });
      // Tells the templates of a framework that it is the same cell, also with another record.
      const given = { column, value, spot: unique ? `${cellName}/${id}` : undefined };
      let own = config.renderCell && custom(() => config.renderCell!(row, given));
      // The template may be what hides the value, so a failed one never gives way to it.
      const failed = config.renderCell && own === undefined;
      if (failed) {
        const words = texts().unshown;
        own = element('span', { role: 'img', 'aria-label': words, title: words }, '⚠\uFE0E');
      }
      content.append(own ?? asText(value));
      // The checkbox is named by what the cell shows, which a template may draw later, and never
      // by the value it may hide. One that shows nothing to name it by leaves the identifier.
      if (box && column === columns[0] && config.renderCell) {
        const select = `${texts().select}:`;
        if (failed || own === '') box.setAttribute('aria-label', `${select} ${asText(key)}`);
        else {
          box.id = `lu-data-table-${++named}`;
          content.id = `${box.id}-name`;
          box.setAttribute('aria-label', select);
          box.setAttribute('aria-labelledby', `${box.id} ${content.id}`);
        }
      }
      const cell = element('td', { role: 'cell', 'data-align': column.align || 'start' }, content);
      if (config.narrow === 'stack') {
        // Seen beside the value when the titles are not above it. Readers have the titles.
        const title = element(
          'span',
          { class: 'lu-data-table__label', 'aria-hidden': 'true' },
          column.title,
        );
        cell.prepend(title);
      }
      node.append(cell);
    }
    return { node, box };
  }

  function drawBody(columns: TableColumn[]): void {
    const look = JSON.stringify([
      columns,
      isOn(config.selectable),
      config.narrow,
      config.rowKey,
      config.locale,
      config.texts,
      String(config.renderCell),
    ]);
    const rows = Array.from(body.children);
    const had = focused();
    const at = rowOf(had!);
    const within = at < 0 ? -1 : focusables(rows[at]).indexOf(had!);
    const held = Array.from(drawn.keys())[at];

    const next = new Map<string, Drawn>();
    current = Math.max(0, Math.min(current, shown.length - 1));
    shown.forEach((row, index) => {
      const key = keyOf(row);
      let id = `${typeof key}:${key}`;
      if (next.has(id)) id = `${index}/${id}`;
      let data: unknown = row;
      try {
        // Also as text, which is what is shown: JSON writes many objects as `{}`.
        const values = columns.map((column) => valueOf(row, column.key));
        data = JSON.stringify([row, values, values.map(asText)]);
      } catch {
        // A record that points to itself is only the same while it is the same object.
      }
      let made = drawn.get(id);
      // A template also receives the record itself, which may be another one with the same content.
      if (made?.look !== look || made.data !== data || (config.renderCell && made.row !== row)) {
        made = { ...buildRow(row, id, columns), row, look, data };
      }
      next.set(id, made);
      const unique = idOf(row);
      made.known = unique !== undefined;
      const selected = made.known && marked.has(unique!);
      // Kept, to give the records of the marks of the application.
      if (selected) marked.set(unique!, row);
      if (made.box) {
        // Also the default, which is what a reset of a form around the table goes back to.
        made.box.checked = made.box.defaultChecked = selected;
        made.box.disabled = !made.known;
      }
      made.node.toggleAttribute('data-selected', selected && !!made.box);
      if (isOn(config.activatable)) made.node.tabIndex = index === current ? 0 : -1;
      else made.node.removeAttribute('tabindex');
    });
    drawn = next;
    // Only what changed place is moved, so the focus stays where it is.
    const nodes = Array.from(next.values(), (made) => made.node);
    nodes.forEach((node, index) => {
      if (body.children[index] !== node) body.insertBefore(node, body.children[index] || null);
    });
    while (body.children.length > nodes.length) body.lastElementChild!.remove();
    if (at < 0 || focused() === had) return;
    const same = next.get(held);
    const node = same?.node || nodes[Math.min(at, nodes.length - 1)];
    // A control of another record is never focused: a key meant for one would act on the other.
    const target = within < 0 ? node : same?.known && focusables(node)[within];
    (target || frame).focus();
    // An element of the application may not take the focus yet.
    if (!container.contains(focused())) frame.focus();
  }

  function drawNote(state: string, text: TableTexts): void {
    const look = JSON.stringify([
      state,
      config.locale,
      config.texts,
      String(config.renderEmpty),
      String(config.renderFailure),
    ]);
    if (look === noteLook) return;
    noteLook = look;
    const had = note.contains(focused());
    const content: (Node | string)[] = [];
    if (state === 'loading') content.push(text.loading);
    if (state === 'empty') {
      const own = config.renderEmpty && custom(() => config.renderEmpty!({ text: text.empty }));
      content.push(own ?? text.empty);
    }
    if (state === 'failed') {
      const retry = () => {
        asked = '';
        refresh();
      };
      const own = config.renderFailure && custom(() => config.renderFailure!({ retry }));
      if (own !== undefined) content.push(own);
      else {
        const again = element('button', { type: 'button', class: 'lu-data-table__retry' });
        again.textContent = text.retry;
        again.addEventListener('click', retry);
        content.push(element('span', {}, text.failed), again);
      }
    }
    note.setAttribute('data-state', state);
    note.replaceChildren(...content);
    if (had) frame.focus();
  }

  function drawFooter(text: TableTexts): string {
    const number = new Intl.NumberFormat(config.locale);
    const words = fill(text.range, {
      from: number.format((page - 1) * size + 1),
      to: number.format(Math.min(page * size, total)),
      total: number.format(total),
    });
    const count = isOn(config.selectable) ? marked.size : 0;
    // Only a whole list tells which marks have no record.
    const outside =
      !config.load && config.rows ? [...marked.keys()].filter((key) => !seen.has(key)).length : 0;
    chosen.textContent = count
      ? fill(outside ? text.selectedOutside : text.selected, {
          count: number.format(count),
          outside: number.format(outside),
        })
      : '';
    clear.textContent = text.clearSelection;
    // Without records there are no pages, but what is marked is still said. What is about to
    // leave does not take the focus with it.
    const had = focused();
    if (had === clear ? !count : !total && footer.contains(had))
      (had === clear && all && !all.disabled ? all : frame).focus();
    clear.hidden = !count;
    footer.hidden = !total && !count;
    pager.hidden = !total;
    // Not said of the records of another page, or of none.
    range.textContent = total && !loading && !failed ? words : '';
    position.textContent = fill(text.page, {
      page: number.format(page),
      pages: number.format(pages()),
    });
    pager.setAttribute('aria-label', text.pages);
    moves.forEach((node, at) => {
      node.setAttribute('aria-label', text[node.dataset.go as 'first']);
      // Not `disabled`, which would drop the focus of who reaches the last page.
      node.setAttribute('aria-disabled', String(at < 2 ? page <= 1 : page >= pages()));
    });
    sizesLabel.hidden = !total || !config.pageSizes?.length;
    sizesText.textContent = text.pageSize;
    const offered = [...new Set([...(config.pageSizes || []).map(Number), size])];
    const look = JSON.stringify([offered, config.locale]);
    if (look !== sizesLook) {
      sizesLook = look;
      sizes.replaceChildren(
        ...offered
          .sort((one, other) => one - other)
          .map((value) => element('option', { value }, number.format(value))),
      );
    }
    for (const option of sizes.options)
      option.defaultSelected = option.selected = option.value === String(size);
    return words;
  }

  function draw(): void {
    const text = texts();
    const columns = config.columns || [];
    shown = config.load ? answer : ordered.slice((page - 1) * size, page * size);
    const state = loading
      ? 'loading'
      : failed
        ? 'failed'
        : shown.length
          ? 'rows'
          : config.load || config.rows
            ? 'empty'
            : 'none';

    if (config.label) {
      caption.textContent = config.label;
      table.prepend(caption);
    } else caption.remove();
    table.setAttribute('aria-busy', String(loading));
    const look = JSON.stringify([
      columns,
      isOn(config.selectable),
      config.locale,
      config.texts,
      String(config.renderTitle),
    ]);
    if (look !== headLook) {
      headLook = look;
      const had = focused();
      const within = head.contains(had);
      drawHead(columns, text);
      // The focus goes to the same title, or stays in the table.
      const same = titles.find((one) => one.key === had?.dataset.key)?.arrow.parentElement;
      if (within) (same || all || frame).focus();
    }
    for (const { cell, key, arrow } of titles) {
      const direction = sort?.key === key ? sort.direction : undefined;
      if (direction) cell.setAttribute('aria-sort', `${direction}ending`);
      else cell.removeAttribute('aria-sort');
      arrow.textContent = direction ? { asc: '▲', desc: '▼' }[direction] : '↕';
    }
    findTwins(config.load ? answer : list);
    drawBody(columns);
    if (all) {
      const keys = shown.map(idOf).filter((key): key is RowKey => key !== undefined);
      const count = keys.filter((key) => marked.has(key)).length;
      all.disabled = !keys.length;
      all.checked = all.defaultChecked = !!count && count === keys.length;
      all.indeterminate = !!count && count < keys.length;
    }
    drawNote(state, text);
    const words = drawFooter(text);
    // The area that scrolls follows the title of the table.
    if (frame.hasAttribute('role')) frame.setAttribute('aria-label', config.label || text.table);

    const column = columns.find((one) => one.key === sort?.key);
    if (sort) unsorted = false;
    else if (unsorted === false) unsorted = true;
    const sorted = column
      ? fill(sort!.direction === 'asc' ? text.ascending : text.descending, { column: column.title })
      : unsorted
        ? text.unsorted
        : '';
    const message =
      state === 'rows' ? `${sorted} ${words}`.trim() : state === 'none' ? '' : text[state];
    if (message !== said) status.textContent = said = message;
  }

  head.addEventListener('click', (event) => {
    const target = event.target as Element;
    const sorter = target.closest<HTMLElement>('.lu-data-table__sort');
    // A button or a link inside a title does its own work.
    if (!sorter || target.closest(CONTROLS) !== sorter) return;
    const key = sorter.dataset.key!;
    sort =
      sort?.key !== key
        ? { key, direction: 'asc' }
        : sort.direction === 'asc'
          ? { key, direction: 'desc' }
          : null;
    const moved = page > 1;
    page = 1;
    current = 0;
    refresh();
    config.onSortChange?.(sort);
    if (moved) config.onPageChange?.({ page, pageSize: size });
  });
  // Some browsers, as Safari, do not focus what is clicked, and the focus says that a choice is of
  // the person: see `selected`.
  head.addEventListener('change', (event) => {
    if (event.target !== all) return;
    all!.focus();
    mark(shown, all!.checked);
  });

  // Those of records that are not on screen, or no longer exist, included.
  clear.addEventListener('click', () => {
    clear.focus();
    marked.clear();
    tell();
    status.textContent = texts().cleared;
  });

  body.addEventListener('change', (event) => {
    const target = event.target as HTMLInputElement;
    const at = rowOf(target);
    // A table inside a cell has checkboxes of its own.
    if (target.matches('.lu-data-table__select input') && target.closest('tbody') === body) {
      target.focus();
      mark([shown[at]], target.checked);
    }
  });
  body.addEventListener('click', (event) => {
    const target = event.target as Element;
    const at = rowOf(target);
    if (at < 0 || !isOn(config.activatable)) return;
    const row = body.children[at];
    // A button, a link or a checkbox inside a row does its own work, one of a custom element
    // included, and so does the cell of the checkbox when the box is missed.
    const path = event.composedPath() as Element[];
    const inside = path.slice(0, path.indexOf(row));
    if (inside.some((node) => node.matches?.(`${CONTROLS}, .lu-data-table__select`))) return;
    // Text of the row that was just selected, such as to copy it.
    const picked = getSelection()!;
    // In a shadow root the selection only shows what is in it when told which roots those are.
    const shadowRoots: ShadowRoot[] = [];
    for (let at = container.getRootNode(); at instanceof ShadowRoot; at = at.host.getRootNode())
      shadowRoots.push(at);
    if (shadowRoots.length) {
      // Where the browser lacks this call, or has another form of it, the click activates.
      try {
        const [range] = picked.getComposedRanges({ shadowRoots });
        if (range?.collapsed === false && row.contains(range.startContainer)) return;
      } catch {
        // What is selected cannot be told.
      }
    } else if (!picked.isCollapsed && row.contains(picked.anchorNode)) return;
    activate(shown[at]);
  });
  body.addEventListener('focusin', (event) => {
    const at = rowOf(event.target as Node);
    if (!isOn(config.activatable) || at < 0) return;
    current = at;
    Array.from(body.children as HTMLCollectionOf<HTMLElement>).forEach((row, index) => {
      row.tabIndex = index === current ? 0 : -1;
    });
  });
  body.addEventListener('keydown', (event) => {
    // Only the keys of the row itself, not of what is inside it.
    const at = Array.from(body.children).indexOf(event.target as Element);
    // With a modifier, the key belongs to the browser.
    if (at < 0 || !isOn(config.activatable) || event.altKey || event.ctrlKey || event.metaKey)
      return;
    const row = shown[at];
    const places: Record<string, number> = {
      ArrowUp: at - 1,
      ArrowDown: at + 1,
      Home: 0,
      End: shown.length - 1,
    };
    if (event.key in places) {
      (body.children[places[event.key]] as HTMLElement | undefined)?.focus();
    } else if (event.key === 'Enter') {
      // A key held down activates once.
      if (!event.repeat) activate(row);
    } else if (event.key === ' ' && isOn(config.selectable)) {
      // Disabled also by a fieldset around the table.
      const box = body.children[at].querySelector('input')!;
      if (!box.matches(':disabled')) mark([row], !marked.has(idOf(row)!));
    } else return;
    event.preventDefault();
  });

  pager.addEventListener('click', (event) => {
    const to = (event.target as Element).closest<HTMLElement>('[data-go]')?.dataset.go;
    if (!to) return;
    const places: Record<string, number> = {
      first: 1,
      previous: page - 1,
      next: page + 1,
      last: pages(),
    };
    const next = Math.max(1, Math.min(pages(), places[to]));
    if (next !== page) go(next);
  });
  sizes.addEventListener('change', () => {
    size = Number(sizes.value);
    go(1);
  });

  // A table wider than its place is scrolled with the keyboard too.
  const watch = new ResizeObserver(() => {
    const scrolls = frame.scrollWidth > frame.clientWidth + 1;
    frame.tabIndex = scrolls ? 0 : -1;
    if (scrolls) {
      frame.setAttribute('role', 'group');
      frame.setAttribute('aria-label', config.label || texts().table);
    } else {
      frame.removeAttribute('role');
      frame.removeAttribute('aria-label');
    }
  });
  watch.observe(frame);
  watch.observe(table);

  return {
    update(next: DataTableConfig): void {
      // `null`, as of a removed attribute, and an empty text are refused by `Intl`.
      config = { ...next, locale: next.locale || undefined };
      const wanted = next.pageSize ?? next.pageSizes?.[0];
      if (changed('size', wanted)) size = Math.max(1, Math.floor(Number(wanted)) || 10);
      if (changed('page', next.page)) page = Math.max(1, Math.floor(Number(next.page)) || 1);
      if (changed('sort', next.sort)) sort = next.sort || null;
      if (changed('selected', next.selected)) {
        // Written back late, as after a server: while the person is in the table, an old choice does
        // not replace the newer ones.
        owed = stillOwed(owed, owedAt);
        const at = container.contains(focused()) ? owed.indexOf(given.selected) : -1;
        owed.splice(0, at < 0 ? owed.length : at + 1);
        if (!owed.length) {
          const keys = next.selected || [];
          for (const key of marked.keys()) if (!keys.includes(key)) marked.delete(key);
          keys.forEach((key) => marked.set(key, marked.get(key)));
        }
      }
      applyStyle(container, next.rootStyle);
      container.setAttribute('data-narrow', next.narrow === 'stack' ? 'stack' : 'scroll');
      refresh();
    },
    destroy(): void {
      // Nothing is asked or told after this, such as by a retry the application kept.
      config = {};
      forget();
      watch.disconnect();
      [status, frame, note, footer].forEach((node) => node.remove());
    },
  };
}

export interface DataTableLink {
  controller?: ReturnType<typeof createDataTable>;
}

// The component reaches its controller through these: some targets lose the type of the link.
export function mountDataTable(link: DataTableLink, container: HTMLElement): void {
  link.controller = createDataTable(container);
}

export function updateDataTable(link: DataTableLink, config: DataTableConfig): void {
  link.controller?.update(config);
}

export function unmountDataTable(link: DataTableLink): void {
  link.controller?.destroy();
  link.controller = undefined;
}
