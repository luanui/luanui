/** @jsxImportSource react */
import { useRef, useState } from 'react';
import { DataTable } from '../packages/react/src/index';
import { Code } from './code';
import { languages, Table } from './kit';
import '../src/styles/data-table.css';

export const dataTableSections = [
  ['playground', 'Playground'],
  ['use', 'Use'],
  ['options', 'Options'],
  ['events', 'Events'],
  ['keyboard', 'Keyboard'],
];

interface Customer {
  id: number;
  name: string;
  city: string;
  orders: number;
}

const names = ['Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Felipe', 'Gabriela', 'Heitor'];
const surnames = ['Almeida', 'Barbosa', 'Cardoso', 'Dias', 'Esteves', 'Ferreira', 'Gomes'];
const cities = ['Recife', 'Curitiba', 'Fortaleza', 'Salvador', 'Belém'];
const customers: Customer[] = Array.from({ length: 537 }, (_, at) => ({
  id: at + 1,
  name: `${names[at % names.length]} ${surnames[at % surnames.length]}`,
  city: cities[at % cities.length],
  orders: (at * 37) % 83,
}));

const columns = [
  { key: 'name', title: 'Name', sortable: true },
  { key: 'city', title: 'City', sortable: true },
  { key: 'orders', title: 'Orders', align: 'end' as const, width: 90, sortable: true },
];

/** Answers like a server: after a moment, only the page asked for. */
function ask(
  query: { porders: number; pageSize: number; sort: { key: string; direction: string } | null },
  fail: boolean,
) {
  const { page, pageSize, sort } = query;
  const list = [...customers];
  if (sort) {
    const key = sort.key as keyof Customer;
    const way = sort.direction === 'desc' ? -1 : 1;
    list.sort(
      (a, b) => way * String(a[key]).localeCompare(String(b[key]), undefined, { numeric: true }),
    );
  }
  const rows = list.slice((page - 1) * pageSize, page * pageSize);
  return new Promise<{ rows: Customer[]; total: number }>((resolve, reject) =>
    setTimeout(() => {
      if (fail) reject(new Error('The server did not answer'));
      else resolve({ rows, total: list.length });
    }, 600),
  );
}

const initial = {
  source: 'load',
  narrow: 'scroll',
  language: 'auto',
  size: 'medium',
  selectable: true,
  activatable: true,
  templates: false,
  fail: false,
};

function Playground() {
  const [set, setSet] = useState(initial);
  const [log, setLog] = useState<string[]>([]);
  const [reload, setReload] = useState(0);
  const failing = useRef(initial.fail);
  failing.current = set.fail;
  const note = (name: string, given: unknown) =>
    setLog((lines) => [`${name} ${JSON.stringify(given)}`, ...lines].slice(0, 6));

  const select = (name: 'source' | 'narrow' | 'language' | 'size', list: string[]) => (
    <label>
      {name}
      <select
        value={set[name]}
        onChange={(event) => setSet({ ...set, [name]: event.target.value })}
      >
        {list.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
  const check = (name: 'selectable' | 'activatable' | 'templates' | 'fail') => (
    <label>
      {name}
      <input
        type="checkbox"
        checked={set[name]}
        onChange={(event) => setSet({ ...set, [name]: event.target.checked })}
      />
    </label>
  );

  const code = [
    'label="Customers"',
    'columns={columns}',
    set.source === 'load' ? 'load={load}' : 'rows={customers}',
    'pageSizes={[5, 10, 25]}',
    set.selectable && 'selectable',
    set.activatable && 'activatable',
    set.narrow !== 'scroll' && `narrow="${set.narrow}"`,
    set.templates && 'renderCell={cell}',
    set.language !== 'auto' && `locale="${set.language}"`,
    set.size !== 'medium' && `size="${set.size}"`,
  ].filter(Boolean);

  return (
    <>
      <div className="card demo">
        <div className="stage">
          <DataTable
            key={set.source}
            label="Customers"
            columns={columns}
            load={set.source === 'load' ? (query) => ask(query, failing.current) : undefined}
            rows={set.source === 'rows' ? customers : undefined}
            reloadKey={reload}
            pageSizes={[5, 10, 25]}
            selectable={set.selectable}
            activatable={set.activatable}
            narrow={set.narrow as 'scroll'}
            locale={set.language === 'auto' ? undefined : set.language}
            size={set.size as 'medium'}
            {...(set.templates && {
              renderCell: (row, { column, value }) =>
                column.key === 'name' ? (
                  <a href={`#customer-${(row as Customer).id}`}>{String(value)}</a>
                ) : (
                  String(value)
                ),
            })}
            onSelectionChange={({ keys }) => note('onSelectionChange', keys)}
            onRowActivate={(row) => note('onRowActivate', row)}
            onSortChange={(sort) => note('onSortChange', sort)}
            onPageChange={(page) => note('onPageChange', page)}
            onError={(error) => note('onError', String(error))}
          />
        </div>
        <fieldset className="controls" aria-label="Options">
          {select('source', ['load', 'rows'])}
          {select('narrow', ['scroll', 'stack'])}
          {select('language', languages)}
          {select('size', ['small', 'medium', 'large'])}
          {check('selectable')}
          {check('activatable')}
          {check('templates')}
          {check('fail')}
          <button type="button" className="button" onClick={() => setReload(reload + 1)}>
            Reload
          </button>
        </fieldset>
      </div>
      <div className="results">
        <div>
          <span className="caption">Code</span>
          <Code>{`<DataTable\n  ${code.join('\n  ')}\n/>`}</Code>
        </div>
        <div>
          <span className="caption">Events, newest first</span>
          <pre aria-label="Events">{log.join('\n') || 'Use the table above'}</pre>
        </div>
      </div>
    </>
  );
}

const example = `import { DataTable } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/data-table.css';

<DataTable
  label="Customers"
  columns={[{ key: 'name', title: 'Name', sortable: true }]}
  load={({ page, pageSize, sort }, { signal }) => findCustomers(page, pageSize, sort, signal)}
/>`;

const options = [
  ['`columns`', 'none', '`key`, `title`, `align`, `width` and `sortable`.'],
  ['`rows`', 'none', 'All the records. The table sorts and pages them.'],
  ['`load`', 'none', 'Gives one page at a time: `{ rows, total }`.'],
  ['`reloadKey`', 'none', 'Asks `load` again when it changes.'],
  ['`rowKey`', '`id`', 'Property that identifies a record.'],
  ['`pageSize`, `pageSizes`', '`10`', 'Records of a page, and the sizes to choose from.'],
  ['`page`, `sort`', 'first, none', 'The page and the order on screen.'],
  ['`selectable`, `selected`', '`false`', 'Records can be marked, by their keys.'],
  ['`activatable`', '`false`', 'Rows can be activated.'],
  ['`narrow`', '`scroll`', '`stack` shows one record below another on narrow screens.'],
  ['`renderCell`, `renderTitle`', 'text', 'Templates of the cells and of the titles.'],
  ['`renderEmpty`, `renderFailure`', 'built in', 'Templates of an empty list and of a failure.'],
  ['`label`', 'none', 'Title of the table.'],
  ['`locale`, `texts`', 'of the browser', 'Language and texts.'],
  ['`size`', '`medium`', '`small`, `medium` or `large`.'],
  ['`rootClass`, `rootStyle`', 'none', 'Styles of the whole component.'],
];

const events = [
  ['`onSelectionChange`', 'The person marked or unmarked: `keys` and `rows`.'],
  ['`onRowActivate`', 'A row was activated: the record.'],
  ['`onSortChange`', 'The person chose an order.'],
  ['`onPageChange`', 'The page or its size changed.'],
  ['`onError`', '`load` failed.'],
];

const keys = [
  ['Enter, Space on a title', 'Ascending, descending, then no order.'],
  ['↑, ↓, Home, End on a row', 'Moves between rows.'],
  ['Enter on a row', 'Activates it.'],
  ['Space on a row', 'Marks it.'],
];

export function DataTablePage() {
  return (
    <>
      <div className="hero">
        <h1>Data Table</h1>
        <p>Records in columns, page by page, such as a list of customers.</p>
      </div>
      <section id="playground" aria-label="Playground">
        <Playground />
      </section>
      <section id="use">
        <h2>Use</h2>
        <p>A native table that also sorts, pages, loads and lets the person choose records.</p>
        <Code>{example}</Code>
      </section>
      <section id="options">
        <h2>Options</h2>
        <Table head={['Option', 'Default', 'What it does']} rows={options} />
      </section>
      <section id="events">
        <h2>Events</h2>
        <Table head={['Event', 'When']} rows={events} />
      </section>
      <section id="keyboard">
        <h2>Keyboard</h2>
        <Table head={['Key', 'Action']} rows={keys} />
      </section>
    </>
  );
}
