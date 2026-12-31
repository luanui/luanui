// The Number Input: typing an exact decimal number, its limits, its unit and its value.
import { createEntry, createReport, createSync } from '../core/entry';
import { browserEvent, isFinished, isOn } from '../core/field';
import { languageOf } from '../core/language';
import {
  add,
  compare,
  currencyOf,
  grouped,
  local,
  negate,
  placesOf,
  plainOf,
  plainOfTyped,
  readPasted,
  readTyped,
  regionOf,
  shifted,
} from './decimal';
import type { NumberInputChange, NumberInputProps, NumberReason } from './types';

const texts = {
  en: {
    incomplete: 'Complete the number.',
    ambiguous: 'This number can be read in two ways. Type it again.',
    unreadable: 'This is not a number that can be read.',
    'too-precise': 'This number has more decimal places than allowed.',
    'below-min': 'This number is below the minimum.',
    'above-max': 'This number is above the maximum.',
  },
  pt: {
    incomplete: 'Complete o número.',
    ambiguous: 'Este número pode ser lido de duas formas. Digite novamente.',
    unreadable: 'Este não é um número que se possa ler.',
    'too-precise': 'Este número tem mais casas decimais que o permitido.',
    'below-min': 'Este número está abaixo do mínimo.',
    'above-max': 'Este número está acima do máximo.',
  },
  es: {
    incomplete: 'Complete el número.',
    ambiguous: 'Este número puede leerse de dos formas. Escríbalo de nuevo.',
    unreadable: 'Esto no es un número que se pueda leer.',
    'too-precise': 'Este número tiene más decimales de los permitidos.',
    'below-min': 'Este número está por debajo del mínimo.',
    'above-max': 'Este número está por encima del máximo.',
  },
};

/** What the component hands to the controller. */
export interface NumberConfig extends NumberInputProps {
  /** Told the reason, for the forms of Angular. */
  report?: (reason: string) => void;
}

export function createNumberInput(container: HTMLElement, field: HTMLInputElement) {
  let config: NumberConfig = {};
  // The number, or `null` when there is none to read.
  let plain: string | null = null;
  // The text while the field is used: without thousands separators, unless digits are shifted.
  let text = '';
  let reason: NumberReason | '' = '';
  // The last text typed by hand, and its characters as typed: a "." may be shown as ",".
  let typedText = '';
  let typedRaw = '';

  const report = createReport<NumberInputChange>(() => config);

  const unit = document.createElement('span');
  unit.className = 'lu-number-input__unit';
  unit.id = `lu-unit-${Math.random().toString(36).slice(2, 8)}`;

  const money = () => (config.currency ? currencyOf(config.currency, config.locale) : undefined);
  const thousands = () =>
    config.thousands === undefined ? !!config.currency : isOn(config.thousands);
  /** Decimal places allowed, or `undefined` for any. */
  const places = () =>
    config.decimals === undefined || (config.decimals as unknown) === ''
      ? money()?.places
      : Number(config.decimals);
  const smallest = () => isOn(config.fromSmallest);
  const shiftedPlaces = () => places() ?? 2;
  const negatives = () => isOn(config.negative);
  /** The content could not be read, and is never rewritten. */
  const unread = () => reason === 'ambiguous' || reason === 'unreadable';
  const limit = (option: unknown) =>
    option === undefined || option === '' ? null : plainOf(option);

  const delivered = (): string | number | null => {
    if (reason || plain === null) return null;
    return config.deliver === 'number' ? Number(plain) : plain;
  };

  function check(): void {
    reason = '';
    if (plain === null) {
      if (text) reason = 'incomplete';
      return;
    }
    const allowed = places();
    const min = limit(config.min);
    const max = limit(config.max);
    if (allowed !== undefined && placesOf(plain) > allowed) reason = 'too-precise';
    else if (min !== null && compare(plain, min) < 0) reason = 'below-min';
    else if (max !== null && compare(plain, max) > 0) reason = 'above-max';
  }

  /** The text of a number in the field. */
  function written(number: string): string {
    const region = regionOf(config.locale);
    if (!smallest()) return local(number, region.decimal);
    const whole = shiftedPlaces();
    const full = add(number, shifted('0', whole, false));
    return thousands() ? grouped(full, config.locale, region) : local(full, region.decimal);
  }

  function shown(): string {
    const rest = entry.isInside() || plain === null || smallest() || !thousands();
    if (rest || unread()) return text;
    return grouped(plain!, config.locale, regionOf(config.locale));
  }

  function paint(): void {
    const value = shown();
    // Writing the same text would move the cursor.
    if (field.value !== value) field.value = value;
    const currency = money();
    const mark = currency?.symbol || config.unit || '';
    unit.textContent = mark;
    if (!mark) unit.remove();
    else if (currency?.before) field.before(unit);
    else if (unit.parentElement !== container || unit.nextSibling === field) container.append(unit);
    container.toggleAttribute('data-unit-before', !!mark && !!currency?.before);
    const message = reason
      ? config.messages?.[reason] || texts[languageOf(config.locale)][reason]
      : '';
    entry.apply(config, {
      // A form sends every digit, even when the application receives a number.
      submitted: (!reason && plain) || '',
      message,
      // A number still being typed may be below the minimum for a moment.
      unfinished: reason === 'incomplete' || reason === 'below-min',
      describedBy: mark ? unit.id : '',
    });
    config.report?.(reason);
  }

  const change = (): NumberInputChange => ({
    value: delivered(),
    reason: reason || null,
    text: field.value,
  });

  /** Takes a number as the content. */
  function hold(number: string | null): void {
    plain = number;
    text = number === null ? '' : written(number);
    check();
  }

  /** A value of the application. */
  function set(value: unknown): void {
    const empty = value === null || value === undefined || value === '';
    const read = empty ? null : plainOf(value);
    // The same number written back, such as 72 for "72,0", changes nothing that is being typed.
    if (read !== null && plain !== null && compare(read, plain) === 0) return;
    report.forget();
    if (empty || read !== null) return hold(read);
    plain = null;
    text = String(value);
    reason = 'unreadable';
  }

  const sync = createSync(set, delivered);

  const entry = createEntry(container, field, {
    focus() {
      // After the browser has placed the cursor, which it does once the field has the focus.
      setTimeout(() => {
        const before = field.value;
        if (!entry.isInside() || before === text) return;
        // The separators of thousands leave while typing, and the cursor stays between the digits.
        const { group } = regionOf(config.locale);
        const at = (index: number | null) => before.slice(0, index!).split(group).join('').length;
        const start = at(field.selectionStart);
        const end = at(field.selectionEnd);
        field.value = text;
        field.setSelectionRange(start, end);
      });
    },
    leave() {
      // "07" and "12," are written as the numbers they are.
      if (plain !== null && !smallest()) text = written(plain);
      report.commit();
      paint();
    },
    reset() {
      sync.write(sync.initial() ?? '');
      paint();
      report.change(change());
      report.commit();
    },
  });

  /** Reads a paste as a whole number, which replaces the content. */
  function take(pasted: string): void {
    const currency = money();
    const marks = [currency?.symbol, config.currency, config.unit].filter(Boolean) as string[];
    const read = readPasted(pasted, regionOf(config.locale), thousands(), marks);
    if ('reason' in read || (read.plain.startsWith('-') && !negatives())) {
      plain = null;
      text = pasted;
      reason = 'reason' in read ? read.reason : 'unreadable';
      return;
    }
    // More places than allowed are kept and reported, never rounded.
    hold(read.plain);
    if (reason === 'too-precise') text = local(read.plain, regionOf(config.locale).decimal);
  }

  /** What was typed at one place of the text, or erased from it. */
  function typed({ inputType, data }: InputEvent): number {
    // What was pasted or received and could not be read is only erased, or typed over as in an
    // empty field. What was typed by hand is edited where it is.
    const lost = !!inputType && unread() && text !== typedText;
    const old = lost ? '' : text;
    const value = lost ? (data ?? '') : field.value;
    let caret = lost ? value.length : field.selectionStart!;
    let start = 0;
    let end = old.length - (value.length - caret);
    if (end < 0 || old.slice(end) !== value.slice(caret)) {
      end = old.length;
      caret = value.length;
    }
    while (start < end && start < caret && old[start] === value[start]) start++;
    let added = value.slice(start, caret);
    // A paste, or a whole value written by an extra of the application.
    if (!inputType || added.length > 1) {
      take(value);
      return text.length;
    }
    const { decimal } = regionOf(config.locale);
    if (added === '\u2212') added = '-';
    // The same length as the text, so a place in one is the same place in the other.
    const raw = old === typedText ? typedRaw : old;
    const next = raw.slice(0, start) + added + raw.slice(end);
    const allowed = places();
    const shown = readTyped(next, decimal, allowed);
    const [, after = '', more] = next.split(decimal);
    // After the separator of the region, what is beyond the places is refused. Only what adds is:
    // erasing and fixing a saved number stay possible.
    const fits =
      new RegExp(`^${negatives() ? '-?' : ''}[\\d.,${decimal}]*$`).test(next) &&
      (shown !== next ||
        (more === undefined && (allowed === undefined || after.length <= allowed)));
    if (added && !fits) return lost ? text.length : end;
    typedRaw = next;
    typedText = text = shown ?? next;
    if (shown === null) {
      plain = null;
      reason = 'ambiguous';
    } else {
      plain = plainOfTyped(text, decimal);
      check();
    }
    // Only the minus and the separator are not yet a number, and nothing is empty.
    if (!text) reason = '';
    return inputType === 'deleteContentForward' && !added ? start : start + added.length;
  }

  /** The digits enter at the end, and the separator stays in its place. */
  function shiftedEntry({ inputType, data }: InputEvent): void {
    const value = field.value;
    // An extra of the application writes a whole number, and so does a paste.
    if (!inputType) return take(value);
    if (data && (/From/.test(inputType) || (data.length > 1 && /[.,]/.test(data)))) {
      return take(data);
    }
    // The other event of a composition brings nothing new.
    if (value === text) return;
    const minus = negatives() && /[-\u2212]/.test(data ?? '');
    // What is not a digit or a minus changes nothing, even over a selection.
    if (data && !minus && !/\d/.test(data)) return;
    const places = shiftedPlaces();
    // Digits of another number of places would be read as another number.
    const lost = unread() || (plain !== null && placesOf(plain) > places);
    const kept = lost ? (data ?? '') : value;
    // A minus typed over everything stays one, and typed again takes it back.
    const negative = minus
      ? lost || value === data || !text.startsWith('-')
      : (negatives() || text.startsWith('-')) && kept.includes('-');
    const digits = kept.replace(/\D/g, '');
    const zero = !/[1-9]/.test(digits);
    // The minus may come before the first digit that counts.
    if (negative && data && zero) {
      plain = null;
      text = '-';
      return check();
    }
    // Erasing down to zero leaves the field empty.
    if (!digits || (inputType !== 'insertText' && value.length < text.length && zero)) {
      return hold(null);
    }
    hold(shifted(digits, places, negative));
  }

  /** Adds the step of the arrows, staying inside the limits. */
  function step(direction: number): void {
    const size = limit(config.step)!;
    const min = limit(config.min);
    const max = limit(config.max);
    let next = plain === null ? '0' : add(plain, direction > 0 ? size : negate(size));
    if (min !== null && compare(next, min) < 0) next = min;
    if (max !== null && compare(next, max) > 0) next = max;
    if (next.startsWith('-') && !negatives()) next = '0';
    sync.edited();
    hold(next);
    paint();
    field.setSelectionRange(field.value.length, field.value.length);
    report.change(change());
  }

  const removed = new AbortController();
  const listening = { signal: removed.signal };
  field.addEventListener(
    'input',
    (event) => {
      if ((event as InputEvent).isComposing) return;
      sync.edited();
      const before = JSON.stringify([plain, text, reason]);
      let caret: number | undefined;
      // The clear button and a picker of the application give a whole value.
      if (!field.value) hold(null);
      else if (smallest()) shiftedEntry(browserEvent(event) as InputEvent);
      else caret = typed(browserEvent(event) as InputEvent);
      field.value = text;
      field.setSelectionRange(caret ?? text.length, caret ?? text.length);
      paint();
      if (JSON.stringify([plain, text, reason]) === before) return;
      report.change(change());
      if (isFinished(event, field)) report.commit();
    },
    listening,
  );
  field.addEventListener(
    'compositionend',
    ({ data }) =>
      field.dispatchEvent(
        new InputEvent('input', { inputType: 'insertCompositionText', data: data }),
      ),
    listening,
  );
  field.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Enter') report.commit();
      const direction = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
      const modified = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
      if (!direction || modified || !limit(config.step) || unread()) return;
      if (field.disabled || field.readOnly) return;
      event.preventDefault();
      step(direction);
    },
    listening,
  );

  /** The options that change how a number is written. */
  const appearance = () =>
    `${config.locale} ${config.currency} ${config.decimals} ${config.thousands} ${config.fromSmallest}`;

  return {
    write(value: unknown): void {
      sync.write(value ?? '');
      paint();
    },
    update(next: NumberConfig): void {
      const before = appearance();
      config = next;
      field.placeholder = next.placeholder ?? '';
      field.inputMode = negatives() ? 'text' : places() === 0 ? 'numeric' : 'decimal';
      // The number stays the same in another region, and only its appearance changes.
      if (before !== appearance() && plain !== null) text = written(plain);
      sync.update(next.value);
      if (!unread()) check();
      paint();
    },
    destroy(): void {
      removed.abort();
      entry.destroy();
      unit.remove();
    },
  };
}

export interface NumberInputLink {
  controller?: ReturnType<typeof createNumberInput>;
}

// The component reaches its controller through these: some targets lose the type of the link.
export function mountNumberInput(
  link: NumberInputLink,
  container: HTMLElement,
  field: HTMLInputElement,
): void {
  link.controller = createNumberInput(container, field);
}

export function updateNumberInput(link: NumberInputLink, config: NumberConfig): void {
  link.controller?.update(config);
}

export function unmountNumberInput(link: NumberInputLink): void {
  link.controller?.destroy();
  link.controller = undefined;
}
