// The Time Range: two times of a day typed or chosen, the period they make and its value.
import { formText, valueKey } from '../core/codec';
import { editText } from '../core/edit';
import { createReport, createSync } from '../core/entry';
import {
  erasesForward,
  hasLeft,
  hearReset,
  holdComposition,
  isFinished,
  isOn,
  keepSelection,
} from '../core/field';
import { messageFor } from '../core/messages';
import {
  type AddonsLink,
  detachAddons,
  detachPicker,
  formatDate,
  type PickerLink,
  type PickerState,
  syncAddons,
  syncPicker,
} from '../core/picker';
import { type RangeSide, rangeTexts } from '../core/range';
import type { Reason } from '../core/reading';
import { applyStyle } from '../core/style';
import { listTexts, listTimes } from '../core/time-list';
import {
  checkTime,
  deliverTime,
  limitTime,
  moveTime,
  parseTime,
  parseTimeFormat,
  partsOfTime,
  readTime,
  receiveTime,
  regionalTimeFormat,
  secondsOf,
  timeMessages,
  timeText,
  wholeTime,
  writeTime,
} from '../core/time-of-day';
import type { TimePeriod, TimeRangeChange, TimeRangeProps } from './types';

/** What the component hands to the controller. */
export interface TimeRangeConfig extends TimeRangeProps {
  /** Told the reason, for the forms of Angular. */
  report?: (reason: string) => void;
}

interface Side {
  which: RangeSide;
  box: HTMLSpanElement;
  field: HTMLInputElement;
  hidden: HTMLInputElement;
  text: string;
  /** `HH:mm:ss` once the text is a time that exists, also when a rule refuses it. */
  time: string;
  reason: Reason | null;
  picker: PickerLink;
  addons: AddonsLink;
  /** The times the picker was last given. */
  offered?: string;
  /** The classes of the application that are on the field. */
  classes: string[];
}

const DAY = 86_400;

function attribute(element: Element, name: string, value: string | undefined): void {
  if (value) element.setAttribute(name, value);
  else element.removeAttribute(name);
}

/** Closes the list or the dialog of a side, without choosing. */
function close({ box, field }: Side): void {
  box.querySelector('dialog')?.close();
  if (field.getAttribute('aria-expanded') === 'true') {
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  }
}

function createSide(which: RangeSide): Side {
  const box = document.createElement('span');
  box.className = `lu-date-range__side lu-date-range__side--${which}`;
  const field = document.createElement('input');
  field.type = 'text';
  field.autocomplete = 'off';
  field.className = 'lu-date-input__field';
  box.append(field);
  const hidden = document.createElement('input');
  hidden.type = 'hidden';
  return {
    which,
    box,
    field,
    hidden,
    text: '',
    time: '',
    reason: null,
    picker: {},
    addons: {},
    classes: [],
  };
}

export function createTimeRange(container: HTMLElement) {
  let config: TimeRangeConfig = {};
  const start = createSide('start');
  const end = createSide('end');
  const sides = [start, end];
  let problem: Reason | '' = '';
  // The side with the problem, or an empty text for one of the period.
  let at: RangeSide | '' = '';
  let output: TimePeriod | null = null;
  let unreadable = false;
  let inside = false;
  let typing = false;
  // Whether what is on screen was written by the person.
  let own = false;
  // Both times of the last value of the application, or an empty text to take any.
  let received = '';
  // The options that change how the content is judged.
  let judged = '';
  let rule: TimeRangeConfig['isUnavailable'];
  let autoFocused = false;
  let referenced = false;

  const separator = document.createElement('span');
  separator.className = 'lu-date-range__separator';
  separator.setAttribute('aria-hidden', 'true');
  separator.textContent = '–';
  container.setAttribute('role', 'group');
  container.append(start.box, separator, end.box, start.hidden, end.hidden);

  const report = createReport<TimeRangeChange>(() => config);

  const pattern = () => config.format || regionalTimeFormat(config.locale);
  const fields = () => parseTimeFormat(pattern());
  const withSeconds = () => pattern().includes('ss');
  const limits = () => ({
    min: config.min,
    max: config.max,
    step: Number(config.step) || 0,
    isUnavailable: config.isUnavailable,
  });

  /** Why two times are not a period, or an empty text when they are. */
  function judgeLength(from: string, to: string): Reason | '' {
    let length = secondsOf(to) - secondsOf(from);
    if (!length || (length < 0 && !isOn(config.overnight))) return 'wrong-order';
    length = (length + DAY) % DAY;
    const shortest = (Number(config.minDuration) || 0) * 60;
    const longest = (Number(config.maxDuration) || 0) * 60;
    if (length < shortest) return 'too-short';
    return longest && length > longest ? 'too-long' : '';
  }

  /** Why the rules refuse a time. A rule of the application that fails refuses it too. */
  function check(time: string, rules = limits(), told = true): Reason | null {
    try {
      return checkTime(time, rules);
    } catch (error) {
      if (told) config.onError?.(error);
      return 'failed';
    }
  }

  /** Judges what is on screen. A failure of the application that is not `told` is only marked. */
  function judge(told = true): void {
    output = null;
    // Both again: a rule of the application may answer otherwise than when a side was written.
    for (const side of sides) if (side.time) side.reason = check(side.time, limits(), told);
    at = start.reason ? 'start' : end.reason ? 'end' : '';
    problem = unreadable ? 'unreadable' : start.reason || end.reason || '';
    if (problem || (!start.text && !end.text)) return;
    if (!start.text || !end.text) {
      problem = 'incomplete';
      at = start.text ? 'end' : 'start';
      return;
    }
    problem = judgeLength(start.time, end.time);
    if (problem) return;
    try {
      const deliver = (side: Side) =>
        deliverTime(side.time, withSeconds(), config.outputFormat) as TimePeriod['start'];
      output = { start: deliver(start), end: deliver(end) };
    } catch (error) {
      problem = 'failed';
      if (told) config.onError?.(error);
    }
  }

  const change = (): TimeRangeChange => ({
    value: output,
    reason: problem || null,
    field: at || null,
    text: { start: start.text, end: end.text },
  });

  /** A value of the application. */
  function set(value: unknown): void {
    let times = ['?'];
    const period = (value || {}) as Record<RangeSide, unknown>;
    try {
      if (typeof period === 'object') {
        times = sides.map((side) => receiveTime(period[side.which], config.valueFormat));
      }
    } catch (error) {
      config.onError?.(error);
    }
    // The times that are there, written in another way, are not new: typed text is not replaced.
    const key = times.join('|');
    const delivered = output ? `${start.time}|${end.time}` : '|';
    if (key === (own ? delivered : received)) return;
    received = key;
    report.forget();
    own = typing = false;
    unreadable = times.includes('?');
    sides.forEach((side, index) => {
      side.time = unreadable ? '' : times[index];
      side.text = side.time && writeTime(side.time, fields());
      side.reason = null;
    });
    judge();
  }

  const sync = createSync(set, () => output, container);

  /** Takes a value even when it is the one there: that of a form, or of a reset. */
  function write(value: unknown): void {
    own = false;
    received = '';
    sync.write(value ?? '');
    paint();
  }

  function shown(side: Side): string {
    if (inside || problem || !side.time || !config.displayFormat) return side.text;
    try {
      const context = { format: pattern(), locale: config.locale };
      return formatDate(partsOfTime(side.time), config.displayFormat, config.locale, context);
    } catch (error) {
      config.onError?.(error);
      return side.text;
    }
  }

  /** The times a list offers for one side, every half hour unless `step` says otherwise. */
  function choices(side: Side) {
    const rules = limits();
    const parsed = fields();
    const first = limitTime(config.min) || '';
    return (
      listTimes({ step: rules.step })
        .filter((time) => !checkTime(time, { min: config.min, max: config.max }))
        // Limits that cross midnight start the list at the minimum.
        .sort((one, other) => Number(one < first) - Number(other < first))
        .map((time) => ({
          value: time,
          text: writeTime(time, parsed),
          disabled: !!(
            check(time, rules, false) ||
            // The list of the end leaves out what would not make a period with the start.
            (side === end && start.time && !start.reason && judgeLength(start.time, time))
          ),
        }))
    );
  }

  /** Keeps the picker and the extras of one side. */
  function extend(side: Side, name: string): void {
    const situation: PickerState = {
      value: side.time,
      filled: !!side.text,
      format: pattern(),
      locale: config.locale,
      disabled: isOn(config.disabled),
      readOnly: isOn(config.readOnly),
      side: name,
      check: (value) => check(value),
      move: (value, text, caret, amount) =>
        moveTime(value, text, fields(), caret, amount, limits().step),
      onOpen: () => config.onOpen?.(),
      onClose: () => config.onClose?.(),
    };
    if (config.picker) {
      const { empty } = listTexts(config.locale);
      const list = choices(side);
      const offered = list.map((choice) => choice.value).join();
      // An open picker keeps a position, not a time: with other times it would choose another one.
      if (side.offered !== undefined && side.offered !== offered) close(side);
      side.offered = offered;
      situation.list = { choices: list, label: name, empty };
    }
    syncPicker(side.picker, config.picker, side.box, side.field, situation);
    syncAddons(side.addons, config.addons, side.box, side.field, situation);
  }

  /** Writes the text of a side in the format of the moment. */
  function display(side: Side): void {
    const value = shown(side);
    // Writing the same text would move the cursor.
    if (side.field.value !== value) side.field.value = value;
  }

  function paint(): void {
    const disabled = isOn(config.disabled);
    const readOnly = isOn(config.readOnly);
    const texts = rangeTexts(config.locale);
    const messages = { ...timeMessages(config.locale), ...texts, ...config.messages };
    const message = messageFor(problem, messages, config.locale);
    // A period still being typed is not marked for what is missing.
    const unfinished = typing && problem === 'incomplete';
    const classes = config.fieldClass?.split(/\s+/).filter(Boolean) || [];

    attribute(container, 'aria-describedby', config.describedBy);
    container.toggleAttribute('data-disabled', disabled);
    container.toggleAttribute('data-readonly', readOnly);
    applyStyle(container, config.rootStyle);

    sides.forEach((side) => {
      const { field, hidden } = side;
      const first = side === start;
      const id = first ? config.inputId : config.endInputId;
      const label = (first ? config.startLabel : config.endLabel) || '';
      const name = label || texts[side.which];
      const wrong =
        isOn(config.invalid) || (!!problem && at !== (first ? 'end' : 'start') && !unfinished);
      attribute(field, 'id', id);
      // A label of the application, tied to the id, names the field instead.
      attribute(field, 'aria-label', label || (id ? '' : name));
      attribute(field, 'aria-invalid', wrong ? 'true' : '');
      side.box.toggleAttribute('data-invalid', wrong);
      field.placeholder = config.placeholder || pattern();
      // The half of the day needs letters.
      field.inputMode = pattern().includes('a') ? 'text' : 'numeric';
      field.disabled = disabled;
      field.readOnly = readOnly;
      field.required = isOn(config.required);
      // Each field carries its own problem, and the end the one of the period.
      const carries = first ? at === 'start' || (!at && problem === 'failed') : at !== 'start';
      field.setCustomValidity(carries ? message : '');
      applyStyle(field, config.fieldStyle);
      field.classList.remove(...side.classes.splice(0));
      for (const added of classes) {
        if (!field.classList.contains(added)) side.classes.push(added);
        field.classList.add(added);
      }
      display(side);
      hidden.name = (first ? config.startName : config.endName) || config.name || '';
      const standard = problem || !side.time ? '' : timeText(side.time, withSeconds());
      hidden.value = formText(output?.[side.which], standard);
      hidden.disabled = disabled;
      extend(side, name);
    });
    config.report?.(problem);
  }

  function typed(side: Side, event: Event): void {
    const { field } = side;
    const caret = field.selectionStart || 0;
    const forward = erasesForward(event);
    // As in the Time Input, a text that arrives at once is read whole.
    const { data, inputType } = event as InputEvent;
    const pasted = data?.length !== 1 && inputType?.[0] !== 'd';
    const edit = editText(side.text, field.value, caret, fields(), forward, wholeTime, pasted);
    // A picker puts a whole time, whose seconds the field may not show.
    const whole = !inputType && parseTime(field.value);
    const changed = whole ? whole !== side.time : edit.text !== side.text;
    field.value = edit.text;
    field.setSelectionRange(edit.caret, edit.caret);
    // A list left open would replace, on Enter, what was just written.
    if (inputType) close(side);
    if (!changed) return;
    // The rules are judged with the period.
    const reading = readTime(edit.text, fields(), {});
    sync.edited();
    unreadable = false;
    own = typing = true;
    side.text = edit.text;
    side.time = reading.time;
    side.reason = reading.reason;
    judge();
    paint();
    report.change(change());
    // Asked before the focus moves on, which is not the end of the change.
    if (isFinished(event, field)) report.commit();
    // A start typed to its end leads to an empty end. A field filled from outside moves nothing.
    const written = inputType?.startsWith('insert') && edit.caret === edit.text.length;
    const focused = (field.getRootNode() as Document).activeElement === field;
    const accepted = side.time && !side.reason;
    if (side === start && written && focused && accepted && !end.text) end.field.focus();
  }

  /** Runs before the list of the field, so that typing stays possible with one. */
  function pressed(field: HTMLInputElement, event: KeyboardEvent): void {
    // Only a list says whether it is open.
    const expanded = field.getAttribute('aria-expanded');
    const open = expanded === 'true';
    if (event.key === 'Enter' && !open) report.commit();
    if (expanded === null || event.ctrlKey || event.metaKey) return;
    const writes = /^[\dap]$/i.test(event.key);
    // With the list closed, these keys do in the field what they do without a list.
    if (!writes && (open || !['Enter', 'Home', 'End'].includes(event.key))) return;
    // Marked for the list to leave it alone: the page still hears it. What writes closes the list once
    // it is in the field.
    Object.assign(event, { inField: true });
  }

  const removed = new AbortController();
  const listening = { signal: removed.signal };
  holdComposition(container);
  for (const side of sides) {
    side.field.addEventListener('input', (event) => typed(side, event), listening);
    side.field.addEventListener('keydown', (event) => pressed(side.field, event), {
      ...listening,
      capture: true,
    });
  }
  container.addEventListener(
    'focusin',
    (event) => {
      if (inside) return;
      inside = true;
      // The typing format is back before anything can be changed. Nothing else is drawn: the
      // focus may be that of a dialog that is still opening.
      sides.forEach((side) => keepSelection(side.field, () => display(side)));
      config.onFocus?.(event);
    },
    listening,
  );
  container.addEventListener(
    'focusout',
    (event) => {
      if (!inside || !hasLeft(container, event.relatedTarget)) return;
      inside = typing = false;
      report.commit();
      paint();
      config.onBlur?.(event);
    },
    listening,
  );
  const deaf = hearReset(container, (event) => {
    if (event.target !== start.field.form) return;
    // The browser resets its own fields after this event, unless the application prevents it.
    setTimeout(() => {
      if (event.defaultPrevented || removed.signal.aborted) return;
      const content = () => sides.map((side) => `${side.text}|${side.time}`).join() + problem;
      const before = content();
      write(sync.initial());
      // As in the Time Input, a reset that changes nothing tells nothing.
      if (content() === before) return;
      // The `null` of an unfinished period, written back, is an echo that must not empty the fields.
      // An application that still has the first value writes nothing back, and its `null` empties.
      own = valueKey(config.value) !== valueKey(sync.initial());
      report.change(change());
      report.commit();
    });
  });
  removed.signal.addEventListener('abort', deaf);

  return {
    /** A value of a form, which replaces what is there, even an equal one. */
    write,
    update(next: TimeRangeConfig): void {
      config = next;
      const key = JSON.stringify([
        pattern(),
        next.min,
        next.max,
        next.step,
        next.overnight,
        next.minDuration,
        next.maxDuration,
        !!next.outputFormat,
      ]);
      const changed = key !== judged;
      judged = key;
      const ruled = next.isUnavailable !== rule;
      rule = next.isUnavailable;
      const before = problem;
      const delivered = output;
      if (changed || ruled) {
        // Unfinished text stays as written: another format could complete it by itself.
        for (const side of sides) if (side.time) side.text = writeTime(side.time, fields());
        // A function written in the markup is new at each update. Telling its failure again would
        // never end, when the application draws again because of it.
        judge(changed || problem !== 'failed');
      }
      sync.update(next.value);
      paint();
      // What the person wrote and was refused may be judged differently by new options.
      if ((changed || ruled) && own && !delivered && problem !== before) {
        report.change(change());
        report.commit();
      }
      // These happen once, also when the option arrives after the component.
      if (!referenced && next.fieldRef) {
        referenced = true;
        next.fieldRef(start.field);
      }
      if (!autoFocused && isOn(next.autoFocus)) {
        autoFocused = true;
        // After the framework has put the component on the page.
        setTimeout(() => start.field.focus());
      }
    },
    destroy(): void {
      removed.abort();
      if (referenced) config.fieldRef?.(null);
      for (const side of sides) {
        detachPicker(side.picker);
        detachAddons(side.addons);
        side.box.remove();
        side.hidden.remove();
      }
      separator.remove();
      for (const name of ['role', 'aria-describedby', 'data-disabled', 'data-readonly']) {
        container.removeAttribute(name);
      }
    },
  };
}

export interface TimeRangeLink {
  controller?: ReturnType<typeof createTimeRange>;
}

// The component reaches its controller through these: some targets lose the type of the link.
export function mountTimeRange(link: TimeRangeLink, container: HTMLElement): void {
  link.controller = createTimeRange(container);
}

export function updateTimeRange(link: TimeRangeLink, config: TimeRangeConfig): void {
  link.controller?.update(config);
}

export function unmountTimeRange(link: TimeRangeLink): void {
  link.controller?.destroy();
  link.controller = undefined;
}
