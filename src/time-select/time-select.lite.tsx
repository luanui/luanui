import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { formText, valueKey } from '../core/codec';
import { forgetSent, isLate, noteSent } from '../core/echo';
import {
  browserEvent,
  dateOf,
  focusMoved,
  noteChange,
  noteShown,
  followFocus,
  hasLeft,
  isFilled,
  followReset,
  isOn,
  showReason,
  stopFollowing,
  takeChange,
  keepSelection,
} from '../core/field';
import { detachAddons, detachPicker, formatDate, syncAddons, syncPicker } from '../core/picker';
import { applyStyle, joinClasses } from '../core/style';
import { listTexts, listTimes, unavailableReason } from '../core/time-list';
import {
  deliverTime,
  parseTime,
  parseTimeFormat,
  partsOfTime,
  readTime,
  receiveTime,
  regionalTimeFormat,
  timeMessages,
  timeText,
  writeTime,
} from '../core/time-of-day';
import { timeList } from '../pickers/time-list';
import type { Link } from '../core/field';
import type { Messages } from '../core/messages';
import type { FormatContext } from '../core/codec';
import type { AddonsLink, PickerLink, PickerState } from '../core/picker';
import type { Reason } from '../core/reading';
import type { DateInputChange } from '../date-input/types';
import type { TimeSelectProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-time-select',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function TimeSelect(props: TimeSelectProps) {
  const container = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    text: '',
    reason: '',
    submitted: '',
    // Times are kept as `HH:mm:ss`. A time not in the list is shown, and kept too.
    received: '',
    known: '',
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
      return props.format || regionalTimeFormat(props.locale);
    },
    get withSeconds(): boolean {
      return state.pattern.includes('ss');
    },
    // For the formats of the application.
    get formatting(): FormatContext {
      return { format: state.pattern, locale: props.locale };
    },
    get texts(): Messages {
      return { ...timeMessages(props.locale), ...props.messages };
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
      return isOn(props.invalid) || !!state.reason;
    },
    get rootClasses(): string {
      return joinClasses('lu-date-input lu-time-select', props.rootClass);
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
    get offered(): string[] {
      return listTimes({
        start: props.start,
        end: props.end,
        step: Number(props.step) || 0,
        times: props.times,
      });
    },
    /** Why a time cannot be chosen, or `null` when it can. Only the value on screen is `told`. */
    refusal(time: string, told?: boolean): Reason | null {
      if (!state.offered.includes(time)) return 'off-interval';
      return unavailableReason(time, props.isUnavailable, (error) => {
        if (told && props.onError) props.onError(error);
      });
    },
    refreshPicker() {
      const fields = parseTimeFormat(state.pattern);
      const texts = listTexts(props.locale);
      // Not through `refusal`, which would make the list again for each of its times.
      const choices = state.offered
        .map((time) => ({
          value: time,
          text: writeTime(time, fields),
          disabled: !!unavailableReason(time, props.isUnavailable),
        }))
        .filter((choice) => !choice.disabled || !isOn(props.hideUnavailable));
      const situation: PickerState = {
        value: dateOf(state.link),
        filled: isFilled(state.link),
        format: state.pattern,
        locale: props.locale,
        disabled: state.isDisabled,
        readOnly: state.isReadOnly,
        check: (value: string) => state.refusal(value),
        list: {
          choices,
          label: props.listLabel || texts.label,
          empty: props.emptyText || texts.empty,
          render: props.renderTime,
        },
        onOpen: () => {
          if (props.onOpen) props.onOpen();
        },
        onClose: () => {
          if (props.onClose) props.onClose();
        },
      };
      syncPicker(state.pickerLink, props.picker || timeList(), container, field, situation);
      syncAddons(state.addonsLink, props.addons, container, field, situation);
    },
    /** Takes the time chosen by the user, or nothing, and tells the application. */
    take(input: HTMLInputElement, time: string, written: string) {
      let problem = time ? state.refusal(time, true) : null;
      let output: unknown = null;
      try {
        output = deliverTime(problem ? null : time, state.withSeconds, props.outputFormat);
      } catch (error) {
        problem = 'failed';
        if (props.onError) props.onError(error);
      }
      const valid = problem ? '' : time;
      showReason(input, problem || '', state.texts, props.locale);
      // Before the state, because some targets react to each change at once.
      noteShown(state.link, time, written);
      state.text = written;
      state.reason = problem || '';
      state.submitted = formText(output, valid && timeText(valid, state.withSeconds));
      state.known = time;
      // A space stands for no value, which the application may write back like any other.
      state.sent = valueKey(output) || ' ';
      noteSent(state.link, output, props.value);
      const change = { value: output, reason: problem, text: written };
      noteChange(state.link, change);
      if (props.onValueChange) props.onValueChange(change);
    },
    /** A picker, the clear button and a form reset put a time in the field. */
    handleInput(event: Event) {
      const input = event.target as HTMLInputElement;
      const fields = parseTimeFormat(state.pattern);
      const raw = input.value;
      // Nothing is typed here. A read-only field would be left out of the validation of the form.
      const { inputType } = browserEvent(event) as InputEvent;
      const time = parseTime(raw) || readTime(raw, fields, {}).time;
      if (inputType || (raw && !time)) {
        input.value = state.text;
        return;
      }
      const written = time ? writeTime(time, fields) : '';
      const same = time === dateOf(state.link);
      input.value = same ? state.shown : written;
      if (same) return;
      state.take(input, time, written);
      state.handleCommit();
      state.refreshPicker();
    },
    handleFocus(event: FocusEvent) {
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
      // The list keeps Enter. With another picker it sends the form, and what comes next is not an echo.
      if (event.key === 'Enter' && props.picker) forgetSent(state.link);
    },
    handleBlur(event: FocusEvent) {
      if (!hasLeft(container, event.relatedTarget) || !focusMoved(state.link, false)) return;
      state.focused = false;
      if (props.onBlur) props.onBlur(browserEvent(event));
    },
  });

  onMount(() => {
    state.ready = true;
    // A reset gives the initial value back as standard text.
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
    state.refreshPicker();
    if (props.fieldRef) props.fieldRef(field);
    // After the framework has put the input on the page.
    if (isOn(props.autoFocus)) setTimeout(() => field?.focus());
  });

  onUnMount(() => {
    if (props.fieldRef) props.fieldRef(null);
    detachAddons(state.addonsLink);
    detachPicker(state.pickerLink);
    stopFollowing(state.link);
  });

  onUpdate(() => {
    let incoming = '';
    try {
      // The application giving back what it has just received changes nothing.
      const late = isLate(state.link, props.value, state.known, container);
      const echo = late || (!!state.sent && (valueKey(props.value) || ' ') === state.sent);
      incoming = echo ? state.known : receiveTime(props.value, props.valueFormat);
    } catch (error) {
      incoming = '?';
      // Once, as for the rules below: a format written in the markup is new at each update.
      if (props.onError && state.received !== '?') props.onError(error);
    }
    const isNew = incoming !== state.received && incoming !== state.known;
    const current = isNew ? incoming : state.known;
    const time = current === '?' ? '' : current;
    // A rule written in the markup is new at each update. Telling its failure again would never
    // end, when the application draws again because of it.
    const quiet = state.reason === 'failed' && current === state.known;
    let problem = current === '?' ? 'unreadable' : time ? state.refusal(time, !quiet) : null;
    let output: unknown = null;
    try {
      output = deliverTime(problem ? null : time, state.withSeconds, props.outputFormat);
    } catch (error) {
      problem = 'failed';
      if (props.onError && !quiet) props.onError(error);
    }
    // Kept in a variable, because React would still give the previous text here
    const written = time ? writeTime(time, parseTimeFormat(state.pattern)) : '';
    state.text = written;
    noteShown(state.link, time, written);
    state.reason = problem || '';
    state.submitted = formText(output, problem || !time ? '' : timeText(time, state.withSeconds));
    showReason(field, problem || '', state.texts, props.locale);
    state.received = incoming;
    state.known = current;
    if (isNew) {
      state.sent = '';
      noteChange(state.link, undefined);
    }
    state.refreshPicker();
  }, [
    props.value,
    props.valueFormat,
    props.outputFormat,
    props.format,
    props.locale,
    props.start,
    props.end,
    props.step,
    props.times,
    props.isUnavailable,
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
    props.start,
    props.end,
    props.step,
    props.times,
    props.disabled,
    props.readOnly,
    props.isUnavailable,
    props.hideUnavailable,
    props.renderTime,
    props.emptyText,
    props.listLabel,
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
        inputMode="none"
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
