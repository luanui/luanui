// What opens from the input: in the `select` mode a panel with its own search field, in the `lookup`
// mode a list under the input, and on phones the whole screen.
import { accessors, fold, searchList, type LookupRecord, type Search } from '../core/lookup';
import { createQuery, type QueryState } from '../core/query';
import { button, element, hearOutside } from '../pickers/dom';
import { createList } from './list';
import { lookupTexts } from './texts';
import type { ChooserConfig } from './types';

const PHONE = '(pointer: coarse) and (max-width: 599px)';

export interface PopupHost {
  container: HTMLElement;
  field: HTMLInputElement;
  /** Whether several records are chosen, one after the other. */
  multiple: boolean;
  config(): ChooserConfig;
  selected(record: LookupRecord): boolean;
  choose(record: LookupRecord): void;
  /** Whether the option to add the searched text is offered. */
  creates(text: string): boolean;
  create(text: string): void;
  /** Enter with no option active. Says whether it did something. */
  enter(text: string): boolean;
  /** Buttons shown at the end of the list. */
  footer(): HTMLElement[];
  /** Text typed in the search of the panel. Says whether it was taken, so it is not searched. */
  typed?(data: string, text: string): boolean;
  /** Records that arrived, which may carry new names. */
  arrived(records: LookupRecord[]): void;
}

export const accessOf = (config: ChooserConfig) => accessors(config.fields);

/** The search of the application, or one in the list it gave. */
export function searchOf(config: ChooserConfig): Search {
  if (config.search) return config.search;
  const access = accessOf(config);
  const matches =
    config.match ||
    ((record: LookupRecord, text: string) =>
      fold(`${access.label(record)} ${access.details(record)}`).includes(fold(text)));
  return (query) => searchList(config.options || [], matches, query);
}

/** Whether two lists have other records. */
export const differs = (one: LookupRecord[], other: LookupRecord[]) =>
  one.length !== other.length || one.some((it, at) => it !== other[at]);

export function createPopup(host: PopupHost) {
  const { container, field } = host;
  const panel = element('dialog', { class: 'lu-lookup__panel' });
  const search = element('input', {
    class: 'lu-lookup__search',
    type: 'text',
    role: 'combobox',
    autocomplete: 'off',
    'aria-expanded': 'true',
    'aria-autocomplete': 'list',
  });
  const cancel = button('lu-lookup__cancel', '');
  const header = element('div', { class: 'lu-lookup__header' }, search, cancel);
  const box = element('div', { class: 'lu-lookup__list' });
  const status = element('div', { class: 'lu-lookup__status', role: 'status' });
  const retry = button('lu-lookup__retry', '');
  const footer = element('div', { class: 'lu-lookup__footer' });
  panel.id = `lu-panel-${Math.random().toString(36).slice(2, 8)}`;
  panel.append(header, box, status, retry, footer);
  container.append(panel);
  if (host.multiple) box.setAttribute('aria-multiselectable', 'true');

  let shown = false;
  let inline = false;
  let composing = false;
  let deaf: () => void;
  // Set until the first results after opening.
  let starting = false;
  // The list of the application that was searched.
  let searched: LookupRecord[] = [];

  const input = () => (inline ? field : search);
  const list = createList(box, input, {
    choose: (record) => host.choose(record),
    create: () => host.create(query.state.text),
    end: () => query.more(),
  });
  search.setAttribute('aria-controls', list.id);

  const query = createQuery(
    (text, page, signal) => {
      const config = host.config();
      if (!page) config.onSearch?.(text);
      return searchOf(config)({
        text,
        page,
        size: Number(config.pageSize) || 20,
        signal,
        filters: {},
        steps: {},
      });
    },
    (state) => {
      if (state.status === 'ready' || state.status === 'empty') {
        host.arrived(state.records);
        host.config().onResults?.({
          records: state.records,
          text: state.text,
          more: state.more,
          status: state.status,
        });
      }
      draw(state);
    },
    (error) => host.config().onError?.(error),
  );

  function rules() {
    const config = host.config();
    const remote = !!config.search;
    // A select lists something when it opens, as the native one does.
    const listed = !remote || config.mode === 'select';
    const number = (value: unknown, otherwise: number) =>
      value === undefined || value === '' ? otherwise : Number(value);
    return {
      min: number(config.minChars, remote ? 2 : 1),
      delay: number(config.delay, remote ? 250 : 0),
      initial: config.showInitial === undefined ? listed : String(config.showInitial) !== 'false',
    };
  }

  function draw(state: QueryState): void {
    if (!shown) return;
    const config = host.config();
    const texts = lookupTexts(config.locale, config.texts);
    const { status: now, text, records, more } = state;
    const access = accessOf(config);
    const exists = records.some((record) => fold(access.label(record)) === fold(text));
    const offers = (now === 'ready' || now === 'empty') && !exists && host.creates(text);
    list.draw({
      records,
      text,
      more,
      status: now,
      access,
      selected: host.selected,
      renderOption: config.renderOption,
      renderList: config.renderList,
      renderGroup: config.renderGroup,
      create: offers ? texts.create(text) : '',
    });
    const messages = {
      idle: '',
      ready: '',
      short: texts.short(rules().min),
      loading: texts.loading,
      empty: texts.empty(text),
      failed: texts.failed,
    };
    if (now === 'empty' && config.renderEmpty) status.replaceChildren(config.renderEmpty({ text }));
    else status.textContent = messages[now];
    retry.textContent = texts.retry;
    retry.hidden = now !== 'failed';
    place();
    // The chosen record becomes active, also when a server takes a while.
    if (starting && now === 'ready') {
      starting = false;
      list.start();
    }
    // A part too small to scroll has no end to reach.
    const scrolls = /auto|scroll/.test(getComputedStyle(box).overflowY);
    if (more && scrolls && box.clientHeight && box.scrollHeight <= box.clientHeight) query.more();
  }

  function place(): void {
    if (!shown || panel.classList.contains('lu-lookup__panel--full')) return;
    const at = container.getBoundingClientRect();
    panel.style.setProperty('--lu-lookup-width', `${at.width}px`);
    // Decided by the room there is, not by what has arrived, so the list does not jump.
    const below = innerHeight - at.bottom - 8;
    const above = at.top - 8;
    const up = below < 260 && above > below;
    const width = panel.offsetWidth;
    // From right to left, the right sides line up.
    const start = getComputedStyle(container).direction === 'rtl' ? at.right - width : at.left;
    const left = Math.max(4, Math.min(start, innerWidth - width - 4));
    panel.style.setProperty('--lu-lookup-top', up ? 'auto' : `${at.bottom + 4}px`);
    panel.style.setProperty('--lu-lookup-bottom', up ? `${innerHeight - at.top + 4}px` : 'auto');
    panel.style.setProperty('--lu-lookup-room', `${up ? above : below}px`);
    panel.style.setProperty('--lu-lookup-left', `${left}px`);
  }

  function ask(text: string, loaded?: number): void {
    searched = [...(host.config().options || [])];
    query.search(text.trim(), rules(), loaded);
  }

  /** Whether the list of the application has other records now. */
  function replaced(): boolean {
    const { search: remote, options = [] } = host.config();
    return !remote && differs(options, searched);
  }

  function open(text = ''): void {
    const config = host.config();
    if (config.disabled || config.readOnly) return;
    if (shown) return ask(text);
    const texts = lookupTexts(config.locale, config.texts);
    const full = String(config.fullScreen) !== 'false' && matchMedia(PHONE).matches;
    inline = config.mode === 'lookup' && !full;
    shown = true;
    header.hidden = inline;
    panel.classList.toggle('lu-lookup__panel--full', full);
    panel.setAttribute('aria-label', texts.results);
    box.setAttribute('aria-label', texts.results);
    search.setAttribute('aria-label', texts.search);
    search.placeholder = texts.search;
    cancel.textContent = host.multiple ? texts.done : texts.cancel;
    footer.replaceChildren(...host.footer());
    footer.hidden = !footer.childElementCount;
    // The focus comes back here when the panel closes.
    field.focus({ preventScroll: true });
    field.setAttribute('aria-controls', inline ? list.id : panel.id);
    if (inline) {
      panel.setAttribute('popover', 'manual');
      panel.showPopover();
      // A dialog takes the focus when it is shown, and the person is typing in the field.
      field.focus({ preventScroll: true });
    } else {
      panel.removeAttribute('popover');
      search.value = text;
      panel.showModal();
      search.focus();
    }
    field.setAttribute('aria-expanded', 'true');
    starting = true;
    ask(text);
    addEventListener('scroll', place, true);
    addEventListener('resize', place);
    deaf = hearOutside(container, close);
    config.onOpen?.();
  }

  function close(): void {
    if (!shown) return;
    shown = false;
    query.cancel();
    if (inline) panel.hidePopover();
    else {
      panel.close();
      field.focus();
    }
    list.clear();
    field.setAttribute('aria-expanded', 'false');
    removeEventListener('scroll', place, true);
    removeEventListener('resize', place);
    deaf();
    host.config().onClose?.();
  }

  /** Keys of the field that has the text being searched. */
  function key(event: KeyboardEvent): boolean {
    // Some browsers send the Enter that ends a composition after it, with this code.
    if (!shown || event.isComposing || event.keyCode === 229) return false;
    const { key: name } = event;
    if (name === 'Tab') {
      // The list stays open to let its buttons be reached.
      const first =
        !event.shiftKey &&
        panel.querySelector<HTMLElement>(
          '.lu-lookup__retry:not([hidden]), .lu-lookup__footer button:enabled',
        );
      if (!first) {
        close();
        return false;
      }
      first.focus();
    } else if (name === 'Escape') close();
    else if (name === 'Enter') {
      if (!list.chooseActive() && !host.enter(input().value) && inline) return false;
    } else if (!list.move(name)) return false;
    event.preventDefault();
    return true;
  }

  search.addEventListener('keydown', key);
  search.addEventListener('compositionstart', () => (composing = true));
  search.addEventListener('compositionend', ({ data }) => {
    composing = false;
    if (!host.typed?.(data, search.value)) ask(search.value);
  });
  // The events of this field are not the ones of the input.
  search.addEventListener('input', (event) => {
    event.stopPropagation();
    const data = (event as InputEvent).data || '';
    if (!composing && !host.typed?.(data, search.value)) ask(search.value);
  });
  search.addEventListener('change', (event) => event.stopPropagation());
  cancel.addEventListener('click', close);
  retry.addEventListener('click', () => {
    // First, as the button is hidden while it searches.
    input().focus();
    query.retry();
  });
  // The focus stays in the input while the list under it is pressed or scrolled.
  panel.addEventListener('mousedown', (event) => {
    if (inline) event.preventDefault();
  });
  panel.addEventListener('click', (event) => {
    // A click on the dialog itself is a click outside its content.
    if (event.target === panel) close();
  });
  // Keys of the buttons of the list, which the field does not receive.
  panel.addEventListener('keydown', (event) => {
    if (!inline || event.key !== 'Escape') return;
    event.preventDefault();
    field.focus();
    close();
  });
  panel.addEventListener('focusout', (event) => {
    const next = event.relatedTarget as Node | null;
    if (inline && next !== field && !panel.contains(next)) close();
  });
  panel.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  // The browser may close a dialog without asking.
  panel.addEventListener('close', () => {
    if (shown && !inline && !panel.open) close();
  });

  // Moved in the page, a list is no longer shown.
  field.addEventListener('lu-moved', close);

  return {
    open,
    close,
    key,
    ask,
    list,
    isOpen: () => shown,
    isInline: () => inline,
    text: () => (shown ? query.state.text : ''),
    /** The records listed now. */
    found: (): LookupRecord[] => (shown ? query.state.records : []),
    /** Forgets the searched text, ready for the next one, or leaves another. */
    empty(text = ''): void {
      input().value = text;
      ask(text);
    },
    /** Shows again what changed, such as which records are chosen. */
    redraw(): void {
      // The parts already loaded are loaded again.
      if (shown && replaced()) ask(query.state.text, query.state.records.length);
      else draw(query.state);
    },
    destroy(): void {
      close();
      field.removeEventListener('lu-moved', close);
      panel.remove();
    },
  };
}
