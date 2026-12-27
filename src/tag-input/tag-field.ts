// The value of the Tag Input: several records or words, each shown as a tag that can be removed.
import { fold, keyOf, splitList, type LookupRecord } from '../core/lookup';
import { createChooser, normalize } from '../lookup/common';
import { CONTROLS } from '../lookup/list';
import type { ChooserConfig } from '../lookup/types';
import { button, element } from '../pickers/dom';
import type { Tag, TagChange, TagInputProps, TagReason, TagRefusal } from './types';

export type TagConfig = TagInputProps & ChooserConfig;

/** Kept by the component, to reach the controller. */
export interface TagLink {
  controller?: ReturnType<typeof createTagInput>;
}

interface Item extends Tag {
  key: string;
  id: unknown;
}

/** A word given as `{ new: text }`. */
const isWord = (value: unknown): value is { new: string } =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { new?: unknown }).new === 'string';

export function createTagInput(container: HTMLElement, field: HTMLInputElement) {
  let config: TagConfig = {};
  let items: Item[] = [];
  let received: string | undefined;
  let initial: unknown[] | undefined;
  let started = false;
  let depends: string | undefined;
  let finding: AbortController | undefined;
  // What was already asked of the application, so it is not asked again on each update.
  const asked = new Set<string>();
  let options: LookupRecord[] | undefined;
  let refusal = '';
  let failed: TagReason | '' = '';
  let expanded = false;
  let touched = false;

  const list = element('span', { class: 'lu-tags', role: 'list' });
  const values = element('span', { class: 'lu-tags__values' });
  const live = element('span', { class: 'lu-tags__live', role: 'status' });
  field.before(list);
  field.after(values, live);

  const chooser = createChooser<TagConfig>({
    container,
    field,
    multiple: true,
    config: () => config,
    popup: {
      selected: (record: LookupRecord): boolean =>
        items.some((item) => item.key === recordKey(record)),
      choose(record) {
        if (!add(record)) return;
        next();
        report();
      },
      creates: (text) => words() && !!text.trim(),
      create(text) {
        if (!word(text)) return;
        next();
        report();
      },
      enter(text) {
        if (words() && word(text)) {
          next();
          report();
        }
        return !!text.trim();
      },
      arrived(records) {
        let changed = false;
        for (const record of records) {
          const item = items.find((other) => other.key === recordKey(record));
          // A chosen record may have a new name.
          if (item && item.record !== record) {
            Object.assign(item, recordItem(record));
            changed = true;
          }
        }
        if (changed) paint();
      },
    },
    context: () => ({
      record: null,
      choose(record) {
        if (add(record)) report();
      },
    }),
    take(records) {
      if (records.filter((record) => add(record)).length) report();
    },
    // Nothing drawn changes, and a tag being pressed must not be replaced.
    focus: () => {},
    leave() {
      expanded = false;
      touched = true;
      paint();
    },
    reset() {
      set(initial);
      report();
    },
  });

  const words = () => config.allow === 'words' || config.allow === 'both';
  const locked = () => !!config.disabled || !!config.readOnly;
  const recordKey = (record: LookupRecord): string => `r:${keyOf(chooser.accessOf().id(record))}`;
  const wordKey = (text: string) => `w:${fold(text)}`;
  const recordItem = (record: LookupRecord): Item => {
    const access = chooser.accessOf();
    const id = access.id(record);
    return { key: `r:${keyOf(id)}`, id, record, label: access.label(record), isNew: false };
  };
  const wordItem = (text: string): Item => ({
    key: wordKey(text),
    id: text,
    record: null,
    label: text,
    isNew: true,
  });
  const tagOf = ({ label, record, isNew }: Item): Tag => ({ label, record, isNew });

  function delivered(): unknown[] {
    return items.map((item) => {
      if (item.isNew) return config.allow === 'words' ? item.label : { new: item.label };
      return config.deliver === 'record' ? (item.record ?? item.id) : item.id;
    });
  }

  function announce(text: string): void {
    live.textContent = text;
  }

  function refuse(text: string, reason: TagRefusal): false {
    const texts = chooser.texts();
    const messages = {
      duplicate: texts.duplicate(text),
      'too-many': texts.tooMany(Number(config.max)),
      refused: texts.refused(text),
    };
    refusal = messages[reason];
    announce(refusal);
    config.onRefuse?.({ text, reason });
    return false;
  }

  /** Adds one tag, unless it is there or there is no room. */
  function push(item: Item): boolean {
    if (locked()) return false;
    const there = items.findIndex(
      (other) => other.key === item.key || (item.isNew && fold(other.label) === fold(item.label)),
    );
    if (there >= 0) {
      flash(there);
      return refuse(item.label, 'duplicate');
    }
    if (config.max && items.length >= Number(config.max)) return refuse(item.label, 'too-many');
    items.push(item);
    announce(chooser.texts().added(item.label));
    config.onAdd?.(tagOf(item));
    return true;
  }

  const add = (record: LookupRecord) => push(recordItem(record));

  function word(text: string): boolean {
    const clean = text.trim();
    if (!clean) return false;
    if (config.accept && !config.accept(clean)) return refuse(clean, 'refused');
    return push(wordItem(clean));
  }

  /** Adds each word of a list, and leaves in the field what was not added. */
  function addWords(parts: string[]): void {
    const before = items.length;
    refusal = '';
    const left = parts.filter((part) => !word(part));
    // What was refused is said after what was added.
    if (refusal) announce(refusal);
    field.value = left.join(', ');
    chooser.popup.close();
    if (items.length > before) report();
  }

  /** After an addition: ready for the next one. */
  function next(): void {
    chooser.popup.empty();
    field.value = '';
    if (chooser.popup.isInline()) chooser.popup.close();
    else chooser.popup.redraw();
  }

  /** Shows which tag already has what was typed. */
  function flash(index: number): void {
    expanded = true;
    paint();
    const node = list.children[index] as HTMLElement;
    node.setAttribute('data-flash', '');
    setTimeout(() => node.removeAttribute('data-flash'), 1200);
  }

  function reason(): TagReason | '' {
    if (failed) return failed;
    const least = Math.max(Number(config.min) || 0, config.required ? 1 : 0);
    // An optional input may stay empty.
    return items.length < least && (items.length || config.required) ? 'too-few' : '';
  }

  function draw(): void {
    const texts = chooser.texts();
    const at = Array.from(list.children).indexOf(document.activeElement!);
    const limit = Number(config.maxVisible) || 0;
    const shown = limit && !expanded ? items.slice(0, limit) : items;
    const nodes = shown.map((item, index) => {
      const node = element('span', {
        class: 'lu-tag',
        role: 'listitem',
        tabindex: -1,
        'data-index': index,
      });
      if (item.isNew) node.setAttribute('data-new', '');
      const content = element('span', { class: 'lu-tag__label' });
      content.append(
        config.renderTag?.(item.record ?? item.label, { isNew: item.isNew }) ?? item.label,
      );
      node.append(content);
      if (!locked()) {
        const cross = element('span', { 'aria-hidden': 'true' }, '×');
        const remove = button('lu-tag__remove', texts.remove(item.label), cross);
        remove.tabIndex = -1;
        remove.addEventListener('mousedown', (event) => event.preventDefault());
        remove.addEventListener('click', () => {
          drop(index);
          field.focus();
        });
        node.append(remove);
      }
      return node;
    });
    if (shown.length < items.length) {
      const amount = items.length - shown.length;
      const more = button('lu-tags__more', texts.hidden(amount), texts.hidden(amount));
      more.addEventListener('mousedown', (event) => event.preventDefault());
      more.addEventListener('click', () => {
        expanded = true;
        paint();
        field.focus();
      });
      nodes.push(more);
    }
    list.setAttribute('aria-label', texts.selected);
    list.hidden = !items.length;
    list.replaceChildren(...nodes);
    if (at >= 0) (nodes[at] || field).focus();
  }

  function paint(): void {
    const texts = chooser.texts();
    draw();
    values.replaceChildren(
      ...items.map((item) => {
        const hidden = element('input', { type: 'hidden' });
        hidden.name = config.name || '';
        hidden.value = keyOf(item.id);
        hidden.disabled = config.disabled!;
        return hidden;
      }),
    );
    const now = reason();
    const messages = {
      'too-few': texts.tooFew(Math.max(Number(config.min) || 0, 1)),
      unavailable: texts.unavailable,
      failed: texts.failed,
    };
    field.setCustomValidity(now ? messages[now] : '');
    // An input not used yet is not marked as wrong.
    const wrong = config.invalid || (!!now && (now !== 'too-few' || touched));
    if (wrong) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    if (config.required) field.setAttribute('aria-required', 'true');
    else field.removeAttribute('aria-required');
    container.toggleAttribute('data-invalid', !!wrong);
    container.toggleAttribute('data-filled', !!items.length);
    config.report?.(now);
    chooser.apply('', items.length ? '' : texts.placeholder);
  }

  function report(): void {
    paint();
    const change: TagChange = {
      value: delivered(),
      tags: items.map(tagOf),
      reason: reason() || null,
      text: field.value,
    };
    config.onValueChange?.(change);
    config.onChange?.(change);
  }

  function drop(index: number): void {
    const item = items[index];
    if (!item || locked()) return;
    items.splice(index, 1);
    announce(chooser.texts().removed(item.label));
    config.onRemove?.(tagOf(item));
    report();
  }

  /** Moves to a tag, or back to the field after the last one. */
  function focusTag(index: number): void {
    if (index >= 0 && list.children[index]) (list.children[index] as HTMLElement).focus();
    else field.focus();
  }

  const keyFor = (value: unknown): string => {
    if (isWord(value)) return wordKey(value.new);
    if (typeof value === 'object' && value !== null) return recordKey(value);
    return config.allow === 'words' ? wordKey(String(value)) : `r:${keyOf(value)}`;
  };
  const keysOf = (all: unknown[]) => JSON.stringify(all.map(keyFor));

  /** Asks the application for the records of the identifiers not yet known. */
  function resolve(): void {
    finding?.abort();
    finding = undefined;
    failed = '';
    const wanted = items.filter((item) => !item.isNew && item.record === null);
    const found = chooser.known(wanted.map((item) => item.id));
    wanted.forEach((item, at) => {
      if (found[at] !== undefined) Object.assign(item, recordItem(found[at]));
    });
    const missing = items.filter((item) => !item.isNew && item.record === null);
    if (!missing.length) return paint();
    if (!config.find) {
      if (config.options?.length) failed = 'unavailable';
      return paint();
    }
    missing.forEach((item) => asked.add(item.key));
    const controller = (finding = new AbortController());
    const fail = (error: unknown) => {
      if (controller.signal.aborted) return;
      finding = undefined;
      failed = 'failed';
      config.onError?.(error);
      paint();
    };
    paint();
    try {
      const ids = missing.map((item) => item.id as string);
      Promise.resolve(config.find(ids, controller.signal)).then((records) => {
        if (controller.signal.aborted) return;
        finding = undefined;
        for (const item of missing) {
          const record = records.find((other) => recordKey(other) === item.key);
          if (record === undefined) {
            failed = 'unavailable';
            item.label = chooser.texts().unavailable;
          } else Object.assign(item, recordItem(record));
        }
        paint();
      }, fail);
    } catch (error) {
      fail(error);
    }
  }

  /** Whether there is something new to find the missing records with. */
  function canResolve(before: LookupRecord[] | undefined): boolean {
    const missing = items.filter((item) => !item.isNew && item.record === null);
    if (!missing.length) return false;
    if (chooser.known(missing.map((item) => item.id)).some((found) => found !== undefined)) {
      return true;
    }
    return config.find ? missing.some((item) => !asked.has(item.key)) : before !== config.options;
  }

  /** A value of the application. */
  function set(value: unknown[] | undefined): void {
    items = (Array.isArray(value) ? value : []).map((each: unknown) => {
      if (isWord(each)) return wordItem(each.new);
      if (typeof each === 'object' && each !== null) return recordItem(each);
      if (config.allow === 'words') return wordItem(String(each));
      const known = items.find((item) => item.key === `r:${keyOf(each)}`);
      return (
        known || {
          key: `r:${keyOf(each)}`,
          id: each,
          record: null,
          label: keyOf(each),
          isNew: false,
        }
      );
    });
    resolve();
  }

  const select = () => config.mode === 'select';
  const separates = (text: string) =>
    words() &&
    (/[\r\n]/.test(text) || (config.separators || [',']).some((it) => text.includes(it)));
  const split = (text: string) => splitList(text, config.separators || [',']);

  // The field stays when the controller goes, so its listeners are removed with it.
  const removed = new AbortController();
  const listening = { signal: removed.signal };
  field.addEventListener(
    'beforeinput',
    (event) => {
      if (select() && event.cancelable) event.preventDefault();
    },
    listening,
  );
  field.addEventListener(
    'input',
    (event) => {
      if (select()) return void (field.value = '');
      if ((event as InputEvent).isComposing) return;
      const text = field.value;
      if (separates(text)) return addWords(split(text));
      if (chooser.popup.isOpen()) chooser.popup.ask(text);
      else chooser.popup.open(text);
    },
    listening,
  );
  field.addEventListener(
    'compositionend',
    () => field.dispatchEvent(new Event('input')),
    listening,
  );
  field.addEventListener(
    'paste',
    (event) => {
      const text = event.clipboardData?.getData('text') || '';
      if (select() || locked() || !separates(text)) return;
      event.preventDefault();
      addWords(split(field.value + text));
    },
    listening,
  );
  field.addEventListener(
    'click',
    () => {
      if (!chooser.popup.isOpen()) chooser.popup.open(select() ? '' : field.value);
      else if (select()) chooser.popup.close();
    },
    listening,
  );
  field.addEventListener(
    'keydown',
    (event) => {
      const { key } = event;
      if (event.ctrlKey || event.metaKey || config.disabled) return;
      const atStart = !field.value && (key === 'Backspace' || key === 'ArrowLeft');
      if (atStart && items.length) {
        event.preventDefault();
        chooser.popup.close();
        if (Number(config.maxVisible) && !expanded) {
          expanded = true;
          paint();
        }
        return focusTag(items.length - 1);
      }
      if (config.readOnly) return;
      if (chooser.popup.isOpen()) {
        if (key === 'Tab') chooser.popup.close();
        else chooser.popup.key(event);
        return;
      }
      if (key === 'ArrowDown' || key === 'ArrowUp') chooser.popup.open(field.value);
      else if (select() && (key === 'Enter' || key === ' ')) chooser.popup.open();
      else if (select() && key.length === 1 && !event.altKey) chooser.popup.open(key);
      else if (key === 'Enter' && field.value.trim() && words()) addWords([field.value]);
      else return;
      event.preventDefault();
    },
    listening,
  );
  list.addEventListener('keydown', (event) => {
    const target = event.target as Element;
    const node = target.closest<HTMLElement>('.lu-tag');
    // A field or a button of the content of a tag keeps its keys.
    if (!node || (target.closest('.lu-tag__label') && target.matches(CONTROLS))) return;
    const index = Number(node.dataset.index);
    const moves: Record<string, number> = {
      ArrowLeft: Math.max(0, index - 1),
      ArrowRight: index + 1,
      Home: 0,
      End: items.length - 1,
      Enter: -1,
      Escape: -1,
    };
    if (event.key === 'Delete' || event.key === 'Backspace') {
      drop(index);
      focusTag(Math.min(index, items.length - 1));
    } else if (event.key in moves) focusTag(moves[event.key]);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  // A press anywhere in the box of the tags goes to the field.
  container.addEventListener(
    'mousedown',
    (event) => {
      if (event.target !== container && event.target !== list) return;
      event.preventDefault();
      field.focus();
    },
    listening,
  );

  return {
    /** A value of a form, which wins over what the person chose. */
    write(value: unknown[] | null): void {
      received = keysOf(value || []);
      set(value || []);
    },
    update(next: TagConfig): void {
      config = normalize({ ...next, mode: next.mode || 'lookup' });
      // The field is empty even with tags, so the browser cannot say that something is missing.
      field.required = false;
      const incoming = next.value === undefined ? undefined : keysOf(next.value || []);
      const dependency = JSON.stringify(next.dependsOn);
      // Kept before anything is reported: the application may update again at once.
      const renewed = depends !== undefined && depends !== dependency;
      const before = options;
      depends = dependency;
      options = next.options;
      if (!started) initial = next.value;
      started = true;
      if (incoming !== received) {
        received = incoming;
        // The application giving back what it received changes nothing.
        if (incoming !== undefined && incoming !== keysOf(delivered())) set(next.value);
        else paint();
      } else if (renewed && items.length) {
        for (const item of items) if (!item.isNew) item.record = null;
        resolve();
        if (reason() === 'unavailable') report();
      } else if (!finding && canResolve(before)) resolve();
      else paint();
      chooser.popup.redraw();
    },
    destroy(): void {
      finding?.abort();
      removed.abort();
      chooser.destroy();
      list.remove();
      values.remove();
      live.remove();
      items = [];
    },
  };
}

// The component reaches its controller through these: some targets lose the type of the link.
export function mountTagInput(
  link: TagLink,
  container: HTMLElement,
  field: HTMLInputElement,
): void {
  link.controller = createTagInput(container, field);
}

export function updateTagInput(link: TagLink, config: TagConfig): void {
  link.controller?.update(config);
}

export function unmountTagInput(link: TagLink): void {
  link.controller?.destroy();
  link.controller = undefined;
}
