import type { Style } from '../core/style';
import type { TableTexts } from './texts';

export type { Style, TableTexts };

/** A record of the application. The table only reads it. */
export type TableRow = object;

/** What identifies a record. */
export type RowKey = string | number;

export interface TableColumn {
  /** Name of the property of the record. Also what a sort refers to. */
  key: string;
  title: string;
  align?: 'start' | 'center' | 'end';
  /** A CSS length, or a number of pixels. */
  width?: string | number;
  sortable?: boolean;
}

export interface TableSort {
  /** The `key` of the column. */
  key: string;
  direction: 'asc' | 'desc';
}

export interface TablePage {
  /** Starts at 1. */
  page: number;
  pageSize: number;
}

/** What `load` is asked for. */
export interface TableQuery extends TablePage {
  sort: TableSort | null;
}

export interface TableResult {
  /** The records of the page only. */
  rows: TableRow[];
  /** How many records there are in all the pages. */
  total: number;
}

/** What a cell shows of its record. */
export interface TableCell {
  column: TableColumn;
  value: unknown;
}

export interface TableSelection {
  /** The keys of every marked record, of any page. */
  keys: RowKey[];
  /** The marked records the table has had. A key marked by the application may have none yet. */
  rows: TableRow[];
}

export interface DataTableProps {
  columns?: TableColumn[];
  /** All the records. The table sorts and pages them. */
  rows?: TableRow[];
  /** Gives one page at a time, instead of `rows`. */
  load?(query: TableQuery, control: { signal: AbortSignal }): TableResult | Promise<TableResult>;
  /** Asks `load` again for the page on screen when it changes, such as after a filter or a save. */
  reloadKey?: string | number;
  /** Property that identifies a record. `id` by default. */
  rowKey?: string;
  /** Records of a page. By default the first of `pageSizes`, or 10. */
  pageSize?: number;
  /** Sizes the person may choose. */
  pageSizes?: number[];
  /** The page on screen, from 1. */
  page?: number;
  sort?: TableSort | null;
  /** Records can be marked. */
  selectable?: boolean;
  /** The keys of the marked records. */
  selected?: RowKey[] | null;
  /** A row can be activated, with the pointer or the keyboard. */
  activatable?: boolean;
  /** On a narrow screen, columns side by side with scrolling, or one record below another. */
  narrow?: 'scroll' | 'stack';
  /** Title of the table, which also names it. */
  label?: string;
  locale?: string;
  /** Replaces the built-in texts. */
  texts?: Partial<TableTexts>;
  /** Content of a cell. */
  renderCell?(row: TableRow, cell: TableCell): Node | string;
  /** Content of the title of a column. */
  renderTitle?(column: TableColumn): Node | string;
  /** Replaces the message of an empty list. */
  renderEmpty?(state: { text: string }): Node | string;
  /** Replaces the message of a failure and its button. */
  renderFailure?(state: { retry(): void }): Node | string;
  onSelectionChange?(selection: TableSelection): void;
  onRowActivate?(row: TableRow): void;
  onSortChange?(sort: TableSort | null): void;
  onPageChange?(page: TablePage): void;
  /** `load` failed. */
  onError?(error: unknown): void;
  size?: 'small' | 'medium' | 'large';
  rootClass?: string;
  rootStyle?: Style;
}
