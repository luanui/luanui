import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { parseDate } from '../core/calendar-date';
import { decode, encode, formText, valueKey } from '../core/codec';
import { forgetSent, isLate, noteSent } from '../core/echo';
import { editText, isoDate } from '../core/edit';
import {
  browserEvent,
  dateOf,
  focusMoved,
  noteChange,
  noteShown,
  followFocus,
  holdComposition,
  hasLeft,
  erasesForward,
  followReset,
  isFilled,
  isFinished,
  isOn,
  momentOf,
  showReason,
  stopFollowing,
  takeChange,
  keepSelection,
} from '../core/field';
import { parseFormat, regionalFormat, writeText, yearLimits } from '../core/format';
import { detachAddons, detachPicker, formatDate, syncAddons, syncPicker } from '../core/picker';
import { applyRules, isRuleReason, readText, readValue } from '../core/reading';
import { applyStyle, joinClasses } from '../core/style';
import type { Link } from '../core/field';
import type { FormatContext } from '../core/codec';
import type { AddonsLink, PickerLink, PickerState } from '../core/picker';
import type { Reading, Reason, Rules } from '../core/reading';
import type { DateInputChange, DateInputProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-date-input',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function DateInput(props: DateInputProps) {
  const container = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    text: '',
    reason: '',
    submitted: '',
    // Last option received, and last value exchanged in either direction. Together they tell a new
    // value from the application apart from the one the user has just typed.
    received: '',
    known: '',
    typing: false,
    // The last output delivered, which the application may give back as its value.
    sent: '',
    link: {} as Link,
    pickerLink: {} as PickerLink,
    addonsLink: {} as AddonsLink,
    focused: false,
    // A server has another language and region, so what comes from them waits for the page.
    ready: false,
    get hint(): string {
      return state.ready || props.format || props.locale ? state.pattern : '';
    },
    get pattern(): string {
      return props.format || regionalFormat(props.locale);
    },
    get rules(): Rules {
      return {
        min: props.min,
        max: props.max,
        isUnavailable: props.isUnavailable,
        unavailableWeekdays: props.unavailableWeekdays,
        resolveYear: props.resolveYear,
      };
    },
    // For the formats of the application.
    get formatting(): FormatContext {
      return { format: state.pattern, locale: props.locale };
    },
    get isDisabled(): boolean {
      return isOn(props.disabled);
    },
    get isReadOnly(): boolean {
      return isOn(props.readOnly);
    },
    get isRequired(): boolean {
      return isOn(props.required);
    },
    get isWrong(): boolean {
      const unfinished = state.typing && state.reason === 'incomplete';
      return isOn(props.invalid) || (!!state.reason && !unfinished);
    },
    get rootClasses(): string {
      return joinClasses('lu-date-input', props.rootClass);
    },
    get fieldClasses(): string {
      return joinClasses('lu-date-input__field', props.fieldClass);
    },
    get shown(): string {
      if (!state.hint) return '';
      const date = !state.focused && !state.reason && parseDate(state.known);
      if (!date || !props.displayFormat) return state.text;
      try {
        return formatDate(date, props.displayFormat, props.locale, state.formatting);
      } catch (error) {
        if (props.onError) props.onError(error);
        return state.text;
      }
    },
    refreshPicker() {
      const limits = state.rules;
      const span = yearLimits(
        parseFormat(state.pattern, props.resolveYear),
        (date) => applyRules(date, limits).reason,
        props.min,
        props.max,
      );
      const situation: PickerState = {
        value: dateOf(state.link),
        filled: isFilled(state.link),
        format: state.pattern,
        locale: props.locale,
        disabled: state.isDisabled,
        readOnly: state.isReadOnly,
        ...span,
        onOpen: () => {
          if (props.onOpen) props.onOpen();
        },
        onClose: () => {
          if (props.onClose) props.onClose();
        },
      };
      syncPicker(state.pickerLink, props.picker, container, field, situation);
      syncAddons(state.addonsLink, props.addons, container, field, situation);
    },
    /** Reads what the user has written and tells the application. */
    take(input: HTMLInputElement, written: string) {
      const fields = parseFormat(state.pattern, props.resolveYear);
      let reading: Reading | undefined;
      // Kept when a function of the application fails.
      let problem: Reason | null = 'failed';
      let output: unknown = null;
      // The date as typed, also when refused, to be written again if the format changes.
      let draft = '';
      try {
        draft = readText(written, fields, { resolveYear: props.resolveYear }).value || '';
        reading = readText(written, fields, state.rules);
        output = encode(
          reading.value || '',
          props.outputFormat,
          props.outputZone,
          state.formatting,
        );
        problem = reading.reason;
      } catch (error) {
        if (props.onError) props.onError(error);
      }
      const iso = problem ? '' : reading!.value || '';
      showReason(input, problem || '', props.messages, props.locale);
      // Before the state, because some targets react to each change at once.
      noteShown(state.link, iso, written, draft);
      state.text = written;
      state.reason = problem || '';
      state.submitted = formText(output, iso);
      state.known = iso;
      state.sent = valueKey(output);
      noteSent(state.link, output, props.value);
      state.typing = true;
      const change = { value: output, reason: problem, text: written };
      noteChange(state.link, change);
      if (props.onValueChange) props.onValueChange(change);
    },
    handleInput(event: Event) {
      const input = event.target as HTMLInputElement;
      const fields = parseFormat(state.pattern, props.resolveYear);
      const caret = input.selectionStart || 0;
      const forward = erasesForward(event);
      const edit = editText(state.text, input.value, caret, fields, forward, isoDate);
      // A year of two digits writes dates of two centuries alike.
      const other = !!parseDate(input.value) && input.value !== state.known;
      const changed = other || edit.text !== state.text;
      // Without a change, as after a reset, the field may still have to show the display format.
      input.value = changed ? edit.text : state.shown;
      input.setSelectionRange(edit.caret, edit.caret);
      if (changed) state.take(input, edit.text);
      // Also without a change, as when the date just typed is chosen in the picker.
      if (isFinished(event, input)) state.handleCommit();
      // Not every target tells the picker and the extras about what was typed.
      state.refreshPicker();
    },
    handleFocus(event: FocusEvent) {
      // The typing format is back before the user can change anything.
      if (!state.focused) {
        const target = event.target as HTMLInputElement;
        keepSelection(target, () => (target.value = state.text));
      }
      state.focused = true;
      if (focusMoved(state.link, true) && props.onFocus) props.onFocus(browserEvent(event));
    },
    handleCommit() {
      // Called here, not in a helper, so that Angular sees an event.
      const change = takeChange(state.link) as DateInputChange | undefined;
      if (change && props.onChange) props.onChange(change);
    },
    handleKey(event: KeyboardEvent) {
      if (event.key !== 'Enter') return;
      state.handleCommit();
      forgetSent(state.link);
    },
    handleBlur(event: FocusEvent) {
      if (!hasLeft(container, event.relatedTarget) || !focusMoved(state.link, false)) return;
      state.typing = false;
      state.focused = false;
      state.handleCommit();
      if (props.onBlur) props.onBlur(browserEvent(event));
    },
  });

  onMount(() => {
    state.ready = true;
    // A reset gives the initial value back as standard text, which the input accepts like a paste.
    let initial = '';
    try {
      initial = decode(props.value, props.valueFormat, props.valueZone, state.formatting);
    } catch {
      // Already reported when the value was received.
    }
    followReset(state.link, field, parseDate(initial) ? initial : '');
    showReason(field, state.reason, props.messages, props.locale);
    applyStyle(container, props.rootStyle);
    applyStyle(field, props.fieldStyle);
    followFocus(container, field);
    holdComposition(container);
    state.refreshPicker();
    if (props.fieldRef) props.fieldRef(field);
    // After the framework has put the input on the page.
    if (isOn(props.autoFocus)) setTimeout(() => field?.focus());
  });

  onUnMount(() => {
    if (props.fieldRef) props.fieldRef(null);
    detachAddons(state.addonsLink);
    stopFollowing(state.link);
    detachPicker(state.pickerLink);
  });

  onUpdate(() => {
    let incoming = '';
    try {
      // The application giving back what it has just received changes nothing.
      const late = isLate(state.link, props.value, state.known, container);
      const echo = late || (!!state.sent && valueKey(props.value) === state.sent);
      incoming = echo
        ? state.known
        : decode(props.value, props.valueFormat, props.valueZone, state.formatting);
    } catch (error) {
      incoming = '?';
      // Once: a format written in the markup is new at each update.
      if (props.onError && state.received !== '?') props.onError(error);
    }
    const isNew = incoming !== state.received && incoming !== state.known;
    const current = isNew ? incoming : state.known;
    const fields = parseFormat(state.pattern, props.resolveYear);
    if (isNew || current) {
      const date = parseDate(current);
      let value = '';
      let problem: Reason | null = 'failed';
      let output: unknown = null;
      // A rule written in the markup is new at each update. Telling its failure again would never
      // end, when the application draws again because of it.
      const quiet = state.reason === 'failed' && current === state.known;
      try {
        const reading = readValue(current, state.rules);
        output = encode(
          reading.value || '',
          props.outputFormat,
          props.outputZone,
          state.formatting,
        );
        problem = reading.reason;
        if (!problem) value = reading.value || '';
      } catch (error) {
        if (props.onError && !quiet) props.onError(error);
      }
      const written = date ? writeText(date, fields) : '';
      state.text = written;
      state.reason = problem || '';
      state.submitted = formText(output, value);
      noteShown(state.link, value, written);
      showReason(field, problem || '', props.messages, props.locale);
    } else {
      showReason(field, state.reason, props.messages, props.locale);
    }
    state.received = incoming;
    state.known = current;
    if (isNew) {
      // A value of the application leaves nothing of the user to report.
      state.sent = '';
      noteChange(state.link, undefined);
    } else if (!current && (state.reason === 'failed' || isRuleReason(state.reason)) && field) {
      // What the user wrote was refused by a rule, which may have changed, also with the format.
      // Without the rule of the century, there is no date to write again.
      const typed = parseDate(momentOf(state.link) || '');
      const rewritten = typed ? writeText(typed, fields) : state.text;
      let now: Reason | null = 'failed';
      try {
        const reading = readText(rewritten, fields, state.rules);
        encode(reading.value || '', props.outputFormat, props.outputZone, state.formatting);
        now = reading.reason;
      } catch {
        // Reported when the text is taken.
      }
      if (now !== state.reason) {
        state.take(field, rewritten);
        state.handleCommit();
      } else state.text = rewritten;
    }
    state.refreshPicker();
  }, [
    props.value,
    props.valueFormat,
    props.valueZone,
    props.outputFormat,
    props.outputZone,
    props.format,
    props.locale,
    props.min,
    props.max,
    props.unavailableWeekdays,
    props.isUnavailable,
    props.resolveYear,
    props.messages,
  ]);

  onUpdate(() => {
    applyStyle(container, props.rootStyle);
    applyStyle(field, props.fieldStyle);
  }, [props.rootStyle, props.fieldStyle]);

  onUpdate(() => {
    state.refreshPicker();
  }, [
    state.known,
    state.reason,
    state.text,
    props.picker,
    props.addons,
    props.format,
    props.locale,
    props.min,
    props.max,
    props.disabled,
    props.readOnly,
    props.isUnavailable,
    props.unavailableWeekdays,
    props.onOpen,
    props.onClose,
  ]);

  return (
    <div
      ref={container}
      class={state.rootClasses}
      data-size={props.size || 'medium'}
      data-invalid={state.isWrong ? '' : undefined}
      data-disabled={state.isDisabled ? '' : undefined}
      data-readonly={state.isReadOnly ? '' : undefined}
    >
      <input
        class={state.fieldClasses}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        ref={field}
        id={props.inputId}
        value={state.shown}
        placeholder={props.placeholder || state.hint}
        disabled={state.isDisabled}
        readOnly={state.isReadOnly}
        required={state.isRequired}
        aria-invalid={state.isWrong ? 'true' : undefined}
        aria-describedby={props.describedBy}
        onInput={(event) => state.handleInput(event)}
        onKeyDown={(event) => state.handleKey(event)}
        onFocus={(event) => state.handleFocus(event)}
        onBlur={(event) => state.handleBlur(event)}
      />
      <input type="hidden" name={props.name} value={state.submitted} disabled={state.isDisabled} />
    </div>
  );
}
