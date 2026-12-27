// Extras of the input. Each one is separate, so an application only receives the ones it imports.
import { parseDate } from '../core/calendar-date';
import { parseFormat, splitText } from '../core/format';
import { languageOf } from '../core/language';
import type { Picker, PickerState } from '../core/picker';
import { button, element, toIso, today, utcDate } from '../pickers/dom';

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
          const built = state.format.includes('y') ? clearLabels : clearTimeLabels;
          clear.setAttribute('aria-label', label || built[languageOf(state.locale)]);
          clear.hidden = !state.filled || state.disabled || state.readOnly;
        },
        destroy: () => clear.remove(),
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
      const moveDay = (caret: number, amount: number) => {
        if (!state.value) return today('local');
        const fields = parseFormat(state.format);
        const parts = splitText(field.value, fields);
        let end = 0;
        const index = fields.findIndex((item, at) => {
          end += parts[at].length + item.after.length;
          return caret < end;
        });
        return move(state.value, fields[index < 0 ? 2 : index].kind, amount);
      };
      const onKey = (event: KeyboardEvent) => {
        const amount = { ArrowUp: 1, ArrowDown: -1 }[event.key];
        const modified = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
        if (!amount || modified || event.defaultPrevented) return;
        if (state.disabled || state.readOnly || (field.value && !state.value)) return;
        event.preventDefault();
        const caret = field.selectionStart || 0;
        const move = state.time?.move || state.move;
        const next = move ? move(state.value, field.value, caret, amount) : moveDay(caret, amount);
        if (!next || state.check(next)) return;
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
