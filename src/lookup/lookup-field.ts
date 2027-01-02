// The value of the Lookup: one record, chosen and never typed.
import { isOn } from '../core/field';
import { keyOf, type LookupRecord } from '../core/lookup';
import { button, element } from '../pickers/dom';
import { createChooser, normalize } from './common';
import type { ChooserConfig, LookupChange, LookupProps, LookupReason } from './types';

export type LookupConfig = LookupProps & ChooserConfig;

/** Kept by the component, to reach the controller. */
export interface LookupLink {
  controller?: ReturnType<typeof createLookup>;
}

export function createLookup(container: HTMLElement, field: HTMLInputElement) {
  let config: LookupConfig = {};
  // The identifier as given, and the record when it is known.
  let id: unknown = null;
  let record: LookupRecord | null = null;
  let reason: LookupReason | '' = '';
  // What the application gave last, and what it gave first.
  let received: string | undefined;
  let initial: unknown;
  let started = false;
  let depends: string | undefined;
  let pending: LookupChange | undefined;
  let finding: AbortController | undefined;
  // Set while a record is checked again, to report it when it no longer applies.
  let recheck = false;
  // What was already asked of the application, so it is not asked again on each update.
  let asked = '';
  let options: LookupRecord[] | undefined;
  // Set while the list may still be the one of the old dependency.
  let waiting = false;
  let composing = false;

  const hidden = element('input', { type: 'hidden' });
  const clear = button('lu-lookup__clear', '', element('span', { 'aria-hidden': 'true' }, '×'));
  const extra = element('div', {
    class: 'lu-lookup__details',
    id: `lu-details-${Math.random().toString(36).slice(2, 8)}`,
  });
  // What the application draws for the chosen record, over the field.
  const content = element('span', { class: 'lu-lookup__selected-content' });
  const face = element('span', { class: 'lu-lookup__selected' }, content);
  face.hidden = true;
  field.after(clear, hidden, extra, face);
  let pictured: unknown[] = [];

  // In the next frame: the height given to the field changes what is being observed.
  const sizes = new ResizeObserver(() =>
    requestAnimationFrame(() => {
      face.style.left = `${field.offsetLeft}px`;
      face.style.top = `${field.offsetTop}px`;
      face.style.width = `${field.offsetWidth}px`;
      face.style.height = `${field.offsetHeight}px`;
      container.style.setProperty('--lu-lookup-face', `${content.offsetHeight}px`);
    }),
  );
  sizes.observe(field);
  sizes.observe(content);

  function picture(): void {
    const render = config.renderSelected;
    // While the person may be typing, the field shows its own text.
    const root = field.getRootNode() as Document;
    const on = !!render && !!record && (select() || root.activeElement !== field);
    face.hidden = !on;
    container.toggleAttribute('data-face', on);
    if (!on) {
      pictured = [];
      content.replaceChildren();
    } else if (pictured[0] !== render || pictured[1] !== record) {
      pictured = [render, record];
      content.replaceChildren(render!(record!));
    }
  }

  const chooser = createChooser<LookupConfig>({
    container,
    field,
    multiple: false,
    config: () => config,
    popup: {
      selected: (other: LookupRecord): boolean =>
        !!keyOf(id) && keyOf(chooser.accessOf().id(other)) === keyOf(id),
      choose(next) {
        chooser.popup.close();
        take(next);
      },
      creates: (text) => !!config.allowCreate && !!text.trim(),
      create(text) {
        chooser.popup.close();
        config.onCreate?.({ text, choose: take });
      },
      enter: () => false,
      arrived(records) {
        const access = chooser.accessOf();
        const found = records.find((other) => !!keyOf(id) && keyOf(access.id(other)) === keyOf(id));
        // A chosen record may have a new name.
        if (!found || found === record) return;
        record = found;
        reason = '';
        show();
      },
    },
    context: () => ({ record, choose: take }),
    // Without its record, the field shows the identifier or a message.
    written: () => (!record && keyOf(id) ? '' : field.value),
    take: (records) => take(records[0]),
    focus: () => paint(),
    leave() {
      commit();
      paint();
    },
    reset() {
      set(initial);
      report();
      commit();
    },
  });

  /** A record that is not known keeps its identifier. */
  function delivered() {
    if (!record) return id;
    return config.deliver === 'record' ? record : id;
  }

  /** The text of the field follows the record. */
  function show(): void {
    const access = chooser.accessOf();
    const texts = chooser.texts();
    let text = '';
    if (record) text = access.label(record);
    else if (keyOf(id)) text = reason ? texts.unavailable : finding ? texts.loading : keyOf(id);
    field.value = text;
    paint();
  }

  /** Everything that depends on the value, except the text. */
  function paint(): void {
    const texts = chooser.texts();
    const access = chooser.accessOf();
    const details = config.keepDetails && record ? access.details(record) : '';
    extra.textContent = details;
    extra.hidden = !details;
    hidden.value = reason === 'unchosen' ? '' : keyOf(id);
    hidden.name = config.name || '';
    hidden.disabled = config.disabled!;
    const message = reason ? texts[reason] : '';
    field.setCustomValidity(message);
    // While the person is still typing, a missing choice is not yet a mistake.
    const typing = reason === 'unchosen' && chooser.isInside();
    const wrong = config.invalid || (!!reason && !typing);
    if (wrong) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    container.toggleAttribute('data-invalid', !!wrong);
    clear.setAttribute('aria-label', texts.clear);
    clear.hidden = !field.value || !!config.required || !!config.disabled || !!config.readOnly;
    picture();
    config.report?.(reason);
    chooser.apply(details ? extra.id : '', texts.placeholder);
  }

  function emit(): void {
    const change: LookupChange = {
      value: delivered(),
      record: reason === 'unchosen' ? null : record,
      reason: reason || null,
      text: field.value,
    };
    pending = change;
    chooser.told(keyFor(change.value), received);
    config.onValueChange?.(change);
  }

  function commit(): void {
    const change = pending;
    pending = undefined;
    if (change) config.onChange?.(change);
  }

  function report(): void {
    emit();
    commit();
  }

  /** A record chosen by the person, or nothing. */
  function take(next: LookupRecord | null): void {
    finding?.abort();
    finding = undefined;
    recheck = false;
    record = next;
    id = next === null ? null : chooser.accessOf().id(next);
    reason = '';
    show();
    report();
  }

  /** Shows what was found, and tells the application when it no longer applies. */
  function verdict(): void {
    show();
    if (!recheck || (!record && !reason)) return;
    recheck = false;
    // Later, as a value written back while the component is updated would be lost.
    if (reason === 'unavailable') queueMicrotask(() => reason === 'unavailable' && report());
  }

  /** Asks the application for the record of a saved identifier. */
  function resolve(): void {
    finding?.abort();
    finding = undefined;
    const wanted = id;
    const [found] = chooser.known([wanted]);
    reason = '';
    if (found !== undefined) {
      record = found;
      return verdict();
    }
    record = null;
    if (!config.find) {
      if (config.options?.length) reason = 'unavailable';
      return verdict();
    }
    asked = keyOf(wanted);
    const controller = (finding = new AbortController());
    const settle = (next: LookupRecord | undefined, problem: LookupReason) => {
      if (controller.signal.aborted) return;
      finding = undefined;
      record = next ?? null;
      reason = next === undefined ? problem : '';
      verdict();
    };
    const fail = (error: unknown) => {
      if (controller.signal.aborted) return;
      config.onError?.(error);
      settle(undefined, 'failed');
    };
    show();
    try {
      Promise.resolve(config.find([wanted as string], controller.signal))
        .then((records) =>
          settle(
            records.find((other) => keyOf(chooser.accessOf().id(other)) === keyOf(wanted)),
            'unavailable',
          ),
        )
        // Also an answer that is not a list.
        .catch(fail);
    } catch (error) {
      fail(error);
    }
  }

  /** Whether there is something new to find a missing record with. */
  function canResolve(before: LookupRecord[] | undefined): boolean {
    if (chooser.known([id])[0] !== undefined) return true;
    return config.find ? asked !== keyOf(id) : before !== config.options;
  }

  /** A value of the application. */
  function set(value: unknown): void {
    chooser.late();
    finding?.abort();
    finding = undefined;
    reason = '';
    pending = undefined;
    recheck = false;
    if (value === null || value === undefined || value === '') {
      id = record = null;
      show();
    } else if (typeof value === 'object') {
      record = value;
      id = chooser.accessOf().id(value);
      show();
    } else {
      id = value;
      resolve();
    }
  }

  const keyFor = (value: unknown) =>
    value !== null && typeof value === 'object'
      ? keyOf(chooser.accessOf().id(value))
      : keyOf(value);

  const select = () => config.mode !== 'lookup';

  // The field stays when the controller goes, so its listeners are removed with it.
  const removed = new AbortController();
  const listening = { signal: removed.signal };
  field.addEventListener('focus', () => picture(), listening);
  field.addEventListener('blur', () => picture(), listening);
  field.addEventListener(
    'beforeinput',
    (event) => {
      // Nothing is typed in a select. The search has its own field.
      if (select() && event.cancelable) event.preventDefault();
    },
    listening,
  );
  field.addEventListener(
    'input',
    (event) => {
      if (select()) return show();
      if ((event as InputEvent).isComposing) return;
      const text = field.value;
      const changed = !!record || !!keyOf(id) || reason !== (text ? 'unchosen' : '');
      finding?.abort();
      finding = undefined;
      id = record = null;
      reason = text ? 'unchosen' : '';
      paint();
      if (changed) emit();
      else if (pending) pending = { ...pending, text };
      if (chooser.popup.isOpen()) chooser.popup.ask(text);
      else chooser.popup.open(text);
    },
    listening,
  );
  field.addEventListener('compositionstart', () => (composing = true), listening);
  field.addEventListener(
    'compositionend',
    () => {
      composing = false;
      field.dispatchEvent(new Event('input'));
    },
    listening,
  );
  field.addEventListener(
    'click',
    () => {
      if (chooser.popup.isOpen()) chooser.popup.close();
      else chooser.popup.open(select() || record ? '' : field.value);
    },
    listening,
  );
  field.addEventListener(
    'keydown',
    (event) => {
      const { key } = event;
      if (event.ctrlKey || event.metaKey || config.disabled || config.readOnly) return;
      if (chooser.popup.isOpen()) {
        // Enter with no option active finishes, as with the list closed.
        if (!chooser.popup.key(event) && key === 'Enter') commit();
        return;
      }
      if (key === 'Enter' && !select()) return commit();
      const opens = key === 'ArrowDown' || key === 'ArrowUp';
      if (select()) {
        if (opens || key === 'Enter' || key === ' ') chooser.popup.open();
        else if (key.length === 1 && !event.altKey) chooser.popup.open(key);
        else if ((key === 'Delete' || key === 'Backspace') && !clear.hidden) take(null);
        else return;
      } else if (opens) chooser.popup.open(record ? '' : field.value);
      else return;
      event.preventDefault();
    },
    listening,
  );
  clear.addEventListener('mousedown', (event) => event.preventDefault());
  clear.addEventListener('click', () => {
    chooser.popup.close();
    take(null);
    field.focus();
  });

  return {
    /** A value of a form, which wins over what the person chose. */
    write(value: unknown): void {
      received = keyFor(value ?? null);
      // A reset of the form writes its default before the field resets itself.
      set((initial = value));
    },
    update(next: LookupConfig): void {
      config = normalize({
        ...next,
        mode: next.mode || 'select',
        keepDetails: isOn(next.keepDetails),
        allowCreate: isOn(next.allowCreate),
      });
      field.required = config.required!;
      const incoming = next.value === undefined ? undefined : keyFor(next.value);
      const dependency = JSON.stringify(next.dependsOn);
      // Kept before anything is reported: the application may update again at once.
      const renewed = started && depends !== dependency;
      const before = options;
      depends = dependency;
      options = next.options;
      // What the person typed and did not choose stays in the field.
      const redraw = () => (reason === 'unchosen' || composing ? paint() : show());
      const listed = (list?: LookupRecord[]) =>
        JSON.stringify(list?.map((other) => chooser.accessOf().id(other)));
      // A list with the records of before cannot say yet whether the value applies.
      const stale = (renewed || waiting) && listed(before) === listed(options);
      const due = renewed || (waiting && !stale);
      waiting = stale;
      if (!started) initial = next.value;
      started = true;
      if (incoming !== received) {
        received = incoming;
        // The application giving back what it received changes nothing.
        if (!chooser.late(incoming) && incoming !== undefined && incoming !== keyOf(id))
          set(next.value);
        else redraw();
        // A search alone cannot check a record again, so the chosen one stays.
      } else if (due && keyOf(id) && (config.find || config.options || !config.search)) {
        recheck = true;
        resolve();
      } else if (keyOf(id) && !record && !finding && canResolve(before)) resolve();
      else {
        // A chosen record may have a new name, in the value or in the list.
        const newer =
          typeof next.value === 'object' && next.value && keyFor(next.value) === keyOf(id)
            ? next.value
            : record && before !== options
              ? chooser.known([id])[0]
              : undefined;
        if (newer !== undefined) record = newer;
        redraw();
      }
      chooser.popup.redraw();
    },
    destroy(): void {
      finding?.abort();
      removed.abort();
      chooser.destroy();
      // A record chosen later, such as one just created, tells the application nothing.
      config = {};
      clear.remove();
      hidden.remove();
      extra.remove();
      sizes.disconnect();
      face.remove();
      id = record = null;
      reason = '';
    },
  };
}

// The component reaches its controller through these: some targets lose the type of the link.
export function mountLookup(
  link: LookupLink,
  container: HTMLElement,
  field: HTMLInputElement,
): void {
  link.controller = createLookup(container, field);
}

export function updateLookup(link: LookupLink, config: LookupConfig): void {
  link.controller?.update(config);
}

export function unmountLookup(link: LookupLink): void {
  link.controller?.destroy();
  link.controller = undefined;
}
