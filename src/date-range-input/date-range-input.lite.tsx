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
  regionalDateTimeFormat,
  dayOfLimit,
  checkWall,
  momentOfText,
  wholeDateTime,
  zoneName,
} from '../core/date-time';
import { forgetSent, isLate, noteSent } from '../core/echo';
import { editText, isoDate } from '../core/edit';
import {
  browserEvent,
  focusMoved,
  noteChange,
  followFocus,
  holdComposition,
  hasLeft,
  erasesForward,
  followReset,
  isFinished,
  isOn,
  showReason,
  stopFollowing,
  takeChange,
  keepSelection,
} from '../core/field';
import { parseFormat, regionalFormat, yearLimits } from '../core/format';
import { detachAddons, detachPicker, formatDate, syncAddons, syncPicker } from '../core/picker';
import {
  deliverSide,
  judgeRange,
  judgeSide,
  keptSide,
  rewriteSide,
  partsOfSide,
  rangeMessages,
  rangePicking,
  rangeTexts,
  readSide,
  receiveRange,
  shownContext,
  standardSide,
  writeSide,
} from '../core/range';
import { applyRules } from '../core/reading';
import { applyStyle, joinClasses } from '../core/style';
import { draftOf, timePicking } from '../core/time';
import { parseDateTimeFormat } from '../core/date-time';
import type { Link } from '../core/field';
import type { Messages } from '../core/messages';
import type { AddonsLink, PickerLink, PickerState } from '../core/picker';
import type { RangeChoosing, RangeConfig, Side } from '../core/range';
import type { Reason } from '../core/reading';
import type { DateRangeInputChange, DateRangeInputProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-date-range-input',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function DateRangeInput(props: DateRangeInputProps) {
  const container = useRef<HTMLDivElement>(null);
  const startBox = useRef<HTMLSpanElement>(null);
  const endBox = useRef<HTMLSpanElement>(null);
  const startField = useRef<HTMLInputElement>(null);
  const endField = useRef<HTMLInputElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    startText: '',
    endText: '',
    reason: '',
    // The side with the problem, or an empty text.
    side: '',
    startSubmitted: '',
    endSubmitted: '',
    // Both values as `start|end`. See the Date Input for how the two are used.
    received: '',
    known: '',
    typing: false,
    sent: '',
    focused: false,
    // A server has another language and region, so what comes from them waits for the page.
    ready: false,
    get hint(): string {
      return state.ready || props.format || props.locale ? state.pattern : '';
    },
    link: {} as Link,
    // What is on screen, kept here because React effects may hold an older state.
    screen: {
      start: '',
      end: '',
      startDraft: '',
      endDraft: '',
      startValue: '',
      endValue: '',
      // While a failure already told is judged again.
      quiet: false,
      // See `kept` in the rules of a date with a time.
      startKept: undefined as number | undefined,
      endKept: undefined as number | undefined,
      startRange: null as RangeChoosing | null,
      endRange: null as RangeChoosing | null,
    },
    startPicker: {} as PickerLink,
    endPicker: {} as PickerLink,
    startAddons: {} as AddonsLink,
    endAddons: {} as AddonsLink,
    get hasTime(): boolean {
      return isOn(props.withTime);
    },
    get screenZone(): string {
      return props.displayZone || 'local';
    },
    get pattern(): string {
      if (props.format) return props.format;
      return state.hasTime ? regionalDateTimeFormat(props.locale) : regionalFormat(props.locale);
    },
    get config(): RangeConfig {
      return {
        withTime: state.hasTime,
        format: state.pattern,
        locale: props.locale,
        zone: state.screenZone,
        min: props.min,
        max: props.max,
        step: Number(props.step) || 0,
        repeatedTime: props.repeatedTime,
        isUnavailable: props.isUnavailable,
        unavailableWeekdays: props.unavailableWeekdays,
        resolveYear: props.resolveYear,
        minDays: Number(props.minDays) || 0,
        maxDays: Number(props.maxDays) || 0,
        allowUnavailable: isOn(props.allowUnavailable),
        valueFormat: props.valueFormat as RangeConfig['valueFormat'],
        outputFormat: props.outputFormat as RangeConfig['outputFormat'],
        valueZone: props.valueZone,
        outputZone: props.outputZone,
        endMoment: props.endMoment,
        onError: (error: unknown) => {
          if (props.onError && !state.screen.quiet) props.onError(error);
        },
      };
    },
    get texts(): Messages {
      return { ...rangeMessages(props.locale), ...props.messages };
    },
    get startAccessible(): string {
      return (
        props.startLabel || (props.inputId || !state.ready ? '' : rangeTexts(props.locale).start)
      );
    },
    get endAccessible(): string {
      return (
        props.endLabel || (props.endInputId || !state.ready ? '' : rangeTexts(props.locale).end)
      );
    },
    get zoneShown(): string {
      return state.ready ? zoneName(state.screenZone) : '';
    },
    get isZoneVisible(): boolean {
      return state.hasTime && isOn(props.showZone);
    },
    // The zone on screen describes both fields. Its id is made on the page.
    zoneId: '',
    get zoneDescribes(): string | undefined {
      return (state.hasTime && isOn(props.showZone) && state.zoneId) || undefined;
    },
    get keyboard(): 'text' | 'numeric' {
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
    get isStartWrong(): boolean {
      const unfinished = state.typing && state.reason === 'incomplete';
      return isOn(props.invalid) || (!!state.reason && state.side !== 'end' && !unfinished);
    },
    get isEndWrong(): boolean {
      const unfinished = state.typing && state.reason === 'incomplete';
      return isOn(props.invalid) || (!!state.reason && state.side !== 'start' && !unfinished);
    },
    get rootClasses(): string {
      return joinClasses('lu-date-input lu-date-range-input', props.rootClass);
    },
    get fieldClasses(): string {
      return joinClasses('lu-date-input__field', props.fieldClass);
    },
    // Everything that changes the text is read in these getters, where Svelte sees it.
    // What is shown may depend on the locale and zone of the device, so it waits for the page.
    get startShown(): string {
      const format = state.focused || state.reason ? undefined : props.displayFormat;
      const value = state.known.split('|')[0];
      const text = state.display(state.startText, value, format, props.locale);
      // With time, it also depends on the zone of the device, which a server does not know.
      return state.ready || (state.hint && (props.displayZone || !state.hasTime)) ? text : '';
    },
    get endShown(): string {
      const format = state.focused || state.reason ? undefined : props.displayFormat;
      const value = state.known.split('|')[1] || '';
      const text = state.display(state.endText, value, format, props.locale);
      // With time, it also depends on the zone of the device, which a server does not know.
      return state.ready || (state.hint && (props.displayZone || !state.hasTime)) ? text : '';
    },
    display(
      text: string,
      value: string,
      format: DateRangeInputProps['displayFormat'],
      locale?: string,
    ): string {
      if (!value || !format) return text;
      try {
        const context = shownContext(value, state.config);
        return formatDate(partsOfSide(value, state.config), format, locale, context);
      } catch (error) {
        if (props.onError) props.onError(error);
        return text;
      }
    },
    /** Says why a date cannot be chosen, also as the end of a period already started. */
    refusal(date: string, from: string, rules: RangeConfig): string | null {
      const own = applyRules(date, rules).reason;
      return own || (from && date >= from ? judgeRange(from, date, rules) : null);
    },
    pickerState(
      draft: string,
      text: string,
      range: RangeChoosing | null,
      atEnd: boolean,
    ): PickerState {
      // A picker only shows as unavailable a day or time whose check fails.
      const limits = { ...state.config, onError: undefined };
      const zone = limits.zone;
      const fields = state.hasTime
        ? parseDateTimeFormat(limits.format, limits.resolveYear)
        : parseFormat(limits.format, limits.resolveYear);
      const span = yearLimits(
        fields,
        (value) =>
          state.hasTime
            ? checkWall(value, limits)
            : state.refusal(value, range?.from() || '', limits),
        state.hasTime ? dayOfLimit(props.min, zone) : props.min,
        state.hasTime ? dayOfLimit(props.max, zone) : props.max,
      );
      return {
        value: draft,
        filled: !!text,
        format: limits.format,
        locale: props.locale,
        disabled: state.isDisabled,
        readOnly: state.isReadOnly,
        ...span,
        time: state.hasTime
          ? timePicking(zone, limits.step || 0, fields, () =>
              atEnd ? state.screen.endValue : state.screen.startValue,
            )
          : undefined,
        range: range || undefined,
        side:
          (atEnd ? props.endLabel : props.startLabel) ||
          rangeTexts(props.locale)[atEnd ? 'end' : 'start'],
        onOpen: () => {
          if (props.onOpen) props.onOpen();
        },
        onClose: () => {
          state.handleCommit();
          if (props.onClose) props.onClose();
        },
      };
    },
    refreshPickers() {
      const { startDraft, endDraft, start, end } = state.screen;
      // With dates, each button chooses the period. With time, each side has its own date and time.
      if (!state.hasTime && !state.screen.startRange) {
        state.screen.startRange = rangePicking('start');
        state.screen.endRange = rangePicking('end');
      }
      const startRange = state.hasTime ? null : state.screen.startRange;
      const endRange = state.hasTime ? null : state.screen.endRange;
      const built = rangeTexts(props.locale);
      const labels = { start: props.startLabel || built.start, end: props.endLabel || built.end };
      if (startRange) startRange.update(startDraft, endDraft, labels);
      if (endRange) endRange.update(startDraft, endDraft, labels);
      syncPicker(
        state.startPicker,
        props.picker,
        startBox,
        startField,
        state.pickerState(startDraft, start, startRange, false),
      );
      // An empty end opens on the month of the start.
      syncPicker(
        state.endPicker,
        props.picker,
        endBox,
        endField,
        state.pickerState(endRange ? endDraft || startDraft : endDraft, end, endRange, true),
      );
      syncAddons(
        state.startAddons,
        props.addons,
        startBox,
        startField,
        state.pickerState(startDraft, start, null, false),
      );
      syncAddons(
        state.endAddons,
        props.addons,
        endBox,
        endField,
        state.pickerState(endDraft, end, null, true),
      );
    },
    /** Each field carries its own problem, and the end the one of the period. */
    showProblems(message: string, at: string) {
      const first = at === 'start' || message === 'failed' ? message : '';
      showReason(startField, first, state.texts, props.locale);
      showReason(endField, at !== 'start' ? message : '', state.texts, props.locale);
    },
    /** Judges both texts and shows the result. Gives what to tell the application. */
    judge(start: Side, end: Side, startWritten: string, endWritten: string): DateRangeInputChange {
      let problem: Reason | null = start.reason || end.reason;
      let at = start.reason ? 'start' : end.reason ? 'end' : '';
      if (!problem && (startWritten || endWritten)) {
        if (!startWritten || !endWritten) {
          problem = 'incomplete';
          at = startWritten ? 'end' : 'start';
        } else {
          problem = judgeRange(start.value, end.value, state.config);
          // The end is the one to change.
          at = '';
        }
      }
      let output: DateRangeInputChange['value'] = null;
      if (!problem && startWritten) {
        try {
          output = {
            start: deliverSide(start.value, 'start', state.config),
            end: deliverSide(end.value, 'end', state.config),
          };
        } catch (error) {
          problem = 'failed';
          state.config.onError!(error);
        }
      }
      const first = output ? start.value : '';
      const last = output ? end.value : '';
      const message = problem || '';
      state.showProblems(message, at);
      // Before the state, because some targets react to each change at once.
      state.screen.start = startWritten;
      state.screen.end = endWritten;
      state.screen.startDraft = start.draft;
      state.screen.endDraft = end.draft;
      state.screen.startValue = start.value;
      state.screen.endValue = end.value;
      state.screen.startKept = keptSide(start, startWritten, state.screen.startKept);
      state.screen.endKept = keptSide(end, endWritten, state.screen.endKept);
      state.startText = startWritten;
      state.endText = endWritten;
      state.reason = message;
      state.side = at;
      state.startSubmitted = formText(output?.start, standardSide(first, state.config));
      state.endSubmitted = formText(output?.end, standardSide(last, state.config));
      state.known = `${first}|${last}`;
      return {
        value: output,
        reason: problem,
        field: (at || null) as DateRangeInputChange['field'],
        text: { start: startWritten, end: endWritten },
        ...(state.hasTime && {
          zone: zoneName(state.screenZone),
          ambiguous: start.ambiguous || end.ambiguous,
        }),
      };
    },
    /**
     * A side whose text still writes its moment keeps it, because the text alone does not say which
     * one it is when a clock change shows it twice.
     */
    sideNow(written: string, value: string, kept?: number): Side {
      return written === writeSide(value, state.config)
        ? judgeSide(value, state.config)
        : readSide(written, { ...state.config, kept });
    },
    /**
     * Tells the application what the user has written. A side is read from `startRead` or `endRead`,
     * which is its text, or a pasted moment with its offset.
     */
    take(startWritten: string, endWritten: string, startRead: string, endRead: string) {
      const change = state.judge(
        state.sideNow(startRead, state.screen.startValue, state.screen.startKept),
        state.sideNow(endRead, state.screen.endValue, state.screen.endKept),
        startWritten,
        endWritten,
      );
      state.sent = valueKey(change.value);
      noteSent(state.link, change.value, props.value);
      state.typing = true;
      noteChange(state.link, change);
      if (props.onValueChange) props.onValueChange(change);
    },
    sideOf(element: HTMLElement): string {
      return element.closest('.lu-date-range__side--start') ? 'start' : 'end';
    },
    handleInput(event: Event) {
      const input = event.target as HTMLInputElement;
      const which = state.sideOf(input);
      const limits = state.config;
      const fields = state.hasTime
        ? parseDateTimeFormat(limits.format, limits.resolveYear)
        : parseFormat(limits.format, limits.resolveYear);
      const whole = state.hasTime ? wholeDateTime(limits.zone) : isoDate;
      // Both sides at once: a period chosen or pasted as `start/end`, or `start|end` from a form reset.
      // The second is never typed or pasted, which has a kind of input.
      const both =
        (!(browserEvent(event) as InputEvent).inputType &&
          /^([^|]*)\|([^|]*)$/.exec(input.value)) ||
        (!state.hasTime && /^(\d{4}-\d\d-\d\d)\/(\d{4}-\d\d-\d\d)$/.exec(input.value));
      if (both) {
        const start = whole(both[1], fields) || '';
        const end = whole(both[2], fields) || '';
        // Other dates or moments may be written alike, as with a year of two digits.
        const moved =
          both[1] !== state.screen[state.hasTime ? 'startValue' : 'startDraft'] ||
          both[2] !== state.screen[state.hasTime ? 'endValue' : 'endDraft'];
        // What is there would be kept, as its text is the same.
        if (moved) state.screen.startValue = state.screen.endValue = '';
        const changed = moved || start !== state.screen.start || end !== state.screen.end;
        // A side that stays as it was is not written again by the framework.
        startField.value = start === state.screen.start ? state.startShown : start;
        endField.value = end === state.screen.end ? state.endShown : end;
        // With time, a reset gives moments, which are read as they are.
        if (changed) {
          state.take(
            start,
            end,
            (state.hasTime && both[1]) || start,
            (state.hasTime && both[2]) || end,
          );
        }
        if (isFinished(event, input)) state.handleCommit();
        state.refreshPickers();
        return;
      }
      const previous = which === 'start' ? state.screen.start : state.screen.end;
      const caret = input.selectionStart || 0;
      // A moment with its offset is read as it is, before it is written as a reading of the clock.
      const offset = state.hasTime && /(Z|[+-]\d\d:?\d\d)\s*$/.test(input.value) ? input.value : '';
      const edit = editText(previous, input.value, caret, fields, erasesForward(event), whole);
      const value = which === 'start' ? state.screen.startValue : state.screen.endValue;
      const moved = !!offset && momentOfText(offset, limits.zone) !== Date.parse(value);
      // A date chosen in another century writes the same text.
      const draft = which === 'start' ? state.screen.startDraft : state.screen.endDraft;
      const other =
        !offset && /^\d{4}-/.test(input.value) && !draft.startsWith(input.value.slice(0, 10));
      if (other) state.screen[which === 'start' ? 'startValue' : 'endValue'] = '';
      const changed = moved || other || edit.text !== previous;
      const shown = which === 'start' ? state.startShown : state.endShown;
      input.value = changed ? edit.text : shown;
      input.setSelectionRange(edit.caret, edit.caret);
      if (!changed) return;
      const opposite = which === 'start' ? state.screen.end : state.screen.start;
      // A year that the field cannot write is not taken.
      const exact = offset && draftOf(edit.text, fields, limits.resolveYear) ? offset : '';
      const read = exact || edit.text;
      if (which === 'start') state.take(edit.text, opposite, read, opposite);
      else state.take(opposite, edit.text, opposite, read);
      if (isFinished(event, input)) state.handleCommit();
      state.refreshPickers();
    },
    handleFocus(event: FocusEvent) {
      const which = state.sideOf(event.target as HTMLElement);
      // The typing format is back before the user can change anything.
      if (!state.focused) {
        const target = event.target as HTMLInputElement;
        keepSelection(
          target,
          () => (target.value = which === 'start' ? state.screen.start : state.screen.end),
        );
      }
      state.focused = true;
      if (focusMoved(state.link, true) && props.onFocus) props.onFocus(browserEvent(event));
    },
    handleCommit() {
      // Called here, not in a helper, so that Angular sees an event.
      const change = takeChange(state.link) as DateRangeInputChange | undefined;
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
    state.zoneId = 'lu-zone-' + Math.random().toString(36).slice(2);
    // A reset gives the initial values back as standard text, which the fields accept like a paste.
    let initial = ['', ''];
    try {
      initial = receiveRange(props.value, state.config);
    } catch {
      // Already reported when the value was received.
    }
    // Both at once, or the application would be told of a period made of an old side and a new one.
    followReset(state.link, startField, initial[0] === '?' ? '|' : initial.join('|'));
    state.showProblems(state.reason, state.side);
    applyStyle(container, props.rootStyle);
    applyStyle(startField, props.fieldStyle);
    applyStyle(endField, props.fieldStyle);
    followFocus(container, startField);
    holdComposition(container);
    state.refreshPickers();
    if (props.fieldRef) props.fieldRef(startField);
    // After the framework has put the input on the page.
    if (isOn(props.autoFocus)) setTimeout(() => startField?.focus());
  });

  onUnMount(() => {
    if (props.fieldRef) props.fieldRef(null);
    detachAddons(state.startAddons);
    detachAddons(state.endAddons);
    detachPicker(state.startPicker);
    detachPicker(state.endPicker);
    stopFollowing(state.link);
  });

  onUpdate(() => {
    let incoming = '';
    try {
      // The application giving back what it has just received changes nothing.
      const late = isLate(state.link, props.value, state.known, container);
      const echo = late || (!!state.sent && valueKey(props.value) === state.sent);
      incoming = echo ? state.known : receiveRange(props.value, state.config).join('|');
    } catch (error) {
      incoming = '?|?';
      // Once: a format written in the markup is new at each update.
      if (props.onError && state.received !== '?|?') props.onError(error);
    }
    const isNew = incoming !== state.received && incoming !== state.known;
    const current = isNew ? incoming : state.known;
    state.received = incoming;
    const [first, last] = current.split('|');
    // A rule written in the markup is new at each update. Telling its failure again would never
    // end, when the application draws again because of it.
    state.screen.quiet = state.reason === 'failed' && current === state.known;
    // What the value says is written again. Without one, what the person wrote is judged again.
    const held = isNew || current !== '|';
    if (first === '?') {
      state.judge(judgeSide('', state.config), judgeSide('', state.config), '', '');
      state.reason = 'unreadable';
      state.known = current;
      state.showProblems('unreadable', '');
    } else if (held || state.screen.start || state.screen.end) {
      // A side already read is written again, as the format may have changed.
      const start = held
        ? writeSide(first || '', state.config)
        : rewriteSide(
            state.screen.startValue,
            state.screen.startDraft,
            state.screen.start,
            state.config,
          );
      const end = held
        ? writeSide(last || '', state.config)
        : rewriteSide(state.screen.endValue, state.screen.endDraft, state.screen.end, state.config);
      const before = state.reason;
      const change = state.judge(
        held ? judgeSide(first || '', state.config) : state.sideNow(start, state.screen.startValue),
        held ? judgeSide(last || '', state.config) : state.sideNow(end, state.screen.endValue),
        start,
        end,
      );
      // A new rule may say something else of what the person chose, which the application is told.
      if (!isNew && (state.sent || !held) && (change.reason || '') !== before) {
        noteChange(state.link, change);
        state.sent = valueKey(change.value);
        noteSent(state.link, change.value, props.value);
        if (props.onValueChange) props.onValueChange(change);
        state.handleCommit();
      } else if (held) {
        // A value of the application that a rule refuses is still the value on screen.
        state.known = current;
      }
    } else {
      state.known = current;
      state.showProblems(state.reason, state.side);
    }
    state.screen.quiet = false;
    if (isNew) {
      // A value of the application leaves nothing of the user to report.
      state.sent = '';
      noteChange(state.link, undefined);
    }
    state.refreshPickers();
  }, [
    props.value,
    // Vue hears of a side changed in place only when told to look at it.
    props.value?.start,
    props.value?.end,
    props.withTime,
    props.valueFormat,
    props.valueZone,
    props.outputFormat,
    props.outputZone,
    props.displayZone,
    props.format,
    props.locale,
    props.min,
    props.max,
    props.step,
    props.minDays,
    props.maxDays,
    props.allowUnavailable,
    props.unavailableWeekdays,
    props.isUnavailable,
    props.resolveYear,
    props.endMoment,
    props.messages,
  ]);

  onUpdate(() => {
    applyStyle(container, props.rootStyle);
    applyStyle(startField, props.fieldStyle);
    applyStyle(endField, props.fieldStyle);
  }, [props.rootStyle, props.fieldStyle]);

  onUpdate(() => {
    state.refreshPickers();
  }, [
    state.known,
    state.reason,
    state.startText,
    state.endText,
    props.picker,
    props.addons,
    props.disabled,
    props.readOnly,
    props.isUnavailable,
    props.startLabel,
    props.endLabel,
    props.onOpen,
    props.onClose,
    props.onChange,
  ]);

  return (
    <div
      ref={container}
      role="group"
      class={state.rootClasses}
      aria-describedby={props.describedBy}
      data-size={props.size || 'medium'}
      data-disabled={state.isDisabled ? '' : undefined}
      data-readonly={state.isReadOnly ? '' : undefined}
    >
      <span
        ref={startBox}
        class="lu-date-range__side lu-date-range__side--start"
        data-invalid={state.isStartWrong ? '' : undefined}
      >
        <input
          class={state.fieldClasses}
          type="text"
          inputMode={state.keyboard}
          autoComplete="off"
          ref={startField}
          id={props.inputId}
          aria-describedby={state.zoneDescribes}
          aria-label={state.startAccessible || undefined}
          value={state.startShown}
          placeholder={props.placeholder || state.hint}
          disabled={state.isDisabled}
          readOnly={state.isReadOnly}
          required={state.isRequired}
          aria-invalid={state.isStartWrong ? 'true' : undefined}
          onInput={(event) => state.handleInput(event)}
          onKeyDown={(event) => state.handleKey(event)}
          onFocus={(event) => state.handleFocus(event)}
          onBlur={(event) => state.handleBlur(event)}
        />
      </span>
      <span class="lu-date-range__separator" aria-hidden="true">
        –
      </span>
      <span
        ref={endBox}
        class="lu-date-range__side lu-date-range__side--end"
        data-invalid={state.isEndWrong ? '' : undefined}
      >
        <input
          class={state.fieldClasses}
          type="text"
          inputMode={state.keyboard}
          autoComplete="off"
          ref={endField}
          id={props.endInputId}
          aria-describedby={state.zoneDescribes}
          aria-label={state.endAccessible || undefined}
          value={state.endShown}
          placeholder={props.placeholder || state.hint}
          disabled={state.isDisabled}
          readOnly={state.isReadOnly}
          required={state.isRequired}
          aria-invalid={state.isEndWrong ? 'true' : undefined}
          onInput={(event) => state.handleInput(event)}
          onKeyDown={(event) => state.handleKey(event)}
          onFocus={(event) => state.handleFocus(event)}
          onBlur={(event) => state.handleBlur(event)}
        />
      </span>
      <Show when={state.isZoneVisible}>
        <span class="lu-date-input__zone" id={state.zoneId}>
          {state.zoneShown}
        </span>
      </Show>
      <input
        type="hidden"
        name={props.startName}
        value={state.startSubmitted}
        disabled={state.isDisabled}
      />
      <input
        type="hidden"
        name={props.endName}
        value={state.endSubmitted}
        disabled={state.isDisabled}
      />
    </div>
  );
}
