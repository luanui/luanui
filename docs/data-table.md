# Data Table

Records in columns, page by page, such as a list of customers. It is a native table that also sorts, pages, loads and
lets the person choose records.

## Use

```tsx
import { DataTable, type TableColumn } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/data-table.css';

type Customer = { id: number; name: string; phone: string; orders: number };

const columns: TableColumn[] = [
  { key: 'name', title: 'Name', sortable: true },
  { key: 'phone', title: 'Phone' },
  { key: 'orders', title: 'Orders', align: 'end', width: 90, sortable: true },
];

export function Customers({ onOpen }: { onOpen: (id: number) => void }) {
  return (
    <DataTable
      label="Customers"
      columns={columns}
      load={({ page, pageSize, sort }, { signal }) =>
        fetch(`/customers?page=${page}&size=${pageSize}&sort=${sort?.key ?? ''}&order=${sort?.direction ?? ''}`, {
          signal,
        }).then((answer) => answer.json()) // { rows, total }
      }
      pageSizes={[10, 25, 50]}
      activatable
      onRowActivate={(row) => onOpen((row as Customer).id)}
    />
  );
}
```

In TypeScript, a record reaches the callbacks and templates as `TableRow`, which is any object: say what it is, as
above.

`<lu-data-table>` is the Web Component. `columns`, `rows`, `load` and the other lists and functions are set as
properties.

## One example per framework

Every framework needs the two stylesheets above, from its own package. The examples load one page at a time, draw one
column with a [template](#templates) and open a record.

### React

The example in [Use](#use), with the `renderCell` of [Templates](#templates).

### Vue

```vue
<script setup>
import { DataTable } from '@luanui/vue';

const columns = [
  { key: 'name', title: 'Name', sortable: true },
  { key: 'phone', title: 'Phone' },
];

async function load({ page, pageSize, sort }, { signal }) {
  const order = sort?.direction ?? '';
  const query = new URLSearchParams({ page, size: pageSize, sort: sort?.key ?? '', order });
  const answer = await fetch(`/customers?${query}`, { signal });
  return answer.json(); // { rows, total }
}

const open = (customer) => location.assign(`/customers/${customer.id}`);
</script>

<template>
  <DataTable label="Customers" :columns="columns" :load="load" activatable @row-activate="open">
    <template #cell="{ record, column, value }">
      <a v-if="column.key === 'name'" :href="`/customers/${record.id}`">{{ value }}</a>
      <template v-else>{{ value }}</template>
    </template>
  </DataTable>
</template>
```

### Svelte

```svelte
<script>
  import { DataTable } from '@luanui/svelte';

  const columns = [
    { key: 'name', title: 'Name', sortable: true },
    { key: 'phone', title: 'Phone' },
  ];

  async function load({ page, pageSize, sort }, { signal }) {
    const order = sort?.direction ?? '';
    const query = new URLSearchParams({ page, size: pageSize, sort: sort?.key ?? '', order });
    const answer = await fetch(`/customers?${query}`, { signal });
    return answer.json(); // { rows, total }
  }

  const open = (customer) => location.assign(`/customers/${customer.id}`);
</script>

{#snippet cell(record, { column, value })}
  {#if column.key === 'name'}
    <a href={`/customers/${record.id}`}>{value}</a>
  {:else}
    {value}
  {/if}
{/snippet}

<DataTable label="Customers" {columns} {load} {cell} activatable onRowActivate={open} />
```

### Angular

```ts
import { Component } from '@angular/core';
import {
  DataTable,
  TableCellTemplate,
  type TableColumn,
  type TableQuery,
  type TableResult,
  type TableRow,
} from '@luanui/angular';

@Component({
  selector: 'app-customers',
  imports: [DataTable, TableCellTemplate],
  template: `<lu-data-table
    label="Customers"
    [columns]="columns"
    [load]="load"
    [activatable]="true"
    (onRowActivate)="open($event)"
  >
    <ng-template luCell let-record let-column="column" let-value="value">
      @if (column.key === 'name') {
        <a [href]="'/customers/' + record.id">{{ value }}</a>
      } @else {
        {{ value }}
      }
    </ng-template>
  </lu-data-table>`,
})
export class Customers {
  columns: TableColumn[] = [
    { key: 'name', title: 'Name', sortable: true },
    { key: 'phone', title: 'Phone' },
  ];

  load = async (
    { page, pageSize, sort }: TableQuery,
    { signal }: { signal: AbortSignal },
  ): Promise<TableResult> => {
    const query = new URLSearchParams({
      page: String(page),
      size: String(pageSize),
      sort: sort?.key ?? '',
      order: sort?.direction ?? '',
    });
    const answer = await fetch(`/customers?${query}`, { signal });
    return answer.json();
  };

  open(row: TableRow) {
    location.assign(`/customers/${(row as { id: number }).id}`);
  }
}
```

### Web Components

```html
<lu-data-table label="Customers"></lu-data-table>

<script type="module">
  import '@luanui/webcomponent';

  const table = document.querySelector('lu-data-table');
  table.columns = [
    { key: 'name', title: 'Name', sortable: true },
    { key: 'phone', title: 'Phone' },
  ];
  table.load = async ({ page, pageSize, sort }, { signal }) => {
    const order = sort?.direction ?? '';
    const query = new URLSearchParams({ page, size: pageSize, sort: sort?.key ?? '', order });
    const answer = await fetch(`/customers?${query}`, { signal });
    return answer.json(); // { rows, total }
  };
  table.renderCell = (customer, { column, value }) => {
    if (column.key !== 'name') return String(value ?? '');
    const link = document.createElement('a');
    link.href = `/customers/${customer.id}`;
    link.textContent = value;
    return link;
  };
  table.activatable = true;
  table.onRowActivate = (customer) => location.assign(`/customers/${customer.id}`);
</script>
```

## Records

Give them in one of two ways:

- `rows`: all of them. The table sorts and pages them. Numbers, dates and `true`/`false` are sorted by their value, text
  by the rules of the locale, with `item 2` before `item 10`. Records without the value stay at the end. Give a new list
  when the records change.
- `load`: one page at a time. It receives `{ page, pageSize, sort }` and `{ signal }`, and answers `{ rows, total }`,
  where `total` counts all the pages. It may answer at once or with a promise.

`load` is called again only when the page, its size or the order changes. Only the answer to the last question is used,
and the previous one is canceled through `signal`. After a filter or a save, change `reloadKey` to ask for the same page
again. Changing the function alone asks nothing, so it may be written inside the markup. **Whatever the function reads
besides its arguments, such as a search text or the customer whose orders are listed, must be in `reloadKey`**, or the
records of before stay on screen.

While a page is on its way, the previous one stays, faded, and its records cannot be marked or activated. An empty list,
a failure and loading look different and are announced. An answer whose `rows` is not a list is a failure. A failure has
a button to try again. When the page on screen stops existing, the last one is shown.

A cell shows the property of the record named by the `key` of the column, always as text. Use a template for anything
else, such as money or a date.

## Choosing records

`selectable` adds a checkbox to each row and one for the page. Marks follow the property named by `rowKey`, `id` by
default, so they stay when the page, the order or the records change. A record without it, or that shares it with another,
cannot be marked. With `load`, only the records of the page on screen can be compared, so the identifier must be unique.

A mark stays when its record is filtered out or removed, and is still counted below the table. **What the application
does with the keys may then reach records the person no longer sees**, so the person can see and undo it:

- With `rows`, the count says how many marked records are not in the list, such as "3 selected, 2 not in the list".
  With `load` the table has one page only and cannot know that.
- While something is marked, a button beside the count clears every mark, those of other pages and of records that are
  gone included. It calls `onSelectionChange` with no keys. It is not shown without `selectable`.

To show another list, such as that of another customer, still give the table a new element (a `key` in React or Vue) or
clear `selected`, so that the marks of one are not carried to the other.

`onSelectionChange` receives `{ keys, rows }`: the keys of every marked record, of any page, and the records the table
has had. Give `selected`, a list of keys, to mark records from your code. It is followed when its content changes, so to
clear the marks later, keep it up to date with `onSelectionChange`.

`activatable` lets a row be activated by the pointer and the keyboard, which calls `onRowActivate` with its record. A
button, a link or a field inside a cell does its own work and does not activate the row. Neither does a click in the cell
of the checkbox, or one that ends a selection of text.

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `columns` | None | `{ key, title, align, width, sortable }`. `align` is `start`, `center` or `end`. A number in `width` is pixels |
| `rows` | None | All the records |
| `load` | None | Gives one page at a time |
| `reloadKey` | None | Asks `load` again when it changes |
| `rowKey` | `id` | Property that identifies a record |
| `pageSize` | First of `pageSizes`, or 10 | Records of a page |
| `pageSizes` | None | Sizes the person may choose |
| `page` | 1 | Page on screen |
| `sort` | None | `{ key, direction }`, with `asc` or `desc` |
| `selectable` | `false` | Records can be marked |
| `selected` | None | Keys of the marked records |
| `activatable` | `false` | Rows can be activated |
| `narrow` | `scroll` | On narrow screens, `scroll` sideways or `stack` one record below another |
| `label` | None | Title of the table, which names it |
| `locale` | Of the browser | Language of the texts, and how text is sorted |
| `texts` | Built in | Replaces the texts, in English, Portuguese and Spanish |
| `size` | `medium` | `small`, `medium` or `large` |
| `rootClass`, `rootStyle` | None | Styles of the whole component |

`page`, `pageSize`, `sort` and `selected` are followed when what you give changes, so an initial value may be left in
the markup.

The layout is narrow when the table itself has 40rem or less, wherever it is. With `stack`, each value is shown beside
the `title` of its column, and the titles that sort stay on top. Both layouts are still a table to screen readers.

## Templates

Cells, titles, the empty message and the failure can be drawn by the application, with any content.

| Framework | Cell | Title | Empty | Failure |
|-----------|------|-------|-------|---------|
| React and Web Components | `renderCell(row, { column, value })` | `renderTitle(column)` | `renderEmpty({ text })` | `renderFailure({ retry })` |
| Vue slots | `#cell="{ record, column, value }"` | `#title="{ column }"` | `#empty="{ text }"` | `#failure="{ retry }"` |
| Svelte snippets | `cell(record, { column, value })` | `title(column)` | `empty({ text })` | `failure({ retry })` |
| Angular | `<ng-template luCell let-record let-column="column" let-value="value">` | `<ng-template luTitle let-column>` | `<ng-template luEmpty let-text>` | `<ng-template luFailure let-retry="retry">` |

In React they return React content. In Web Components they return a text or an element; a text is never read as HTML.

```tsx
<DataTable
  columns={columns}
  rows={customers}
  renderCell={(customer, { column, value }) =>
    column.key === 'name' ? <a href={`/customers/${(customer as Customer).id}`}>{String(value)}</a> : String(value ?? '')
  }
/>
```

A cell template draws every column, so return the value for the ones you do not change. The failure template replaces
the message and the button: call `retry` from your own button. A title that sorts is a button, so keep links and buttons
out of it.

In Web Components a row is drawn again when its record, the columns or the locale change, also when the record is
another object with the same content. A cell that depends on something else needs one of these to change too. In React,
Vue, Svelte and Angular, the cell of a record with an identifier of its own stays when the record changes, with what it
holds, such as the focus, and receives the new record.

A template that throws is reported as an error of the page. A title, an empty message and a failure are then drawn as
without it. A cell never is, as its template may be what hides the value: it shows ⚠, which is read as "Could not be
shown". In the first column, the checkbox of the row is then named by the identifier. This covers `renderCell` as a
function that returns a text or an element. In React, Vue, Svelte and Angular the framework runs the template, so what
happens when it throws is up to the framework.

A screen reader names the checkbox of a row by what the cell of the first column shows, so what a template hides there is
hidden from it too. Without a template it is the value. When the cell shows nothing that names it, give the template text,
such as the `alt` of an image.

## Events

| Event | When |
|-------|------|
| `onSelectionChange` | The person marked, unmarked or cleared: `{ keys, rows }` |
| `onRowActivate` | A row was activated: the record |
| `onSortChange` | The person chose an order: `{ key, direction }`, or `null` |
| `onPageChange` | The page or its size changed, by the person or because the page stopped existing: `{ page, pageSize }` |
| `onError` | `load` failed |

## Keyboard

| Key | Action |
|-----|--------|
| Tab | Moves through the titles, the checkboxes, the rows, the button that clears the marks and the pages |
| Enter, Space on a title | Ascending, descending, then no order |
| Up, Down, Home, End on a row | Moves between rows |
| Enter on a row | Activates it |
| Space on a row | Marks it, when `selectable` |
| Arrows on a table wider than its place | Scrolls it |

A screen reader is told the new order when a title is used, also when the order is taken away, and that the marks were
cleared.

## Appearance

`--lu-table-accent`, `--lu-table-background`, `--lu-table-header-background`, `--lu-table-selected-background`,
`--lu-table-border-color`, `--lu-table-error-color`, `--lu-table-text-color`, `--lu-table-font`, `--lu-table-padding` and
`--lu-table-radius`. Each falls back to the theme. The parts have classes that start with `lu-data-table__`.

## Not included

Editing cells, a filter, grouping, rows in a tree, exporting, moving or resizing columns and thousands of rows on screen
at once. Filter the records yourself and give the result to the table.

## Not checked yet

- Use on a real phone and with a screen reader.
