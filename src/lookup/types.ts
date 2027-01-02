import type { LookupFields, LookupRecord, Search, SearchQuery, SearchResult } from '../core/lookup';
import type { QueryStatus } from '../core/query';
import type { Addon } from '../core/picker';
import type { Style } from '../core/style';
import type { LookupTexts } from './texts';

export type {
  LookupFields,
  LookupRecord,
  LookupTexts,
  QueryStatus,
  Search,
  SearchQuery,
  SearchResult,
};

export type LookupReason = 'unchosen' | 'unavailable' | 'failed';

export interface LookupChange {
  /** The identifier, or the record with `deliver="record"`. `null` when nothing is chosen. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value: any;
  record: LookupRecord | null;
  reason: LookupReason | null;
  /** What the field shows. */
  text: string;
}

/** What an action of the application receives. */
export interface ActionContext {
  text: string;
  record: LookupRecord | null;
  /** Opens the list and searches. */
  search(text?: string): void;
  choose(record: LookupRecord): void;
  close(): void;
}

/** A button of the application, such as "New customer". */
export interface LookupAction {
  label: string;
  run(context: ActionContext): void;
  disabled?(record: LookupRecord | null): boolean;
  hidden?(record: LookupRecord | null): boolean;
  /** Beside the input by default. */
  places?: ('field' | 'list' | 'search')[];
}

/** What a sub-search knows about its input. */
export interface SearchHost {
  container: HTMLElement;
  field: HTMLInputElement;
  multiple: boolean;
  config(): ChooserConfig;
  search: Search;
  /** The text of the field. With `typed`, not the name of the chosen record. */
  text(typed?: boolean): string;
  choose(records: LookupRecord[]): void;
  /** The buttons of the application for the sub-search, with what they act on. */
  actions(own: () => Pick<ActionContext, 'text' | 'search' | 'close'>): HTMLElement[];
  opening(): void;
}

export interface SubSearchHandle {
  /** Whether the list offers to open it. */
  offered: boolean;
  open(text?: string): void;
  close(): void;
  update(): void;
  destroy(): void;
}

/** Made by `subSearch()`, one for each input. */
export interface SubSearch {
  open(text?: string): void;
  close(): void;
  attach(host: SearchHost): SubSearchHandle;
}

export interface ListView {
  records: LookupRecord[];
  text: string;
  more: boolean;
  status: QueryStatus;
}

/** Options that Lookup and Tag Input have. */
export interface ChooserProps {
  /** A list the application already has. */
  options?: LookupRecord[];
  /** Searches in the server of the application. */
  search?: Search;
  /** Gives the records of identifiers, for values saved before. */
  find?: (
    ids: (string | number)[],
    signal: AbortSignal,
  ) => LookupRecord[] | Promise<LookupRecord[]>;
  fields?: LookupFields;
  /** Receive the identifier (default) or the whole record. */
  deliver?: 'id' | 'record';
  /** `select` opens a panel with a search field. `lookup` searches as the person types in the input. */
  mode?: 'select' | 'lookup';
  /** Replaces the rule that searches `options`. */
  match?: (record: LookupRecord, text: string) => boolean;
  /** Characters needed to search: 1 for `options`, 2 for `search`. */
  minChars?: number;
  /** Milliseconds of pause before searching: 0 for `options`, 250 for `search`. */
  delay?: number;
  /** Records of each part. 20 by default. */
  pageSize?: number;
  /** Whether opening shows records before typing. On for `options` and in the `select` mode. */
  showInitial?: boolean;
  /** When it changes, the chosen records are checked again. */
  dependsOn?: unknown;
  /** The search takes the whole screen of a phone. On by default. */
  fullScreen?: boolean;
  renderOption?: (record: LookupRecord, state: { text: string }) => Node | string;
  /** Content of the title of a group. */
  renderGroup?: (name: string) => Node | string;
  /** Content of the message of nothing found. */
  renderEmpty?: (state: { text: string }) => Node | string;
  /** Replaces the whole list. Elements with `data-index` are the options. */
  renderList?: (view: ListView) => Node;
  subSearch?: SubSearch;
  /** The magnifying glass of the sub-search. Shown by default. */
  searchButton?: boolean;
  actions?: LookupAction[];
  texts?: Partial<LookupTexts>;
  locale?: string;
  placeholder?: string;
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  invalid?: boolean;
  name?: string;
  inputId?: string;
  describedBy?: string;
  rootClass?: string;
  rootStyle?: Style;
  fieldClass?: string;
  fieldStyle?: Style;
  /** Extras such as `partStyles()`. */
  addons?: Addon[];
  autoFocus?: boolean;
  /** Receives the field, to focus it from the application, and `null` when it is removed. */
  fieldRef?: (field: HTMLInputElement | null) => void;
  /** A search started. */
  onSearch?: (text: string) => void;
  /** A part of the results arrived. */
  onResults?: (view: ListView) => void;
  onOpen?: () => void;
  onClose?: () => void;
  /** The sub-search is about to open. `preventDefault()` stops it. */
  onSearchOpen?: (event: Event) => void;
  onSearchClose?: (event: Event) => void;
  onFilterChange?: (filters: Record<string, unknown>) => void;
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
  onError?: (error: unknown) => void;
}

export interface LookupProps extends ChooserProps {
  /** The identifier or the record. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value?: any;
  /** Keeps the details of the chosen record under the field. */
  keepDetails?: boolean;
  /** Content shown over the field for the chosen record. The value of the field stays its name. */
  renderSelected?: (record: LookupRecord) => Node | string;
  /** Offers to add what was not found. */
  allowCreate?: boolean;
  onValueChange?: (change: LookupChange) => void;
  onChange?: (change: LookupChange) => void;
  /** The person asked to add what was typed. Give the new record to `choose`. */
  onCreate?: (request: { text: string; choose(record: LookupRecord): void }) => void;
}

/** The options as the controllers receive them, with the events as plain functions. */
export interface ChooserConfig extends ChooserProps {
  /** Tells the component why the value is refused. */
  report?: (reason: string) => void;
}
