// A larger search opened from the input, with filters and steps. It is a separate module, so only
// the applications that import it receive its code.
import { keyOf, type LookupRecord, type Search } from '../core/lookup';
import { createQuery, type QueryState, type QueryStatus } from '../core/query';
import { button, element } from '../pickers/dom';
import { createList } from './list';
import { accessOf, differs } from './popup';
import { lookupTexts } from './texts';
import type { SearchHost, SubSearch, SubSearchHandle } from './types';

const PHONE = '(pointer: coarse) and (max-width: 599px)';

export type SearchPlace = 'list' | 'side' | 'modal' | 'full';

export interface SearchFilter {
  name: string;
  label: string;
  /**
   * Any input. A native one is read by itself, and another calls `set`. A text field without one.
   */
  input?: (set: (value: unknown) => void, value: unknown) => HTMLElement;
  /** How the active filter is written. */
  describe?: (value: unknown) => string;
}

/** One choice of a sequence, which limits the next one through `query.steps`. */
export interface SearchStep {
  name: string;
  label: string;
  search: Search;
}

export interface SubSearchState {
  text: string;
  filters: Record<string, unknown>;
  records: LookupRecord[];
  more: boolean;
  status: QueryStatus;
  /** Marked and waiting for confirmation. */
  marked: LookupRecord[];
  /** The record under the cursor. */
  active: LookupRecord | null;
  /** Name of the current step, or an empty text. */
  step: string;
  path: { name: string; label: string; record: LookupRecord }[];
}

export interface SubSearchApi {
  state(): SubSearchState;
  search(text: string): void;
  setFilter(name: string, value: unknown): void;
  loadMore(): void;
  /** Takes a record, marks it, or goes to the next step. */
  choose(record: LookupRecord): void;
  confirm(): void;
  back(): void;
  close(): void;
  /** Called after each change. */
  subscribe(listener: (state: SubSearchState) => void): void;
}

type Area = 'header' | 'filters' | 'results' | 'details' | 'footer';

export interface SubSearchOptions {
  /** Where it opens. `modal` by default. */
  place?: SearchPlace;
  /** Where it opens on phones. `full` by default. */
  phonePlace?: SearchPlace;
  title?: string;
  /** Another search function, only for the sub-search. */
  search?: Search;
  filters?: SearchFilter[];
  steps?: SearchStep[];
  /** How the person opens it. All by default. */
  triggers?: ('button' | 'option' | 'key')[];
  /** The key that opens it. `F4` by default. */
  shortcut?: string;
  /** Keeps the text and the filters while the input is on the screen. */
  remember?: boolean;
  /** Opens it already filled in. */
  initial?: { text?: string; filters?: Record<string, unknown> };
  /** Replaces one area. */
  areas?: Partial<Record<Area, (api: SubSearchApi) => Node>>;
  /** Replaces everything inside the window. */
  content?: (api: SubSearchApi) => Node;
}

const empty = (value: unknown) => value === undefined || value === '' || value === false;

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const isField = (node: unknown): node is Field =>
  node instanceof HTMLInputElement ||
  node instanceof HTMLSelectElement ||
  node instanceof HTMLTextAreaElement;

function attach(options: SubSearchOptions, host: SearchHost): SubSearchHandle {
  const { container, field } = host;
  const triggers = options.triggers || ['button', 'option', 'key'];
  const steps = options.steps || [];
  const areas = options.areas || {};
  const box = element('dialog', { class: 'lu-sub' });
  const opener = button(
    'lu-lookup__open-search',
    '',
    element('span', { 'aria-hidden': 'true', class: 'lu-lookup__magnifier' }),
  );
  if (triggers.includes('button')) field.after(opener);
  container.append(box);

  let filters: Record<string, unknown> = {};
  let marked = new Map<string, LookupRecord>();
  let path: SubSearchState['path'] = [];
  let memory: { text: string; filters: Record<string, unknown> } | undefined;
  let listeners: ((state: SubSearchState) => void)[] = [];
  // Set when it opens. Draws again after each change.
  let paint!: () => void;
  let ask!: (text: string, loaded?: number) => void;
  let typed = '';
  // What was typed in the input when it was last opened.
  let seen = '';
  // The list of the application that was searched.
  let searched: LookupRecord[] = [];

  const texts = () => lookupTexts(host.config().locale, host.config().texts);
  const idOf = (record: LookupRecord) => keyOf(accessOf(host.config()).id(record));
  const confirms = () => host.multiple || !!areas.details;

  const searchNow = () => steps[path.length]?.search || options.search || host.search;
  const remote = () => !!(host.config().search || options.search || steps.length);
  const query = createQuery(
    (text, page, signal) =>
      searchNow()({
        text,
        page,
        size: Number(host.config().pageSize) || 20,
        signal,
        filters: { ...filters },
        steps: Object.fromEntries(path.map((step) => [step.name, step.record])),
      }),
    () => paint(),
    (error) => host.config().onError?.(error),
  );

  function close(notify = true): void {
    if (!box.open) return;
    if (notify) {
      const event = new Event('close', { cancelable: true });
      host.config().onSearchClose?.(event);
      if (event.defaultPrevented) return;
    }
    query.cancel();
    memory = options.remember ? { text: typed, filters } : undefined;
    listeners = [];
    box.close();
    // Nothing of it stays in the form of the application.
    box.replaceChildren();
    if (notify) field.focus();
  }

  function deliver(records: LookupRecord[]): void {
    // Closed first, so the application can move the focus when it is told.
    close();
    host.choose(records);
  }

  function open(text?: string): void {
    const config = host.config();
    // Not once the input it belongs to is gone.
    // A disabled `fieldset` disables the field too.
    if (!box.isConnected || box.open || field.matches(':disabled') || config.readOnly) return;
    const event = new Event('open', { cancelable: true });
    config.onSearchOpen?.(event);
    if (event.defaultPrevented) return;
    const words = texts();
    const before = memory || options.initial;
    const now = host.text(true);
    // What was typed since the last time wins over what was kept or given.
    const start = text || (memory && now === seen ? '' : now) || before?.text || host.text();
    seen = now;
    filters = { ...before?.filters };
    marked = new Map();
    path = [];
    host.opening();
    // The focus comes back here when the window closes.
    field.focus({ preventScroll: true });

    const phone = matchMedia(PHONE).matches;
    const place = phone ? options.phonePlace || 'full' : options.place || 'modal';
    box.className = `lu-sub lu-sub--${place}`;
    const title = options.title || words.advanced;
    box.setAttribute('aria-label', title);
    const content = element('div', { class: 'lu-sub__content' });
    box.replaceChildren(content);

    const api: SubSearchApi = {
      state,
      search(next) {
        if (input) input.value = next;
        ask(next);
      },
      setFilter(name, value) {
        if (empty(value)) delete filters[name];
        else filters[name] = value;
        host.config().onFilterChange?.({ ...filters });
        chips();
        ask(typed);
      },
      loadMore: () => query.more(),
      choose,
      confirm() {
        if (marked.size) deliver(Array.from(marked.values()));
      },
      back() {
        if (!path.pop()) return;
        marked.clear();
        api.search('');
      },
      close: () => close(),
      subscribe: (listener) => void listeners.push(listener),
    };

    let input: HTMLInputElement | undefined;
    let chips = () => {};
    ask = (next, loaded) => {
      typed = next;
      const current = host.config();
      searched = [...(current.options || [])];
      query.search(
        next.trim(),
        {
          // A filter is enough to search by.
          min: Object.keys(filters).length ? 0 : Number(current.minChars ?? (remote() ? 2 : 1)),
          delay: Number(current.delay ?? (remote() ? 250 : 0)),
          initial: true,
        },
        loaded,
      );
    };

    function activeRecord(): LookupRecord | null {
      const node = box.querySelector<HTMLElement>('[data-index][data-active]');
      return node ? query.state.records[Number(node.dataset.index)] : null;
    }

    function state(): SubSearchState {
      const { records, more, status } = query.state;
      return {
        text: typed,
        filters: { ...filters },
        records,
        more,
        status,
        marked: Array.from(marked.values()),
        active: activeRecord(),
        step: steps[path.length]?.name || '',
        path: [...path],
      };
    }

    function choose(record: LookupRecord): void {
      const step = steps[path.length];
      if (step && path.length < steps.length - 1) {
        path.push({ name: step.name, label: step.label, record });
        api.search('');
      } else if (!confirms()) deliver([record]);
      else {
        const id = idOf(record);
        const chosen = marked.has(id);
        if (!host.multiple) marked.clear();
        if (chosen && host.multiple) marked.delete(id);
        else marked.set(id, record);
        paint();
      }
    }

    if (options.content) {
      content.append(options.content(api));
      paint = () => listeners.forEach((listener) => listener(state()));
    } else {
      const header = element('div', { class: 'lu-sub__header' });
      if (areas.header) header.append(areas.header(api));
      else {
        const heading = element('h2', { class: 'lu-sub__title' }, title);
        const cross = button(
          'lu-sub__close',
          words.cancel,
          element('span', { 'aria-hidden': 'true' }, '×'),
        );
        cross.addEventListener('click', () => close());
        header.append(heading, cross);
      }

      const trail = element('div', { class: 'lu-sub__path' });
      const search = (input = element('input', {
        class: 'lu-lookup__search',
        type: 'text',
        role: 'combobox',
        autocomplete: 'off',
        'aria-expanded': 'true',
        'aria-autocomplete': 'list',
        'aria-label': words.search,
        placeholder: words.search,
      }));
      search.value = start;

      const panel = element('div', { class: 'lu-sub__filters' });
      const active = element('div', { class: 'lu-sub__chips' });
      const holder = element('div', { class: 'lu-lookup__list', 'aria-label': words.results });
      const status = element('div', { class: 'lu-lookup__status', role: 'status' });
      const retry = button('lu-lookup__retry', words.retry, words.retry);
      const details = element('div', { class: 'lu-sub__details' });
      details.hidden = true;
      const footer = element('div', { class: 'lu-sub__footer' });
      content.append(header, trail, search, panel, active, holder, status, retry, details, footer);

      const list = createList(holder, () => search, {
        choose,
        end: () => query.more(),
      });
      search.setAttribute('aria-controls', list.id);

      const filterNode = (filter: SearchFilter) => {
        const set = (value: unknown) => api.setFilter(filter.name, value);
        const value = filters[filter.name];
        const control = filter.input?.(set, value) || element('input', { type: 'text' });
        if (isField(control)) {
          if (value !== undefined) {
            if (control instanceof HTMLInputElement && control.type === 'checkbox') {
              control.checked = !!value;
            } else control.value = String(value);
          }
          const read = () =>
            set(
              control instanceof HTMLInputElement && control.type === 'checkbox'
                ? control.checked
                : control.value,
            );
          // Typed text is read at once, and a choice when it is made.
          control.addEventListener(control instanceof HTMLSelectElement ? 'change' : 'input', read);
        }
        const label = element('span', {}, filter.label);
        return element(
          'label',
          { class: 'lu-sub__filter', 'data-name': filter.name },
          label,
          control,
        );
      };

      if (areas.filters) panel.append(areas.filters(api));
      else panel.append(...(options.filters || []).map(filterNode));

      chips = () => {
        active.replaceChildren(
          ...(options.filters || [])
            .filter((filter) => filter.name in filters)
            .map((filter) => {
              const value = filters[filter.name];
              const text = `${filter.label}: ${filter.describe?.(value) ?? String(value)}`;
              const chip = button(
                'lu-sub__chip',
                words.remove(text),
                text,
                element('span', { 'aria-hidden': 'true' }, '×'),
              );
              chip.addEventListener('click', () => {
                // Made again, so it forgets the value it had.
                delete filters[filter.name];
                panel
                  .querySelector(`[data-name="${filter.name}"]`)
                  ?.replaceWith(filterNode(filter));
                api.setFilter(filter.name, undefined);
                search.focus();
              });
              return chip;
            }),
        );
      };

      function showDetails(): void {
        if (!areas.details) return;
        const record = activeRecord();
        details.replaceChildren(areas.details(api));
        details.hidden = !record && !marked.size;
      }

      paint = () => {
        const { records, text, more, status: now }: QueryState = query.state;
        const access = accessOf(host.config());
        list.draw({
          records,
          text,
          more,
          status: now,
          access,
          selected: (record) => marked.has(idOf(record)),
          renderOption: host.config().renderOption,
          renderGroup: host.config().renderGroup,
          renderList: areas.results && (() => areas.results!(api)),
          create: '',
        });
        const messages = {
          idle: '',
          ready: '',
          short: words.short(Number(host.config().minChars ?? 2)),
          loading: words.loading,
          empty: words.empty(text),
          failed: words.failed,
        };
        const { renderEmpty } = host.config();
        if (now === 'empty' && renderEmpty) status.replaceChildren(renderEmpty({ text }));
        else status.textContent = messages[now];
        retry.hidden = now !== 'failed';
        const step = steps[path.length];
        trail.hidden = !steps.length;
        if (step) {
          const back = button('lu-sub__back', words.back, words.back);
          back.hidden = !path.length;
          back.addEventListener('click', () => {
            api.back();
            search.focus();
          });
          const names = path.map((done) => `${done.label}: ${access.label(done.record)}`);
          trail.replaceChildren(back, element('span', {}, [...names, step.label].join(' › ')));
        }
        showDetails();
        if (areas.footer) footer.replaceChildren(areas.footer(api));
        else {
          const cancel = button('lu-sub__cancel', words.cancel, words.cancel);
          cancel.addEventListener('click', () => close());
          const nodes: HTMLElement[] = [
            ...host.actions(() => ({ text: typed, search: api.search, close: () => close() })),
            cancel,
          ];
          if (confirms()) {
            const confirm = button('lu-sub__confirm', words.confirm, words.confirm);
            confirm.disabled = !marked.size;
            confirm.addEventListener('click', api.confirm);
            nodes.push(confirm);
          }
          footer.replaceChildren(...nodes);
        }
        listeners.forEach((listener) => listener(state()));
      };

      search.addEventListener('keydown', (keyed) => {
        if (keyed.isComposing) return;
        if (keyed.key === 'Enter') list.chooseActive();
        else if (list.move(keyed.key)) showDetails();
        else return;
        keyed.preventDefault();
      });
      search.addEventListener('input', () => ask(search.value));
      retry.addEventListener('click', () => query.retry());
      chips();
    }

    box.showModal();
    input?.focus();
    ask(start);
  }

  opener.addEventListener('mousedown', (event) => event.preventDefault());
  opener.addEventListener('click', () => open());
  const onKey = (event: KeyboardEvent) => {
    if (!triggers.includes('key') || event.key !== (options.shortcut || 'F4') || box.open) return;
    event.preventDefault();
    open();
  };
  container.addEventListener('keydown', onKey);
  box.addEventListener('keydown', (event) => {
    // The window may be inside a form, which Enter in a filter must not submit.
    if (event.key === 'Enter' && isField(event.target)) event.preventDefault();
  });
  // What is typed and chosen here is not a change of the form of the application.
  for (const type of ['input', 'change']) {
    box.addEventListener(type, (event) => event.stopPropagation());
  }
  // Escape closes only this window, not one of the application around it.
  box.addEventListener('cancel', (event) => {
    event.preventDefault();
    event.stopPropagation();
    close();
  });
  box.addEventListener('close', () => {
    // Closed by the browser without asking.
    if (!box.open && box.childElementCount) {
      box.showModal();
      close();
    }
  });
  box.addEventListener('click', (event) => {
    if (event.target === box) close();
  });

  return {
    offered: triggers.includes('option'),
    open,
    close: () => close(),
    update() {
      const config = host.config();
      opener.setAttribute('aria-label', texts().advanced);
      opener.disabled = !!config.disabled || !!config.readOnly;
      // An attribute of a Web Component is a text.
      opener.hidden = String(config.searchButton) === 'false';
      if (box.open && !remote() && differs(config.options || [], searched)) {
        ask(typed, query.state.records.length);
      }
    },
    destroy() {
      close(false);
      container.removeEventListener('keydown', onKey);
      opener.remove();
      box.remove();
    },
  };
}

/** Adds a sub-search to one input: `subSearch={subSearch({ filters })}`. */
export function subSearch(options: SubSearchOptions = {}): SubSearch {
  let live: SubSearchHandle | undefined;
  return {
    open: (text) => live?.open(text),
    close: () => live?.close(),
    attach(host) {
      const handle = attach(options, host);
      live = handle;
      return handle;
    },
  };
}
