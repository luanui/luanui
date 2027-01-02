import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { formText, valueKey } from '../core/codec';
import { forgetSent, isLate, noteSent } from '../core/echo';
import { editText } from '../core/edit';
import {
  browserEvent,
  dateOf,
  focusMoved,
  noteChange,
  noteShown,
  followFocus,
  holdComposition,
  hasLeft,
  isFilled,
  erasesForward,
  followReset,
  isFinished,
  isOn,
  showReason,
  stopFollowing,
  takeChange,
  keepSelection,
} from '../core/field';
import { detachAddons, formatDate, syncAddons } from '../core/picker';
import { isRuleReason } from '../core/reading';
import { applyStyle, joinClasses } from '../core/style';
import {
  checkTime,
  deliverTime,
  moveTime,
  parseTime,
  parseTimeFormat,
  partsOfTime,
  readTime,
  receiveTime,
  regionalTimeFormat,
  timeMessages,
  timeText,
  wholeTime,
  writeTime,
} from '../core/time-of-day';
import type { TimeRules } from '../core/time-of-day';
import type { Link } from '../core/field';
import type { Messages } from '../core/messages';
import type { Reason } from '../core/reading';
import type { FormatContext } from '../core/codec';
import type { AddonsLink, PickerState } from '../core/picker';
import type { DateInputChange } from '../date-input/types';
import type { TimeInputProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-time-input',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function TimeInput(props: TimeInputProps) {
  const container = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    text: '',
    reason: '',
    submitted: '',
    // Times are kept as `HH:mm:ss`. See the Date Input for how the two are used.
    received: '',
    known: '',
    typing: false,
    sent: '',
    link: {} as Link,
    addonsLink: {} as AddonsLink,
    focused: false,
    // A server has another language and region, so what comes from them waits for the page.
    ready: false,
    get hint(): string {
      return state.ready || props.format || props.locale ? state.pattern : '';
    },
    get pattern(): string {
      return props.format || regionalTimeFormat(props.locale);
    },
    get withSeconds(): boolean {
      return state.pattern.includes('ss');
    },
    get rules(): TimeRules {
      return {
        min: props.min,
        max: props.max,
        step: Number(props.step) || 0,
        isUnavailable: props.isUnavailable,
      };
    },
    // For the formats of the application.
    get formatting(): FormatContext {
      return { format: state.pattern, locale: props.locale };
    },
    get texts(): Messages {
      return { ...timeMessages(props.locale), ...props.messages };
    },
    get keyboard(): 'text' | 'numeric' {
      // The half of the day needs letters.
      return state.hint.includes('a') ? 'text' : 'numeric';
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
      return joinClasses('lu-date-input lu-time-input', props.rootClass);
    },
    get fieldClasses(): string {
      return joinClasses('lu-date-input__field', props.fieldClass);
    },
    get shown(): string {
      if (!state.hint) return '';
      const show = !state.focused && !state.reason && state.known && props.displayFormat;
      if (!show) return state.text;
      try {
        const parts = partsOfTime(state.known);
        return formatDate(parts, props.displayFormat!, props.locale, state.formatting);
      } catch (error) {
        if (props.onError) props.onError(error);
        return state.text;
      }
    },
    refreshExtras() {
      const limits = state.rules;
      const fields = parseTimeFormat(state.pattern);
      const situation: PickerState = {
        value: dateOf(state.link),
        filled: isFilled(state.link),
        format: state.pattern,
        locale: props.locale,
        disabled: state.isDisabled,
        readOnly: state.isReadOnly,
        check: (value: string) => checkTime(value, limits),
        move: (value: string, text: string, caret: number, amount: number) =>
          moveTime(value, text, fields, caret, amount, limits.step || 0),
      };
      syncAddons(state.addonsLink, props.addons, container, field, situation);
    },
    /** Reads what the user has written and tells the application. */
    /** `kept` is the initial value given back by a reset, with seconds the field may not show. */
    take(input: HTMLInputElement, written: string, kept: string) {
      const format = kept ? 'HH:mm:ss' : state.pattern;
      const reading = readTime(kept || written, parseTimeFormat(format), {});
      let problem: Reason | null = 'failed';
      let output: unknown = null;
      try {
        // The rules are asked here, where a function of the application that fails is caught.
        problem = reading.time ? checkTime(reading.time, state.rules) : reading.reason;
        output = deliverTime(problem ? null : reading.value, state.withSeconds, props.outputFormat);
      } catch (error) {
        problem = 'failed';
        if (props.onError) props.onError(error);
      }
      const time = problem ? '' : reading.time;
      showReason(input, problem || '', state.texts, props.locale);
      // Before the state, because some targets react to each change at once.
      noteShown(state.link, reading.time, written);
      state.text = written;
      state.reason = problem || '';
      state.submitted = formText(output, time && timeText(time, state.withSeconds));
      state.known = time;
      state.sent = valueKey(output);
      noteSent(state.link, output, props.value);
      state.typing = true;
      const change = { value: output, reason: problem, text: written };
      noteChange(state.link, change);
      if (props.onValueChange) props.onValueChange(change);
    },
    handleInput(event: Event) {
      const input = event.target as HTMLInputElement;
      const fields = parseTimeFormat(state.pattern);
      const caret = input.selectionStart || 0;
      const forward = erasesForward(event);
      // A pasted time may start as the one it replaces, and then looks like one character typed.
      const { data, inputType } = browserEvent(event) as InputEvent;
      const pasted = data?.length !== 1 && inputType?.[0] !== 'd';
      const edit = editText(state.text, input.value, caret, fields, forward, wholeTime, pasted);
      const { reset } = browserEvent(event) as Event & { reset?: boolean };
      const kept = reset ? input.value : '';
      // A picker and a reset put a whole time, whose seconds the field may not show.
      const whole = !inputType && parseTime(input.value);
      const changed = whole ? whole !== state.known : edit.text !== state.text;
      input.value = changed ? edit.text : state.shown;
      input.setSelectionRange(edit.caret, edit.caret);
      if (changed) {
        state.take(input, edit.text, kept);
        if (isFinished(event, input)) state.handleCommit();
        // Not every target tells the extras about what was typed.
        state.refreshExtras();
      }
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
      initial = receiveTime(props.value, props.valueFormat);
    } catch {
      // Already reported when the value was received.
    }
    followReset(state.link, field, initial === '?' ? '' : initial);
    showReason(field, state.reason, state.texts, props.locale);
    applyStyle(container, props.rootStyle);
    applyStyle(field, props.fieldStyle);
    followFocus(container, field);
    holdComposition(container);
    state.refreshExtras();
    if (props.fieldRef) props.fieldRef(field);
    // After the framework has put the input on the page.
    if (isOn(props.autoFocus)) setTimeout(() => field?.focus());
  });

  onUnMount(() => {
    if (props.fieldRef) props.fieldRef(null);
    detachAddons(state.addonsLink);
    stopFollowing(state.link);
  });

  onUpdate(() => {
    let incoming = '';
    try {
      // The application giving back what it has just received changes nothing.
      const echo = !!state.sent && valueKey(props.value) === state.sent;
      incoming = echo ? state.known : receiveTime(props.value, props.valueFormat);
    } catch (error) {
      incoming = '?';
      // Once, as for the rules below: a format written in the markup is new at each update.
      if (props.onError && state.received !== '?') props.onError(error);
    }
    const late = isLate(state.link, props.value, state.known, container);
    const isNew = !late && incoming !== state.received && incoming !== state.known;
    const current = isNew ? incoming : state.known;
    const fields = parseTimeFormat(state.pattern);
    if (isNew || current) {
      const time = current === '?' ? '' : current;
      let problem: Reason | null;
      let output: unknown = null;
      // A rule written in the markup is new at each update. Telling its failure again would never
      // end, when the application draws again because of it.
      const quiet = state.reason === 'failed' && current === state.known;
      try {
        problem = time ? checkTime(time, state.rules) : current ? 'unreadable' : null;
        output = deliverTime(problem ? null : time, state.withSeconds, props.outputFormat);
      } catch (error) {
        problem = 'failed';
        if (props.onError && !quiet) props.onError(error);
      }
      // Kept in a variable, because React would still give the previous text here
      const written = time ? writeTime(time, fields) : '';
      state.text = written;
      noteShown(state.link, time, written);
      state.reason = problem || '';
      state.submitted = formText(output, problem || !time ? '' : timeText(time, state.withSeconds));
      showReason(field, problem || '', state.texts, props.locale);
    } else {
      showReason(field, state.reason, state.texts, props.locale);
    }
    state.received = incoming;
    state.known = current;
    if (isNew) {
      // A value of the application leaves nothing of the user to report.
      state.sent = '';
      noteChange(state.link, undefined);
    } else if (!current && (isRuleReason(state.reason) || state.reason === 'failed') && field) {
      // What the user wrote was refused by a rule, which may have changed or answer now.
      let same;
      try {
        const reading = readTime(state.text, fields, state.rules);
        // A format that fails would fail again, without end for one written in the markup.
        deliverTime(reading.value, state.withSeconds, props.outputFormat);
        same = reading.reason == state.reason;
      } catch {
        // Told when it was typed, and not again.
        same = true;
      }
      if (!same) {
        state.take(field, state.text, '');
        state.handleCommit();
      }
    }
    state.refreshExtras();
  }, [
    props.value,
    props.valueFormat,
    props.outputFormat,
    props.format,
    props.locale,
    props.min,
    props.max,
    props.step,
    props.isUnavailable,
    props.messages,
  ]);

  onUpdate(() => {
    applyStyle(container, props.rootStyle);
    applyStyle(field, props.fieldStyle);
  }, [props.rootStyle, props.fieldStyle]);

  onUpdate(() => {
    state.refreshExtras();
  }, [
    state.known,
    state.reason,
    state.text,
    props.addons,
    props.format,
    props.locale,
    props.min,
    props.max,
    props.step,
    props.disabled,
    props.readOnly,
    props.isUnavailable,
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
        inputMode={state.keyboard}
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
