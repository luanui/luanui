import {
  onMount,
  onUnMount,
  onUpdate,
  Show,
  useMetadata,
  useRef,
  useStore,
} from '@builder.io/mitosis';
import { formText, valueKey } from '../core/codec';
import {
  checkWall,
  dayOfLimit,
  deliver,
  momentOfText,
  partsOf,
  parseDateTimeFormat,
  readDateTime,
  readMoment,
  receive,
  regionalDateTimeFormat,
  wallOf,
  wholeDateTime,
  writeDateTime,
  zoneName,
} from '../core/date-time';
import { editText } from '../core/edit';
import {
  browserEvent,
  dateOf,
  focusMoved,
  noteChange,
  noteShown,
  followFocus,
  hasLeft,
  isFilled,
  momentOf,
  erasesForward,
  followReset,
  isFinished,
  isOn,
  showReason,
  stopFollowing,
  takeChange,
  keepSelection,
} from '../core/field';
import { detachAddons, detachPicker, formatDate, syncAddons, syncPicker } from '../core/picker';
import { isRuleReason } from '../core/reading';
import { yearLimits } from '../core/format';
import { applyStyle, joinClasses } from '../core/style';
import { draftOf, timePicking } from '../core/time';
import type { FormatContext } from '../core/codec';
import type { DateTimeRules } from '../core/date-time';
import type { Link } from '../core/field';
import type { AddonsLink, PickerLink, PickerState } from '../core/picker';
import type { DateTimeInputChange, DateTimeInputProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-date-time-input',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function DateTimeInput(props: DateTimeInputProps) {
  const container = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    text: '',
    reason: '',
    submitted: '',
    // Moments are kept as ISO text in UTC. See the Date Input for how the two are used.
    received: '',
    known: '',
    typing: false,
    sent: '',
    link: {} as Link,
    pickerLink: {} as PickerLink,
    addonsLink: {} as AddonsLink,
    focused: false,
    get screenZone(): string {
      return props.displayZone || 'local';
    },
    get pattern(): string {
      return props.format || regionalDateTimeFormat(props.locale);
    },
    get rules(): DateTimeRules {
      return {
        zone: state.screenZone,
        min: props.min,
        max: props.max,
        step: Number(props.step) || 0,
        repeatedTime: props.repeatedTime,
        isUnavailable: props.isUnavailable,
        unavailableWeekdays: props.unavailableWeekdays,
        resolveYear: props.resolveYear,
        onError: (error: unknown) => {
          if (props.onError) props.onError(error);
        },
      };
    },
    // For the formats of the application.
    get formatting(): FormatContext {
      return { format: state.pattern, locale: props.locale, displayZone: state.screenZone };
    },
    get zoneShown(): string {
      return zoneName(state.screenZone);
    },
    // Written without a value in a template, it arrives as an empty text.
    get isZoneVisible(): boolean {
      return isOn(props.showZone);
    },
    get keyboard(): 'text' | 'numeric' {
      // The half of the day needs letters.
      return state.pattern.includes('a') ? 'text' : 'numeric';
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
      return joinClasses('lu-date-input lu-date-time-input', props.rootClass);
    },
    get fieldClasses(): string {
      return joinClasses('lu-date-input__field', props.fieldClass);
    },
    get shown(): string {
      const show = !state.focused && !state.reason && state.known && props.displayFormat;
      if (!show) return state.text;
      try {
        const moment = Date.parse(state.known);
        const parts = partsOf(wallOf(moment, state.screenZone));
        const context = { ...state.formatting, moment };
        return formatDate(parts, props.displayFormat!, props.locale, context);
      } catch (error) {
        if (props.onError) props.onError(error);
        return state.text;
      }
    },
    refreshPicker() {
      // A picker only shows as unavailable a time whose check fails.
      const limits = { ...state.rules, onError: undefined };
      const fields = parseDateTimeFormat(state.pattern, props.resolveYear);
      const span = yearLimits(
        fields,
        (value) => checkWall(value, limits),
        dayOfLimit(props.min, limits.zone),
        dayOfLimit(props.max, limits.zone),
      );
      const situation: PickerState = {
        value: dateOf(state.link),
        filled: isFilled(state.link),
        format: state.pattern,
        locale: props.locale,
        disabled: state.isDisabled,
        readOnly: state.isReadOnly,
        ...span,
        time: timePicking(limits.zone, limits.step || 0, fields, () => momentOf(state.link)),
        onOpen: () => {
          if (props.onOpen) props.onOpen();
        },
        onClose: () => {
          state.handleCommit();
          if (props.onClose) props.onClose();
        },
      };
      syncPicker(state.pickerLink, props.picker, container, field, situation);
      syncAddons(state.addonsLink, props.addons, container, field, situation);
    },
    /** Reads what the user has written and tells the application. */
    take(input: HTMLInputElement, written: string, exact: number | null) {
      const fields = parseDateTimeFormat(state.pattern, props.resolveYear);
      const reading =
        exact === null
          ? readDateTime(written, fields, state.rules)
          : readMoment(exact, state.rules);
      let problem = reading.reason;
      let output: unknown = null;
      try {
        output = deliver(reading.moment, props.outputFormat, props.outputZone, state.formatting);
      } catch (error) {
        problem = 'failed';
        if (props.onError) props.onError(error);
      }
      const iso = problem || reading.moment === null ? '' : new Date(reading.moment).toISOString();
      showReason(input, problem || '', props.messages, props.locale);
      const draft =
        reading.moment === null
          ? draftOf(written, fields, props.resolveYear)
          : wallOf(reading.moment, state.screenZone);
      // Before the state, because some targets react to each change at once.
      noteShown(state.link, draft, written, iso);
      state.text = written;
      state.reason = problem || '';
      state.submitted = formText(output, iso && (deliver(reading.moment) as string));
      state.known = iso;
      state.sent = valueKey(output);
      state.typing = true;
      const change = {
        value: output,
        reason: problem,
        text: written,
        zone: zoneName(state.screenZone),
        ambiguous: reading.ambiguous,
      };
      noteChange(state.link, change);
      if (props.onValueChange) props.onValueChange(change);
    },
    handleInput(event: Event) {
      const input = event.target as HTMLInputElement;
      const fields = parseDateTimeFormat(state.pattern, props.resolveYear);
      const caret = input.selectionStart || 0;
      // A moment with its offset, pasted or given back by a reset, is kept exactly.
      const offset = /(Z|[+-]\d\d:?\d\d)\s*$/.test(input.value);
      const exact = offset ? momentOfText(input.value, state.screenZone) : null;
      const whole = wholeDateTime(state.screenZone);
      const edit = editText(state.text, input.value, caret, fields, erasesForward(event), whole);
      const changed = edit.text !== state.text;
      // Without a change, as after a reset, the field may still have to show the display format.
      input.value = changed ? edit.text : state.shown;
      input.setSelectionRange(edit.caret, edit.caret);
      if (changed) {
        state.take(input, edit.text, exact);
        if (isFinished(event, input)) state.handleCommit();
        // Not every target tells the picker and the extras about what was typed.
        state.refreshPicker();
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
      const change = takeChange(state.link) as DateTimeInputChange | undefined;
      if (change && props.onChange) props.onChange(change);
    },
    handleKey(event: KeyboardEvent) {
      if (event.key === 'Enter') state.handleCommit();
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
    // A reset gives the initial value back as ISO text, which the input accepts like a paste.
    let initial = '';
    try {
      initial = receive(props.value, props.valueFormat, props.valueZone, state.formatting);
    } catch {
      // Already reported when the value was received.
    }
    followReset(state.link, field, initial === '?' ? '' : initial);
    showReason(field, state.reason, props.messages, props.locale);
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
      const echo = !!state.sent && valueKey(props.value) === state.sent;
      incoming = echo
        ? state.known
        : receive(props.value, props.valueFormat, props.valueZone, state.formatting);
    } catch (error) {
      incoming = '?';
      if (props.onError) props.onError(error);
    }
    const isNew = incoming !== state.received && incoming !== state.known;
    const current = isNew ? incoming : state.known;
    const fields = parseDateTimeFormat(state.pattern, props.resolveYear);
    if (isNew || current) {
      const moment = current && current !== '?' ? Date.parse(current) : null;
      const reading = moment === null ? null : readMoment(moment, state.rules);
      let problem = current === '?' ? 'unreadable' : reading?.reason || null;
      let output: unknown = null;
      try {
        const passed = problem ? null : moment;
        output = deliver(passed, props.outputFormat, props.outputZone, state.formatting);
      } catch (error) {
        problem = 'failed';
        if (props.onError) props.onError(error);
      }
      const wall = moment === null ? '' : wallOf(moment, state.screenZone);
      // Kept in a variable, because React would still give the previous text here
      const written = wall ? writeDateTime(wall, fields) : '';
      state.text = written;
      noteShown(state.link, wall, written, current);
      state.reason = problem || '';
      state.submitted = formText(
        output,
        problem || moment === null ? '' : (deliver(moment) as string),
      );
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
    } else if (!current && isRuleReason(state.reason) && field) {
      // What the user wrote was refused by a rule, which may have changed.
      const reading = readDateTime(state.text, fields, { ...state.rules, onError: undefined });
      if (reading.reason !== state.reason) {
        state.take(field, state.text, null);
        state.handleCommit();
      }
    }
    state.refreshPicker();
  }, [
    props.value,
    props.valueZone,
    props.outputZone,
    props.displayZone,
    props.format,
    props.locale,
    props.min,
    props.max,
    props.step,
    props.unavailableWeekdays,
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
    props.min,
    props.max,
    props.step,
    props.disabled,
    props.readOnly,
    props.isUnavailable,
    props.unavailableWeekdays,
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
        placeholder={props.placeholder || state.pattern}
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
      <Show when={state.isZoneVisible}>
        <span class="lu-date-input__zone">{state.zoneShown}</span>
      </Show>
      <input type="hidden" name={props.name} value={state.submitted} disabled={state.isDisabled} />
    </div>
  );
}
