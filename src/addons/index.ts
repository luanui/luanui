// Extras of the input. Each one is separate, so an application only receives the ones it imports.
import { parseDate } from '../core/calendar-date';
import { fieldAt, parseFormat } from '../core/format';
import { languageOf } from '../core/language';
import type { Picker, PickerState } from '../core/picker';
import type { Style } from '../core/style';
import { button, element, sided, toIso, today, utcDate } from '../pickers/dom';

export interface ClearButtonOptions {
  /** Replaces the built-in text of the language. */
  label?: string;
}

const clearLabels = { en: 'Clear date', pt: 'Limpar data', es: 'Borrar fecha' };
const clearTimeLabels = { en: 'Clear time', pt: 'Limpar horário', es: 'Borrar hora' };

export function clearButton(options: ClearButtonOptions = {}): Picker {
  return {
    type: 'clear',
    config: options,
    attach({ field, select }) {
      // The sign is read by nobody: the theme draws it, to be centred in any font.
      const cross = element('span', { class: 'lu-date-input__cross', 'aria-hidden': 'true' }, '×');
      const clear = button('lu-date-input__clear', '', cross);
      // The focus stays in the field.
      clear.addEventListener('mousedown', (event) => event.preventDefault());
      clear.addEventListener('click', () => {
        select('');
        field.focus();
      });
      field.after(clear);
      return {
        update(state, config) {
          const { label } = config as ClearButtonOptions;
          // Only a field with a date has a year in its format.
          const built =
            state.clearLabels || (state.format.includes('y') ? clearLabels : clearTimeLabels);
          const name = label || built[languageOf(state.locale)];
          clear.setAttribute('aria-label', sided(name, state.side));
          clear.hidden = !state.filled || state.disabled || state.readOnly;
        },
        destroy: () => clear.remove(),
      };
    },
  };
}

export interface PartStyle {
  /** CSS classes added to the ones of the library. */
  class?: string;
  /** CSS declarations, as text or as an object such as `{ borderRadius: 8 }`. */
  style?: Style;
}

/** A declaration in text, where quotes and parentheses may hold a `;`. */
const DECLARATION = /([-\w]+)\s*:\s*((?:"[^"]*"|'[^']*'|\((?:[^()]|\([^()]*\))*\)|[^;"'()])+)/g;

function declare(part: HTMLElement, style: Style): void {
  const declarations =
    typeof style === 'string'
      ? Object.fromEntries(
          Array.from(style.matchAll(DECLARATION), ([, name, value]) => [name, value]),
        )
      : style;
  for (const [key, value] of Object.entries(declarations)) {
    const name = key.startsWith('--') ? key : key.replace(/[A-Z]/g, '-$&').toLowerCase();
    const important = /\s*!\s*important\s*$/i;
    const priority = important.test(String(value)) ? 'important' : '';
    part.style.setProperty(name, String(value).replace(important, '').trim(), priority);
    // The browser refuses a number without a unit where a length is expected.
    if (typeof value === 'number' && !part.style.getPropertyValue(name)) {
      part.style.setProperty(name, `${value}px`);
    }
  }
}

function withdraw(part: HTMLElement, style: Style): void {
  const probe = document.createElement('div');
  declare(probe, style);
  Array.from(probe.style).forEach((name) => part.style.removeProperty(name));
}

/**
 * Classes and declarations for any visible part of one input, by the name of its class, such as
 * `lu-date-input__button` or `lu-calendar__day`. Parts drawn later receive them too.
 */
export function partStyles(parts: Record<string, PartStyle>): Picker {
  return {
    type: 'parts',
    config: parts,
    attach({ container }) {
      // The two sides of a period share the component, which also holds what is between them.
      // Angular has not written the classes of the component yet, only the ones of its sides.
      const side = container.classList.contains('lu-date-range__side');
      const root = side ? container.parentElement! : container;
      let wanted: Record<string, PartStyle> = {};

      const each = (act: (part: HTMLElement, own: PartStyle, classes: string[]) => void) => {
        for (const [name, own] of Object.entries(wanted)) {
          const found = Array.from(root.querySelectorAll<HTMLElement>(`.${name}`));
          if (root.classList.contains(name)) found.push(root);
          const classes = own.class?.split(/\s+/).filter(Boolean) || [];
          found.forEach((part) => act(part, own, classes));
        }
      };
      const add = () =>
        each((part, { style }, classes) => {
          // Adding a class that is there would be noticed as one more change.
          for (const name of classes) if (!part.classList.contains(name)) part.classList.add(name);
          if (style) declare(part, style);
        });
      // Only what is drawn again, or has its classes written again, needs them again.
      const observer = new MutationObserver(add);
      observer.observe(root, { subtree: true, childList: true, attributeFilter: ['class'] });

      return {
        update(_, config) {
          each((part, { style }, classes) => {
            part.classList.remove(...classes);
            if (style) withdraw(part, style);
          });
          wanted = config as Record<string, PartStyle>;
          add();
        },
        destroy() {
          observer.disconnect();
          each((part, { style }, classes) => {
            part.classList.remove(...classes);
            if (style) withdraw(part, style);
          });
        },
      };
    },
  };
}

function move(date: string, part: string, amount: number): string {
  const { year, month, day } = parseDate(date)!;
  if (part === 'd') return toIso(utcDate(year, month, day + amount));
  const target = utcDate(
    year + (part === 'y' ? amount : 0),
    month + (part === 'M' ? amount : 0),
    1,
  );
  const last = utcDate(target.getUTCFullYear(), target.getUTCMonth() + 2, 0).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return toIso(target);
}

/** The up and down arrows change the day, month or year under the cursor. */
export function arrowKeys(): Picker {
  return {
    type: 'arrows',
    attach({ field, select }) {
      let state: PickerState;
      /** The date under the cursor moved, or today in an empty field. */
      const moveDay = (value: string, _: string, caret: number, amount: number) => {
        if (!value) return today('local');
        // Only the places of the fields matter here, so any rule of the century will do.
        const fields = parseFormat(state.format, Number);
        return move(value, fieldAt(field.value, fields, caret).kind, amount);
      };
      const onKey = (event: KeyboardEvent) => {
        const amount = { ArrowUp: 1, ArrowDown: -1 }[event.key];
        const modified = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
        if (!amount || modified || event.defaultPrevented) return;
        if (state.disabled || state.readOnly || (field.value && !state.value)) return;
        event.preventDefault();
        const caret = field.selectionStart || 0;
        const step = state.time?.move || state.move || moveDay;
        let next = state.value;
        // What is unavailable is passed over, up to a whole day of minutes. A limit stops.
        for (let tries = 0; ; tries++) {
          next = step(next, field.value, caret, amount);
          if (!next || tries > 1440) return;
          try {
            const reason = state.check(next);
            if (!reason) break;
            if (reason !== 'unavailable') return;
          } catch {
            // The input judges what it receives, and reports a rule that fails.
            break;
          }
        }
        select(next, true);
        field.setSelectionRange(caret, caret);
      };
      field.addEventListener('keydown', onKey);
      return {
        update: (next) => void (state = next),
        destroy: () => field.removeEventListener('keydown', onKey),
      };
    },
  };
}
