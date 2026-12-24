import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { parseDate } from '../core/calendar-date';
import { editText } from '../core/edit';
import {
  browserEvent,
  erasesForward,
  followReset,
  isOn,
  showReason,
  stopFollowing,
} from '../core/field';
import { parseFormat, regionalFormat, writeText } from '../core/format';
import { readText, readValue } from '../core/reading';
import type { Link } from '../core/field';
import type { Rules } from '../core/reading';
import type { DateInputProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-date-input',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function DateInput(props: DateInputProps) {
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
    link: {} as Link,
    get pattern(): string {
      return props.format || regionalFormat();
    },
    get rules(): Rules {
      return {
        min: props.min,
        max: props.max,
        isUnavailable: props.isUnavailable,
        resolveYear: props.resolveYear,
      };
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
    handleInput(event: Event) {
      const input = event.target as HTMLInputElement;
      const fields = parseFormat(state.pattern, props.resolveYear);
      const caret = input.selectionStart || 0;
      const edit = editText(state.text, input.value, caret, fields, erasesForward(event));
      const changed = edit.text !== state.text;
      input.value = edit.text;
      input.setSelectionRange(edit.caret, edit.caret);
      if (changed) {
        const reading = readText(edit.text, fields, state.rules);
        showReason(input, reading.reason || '', props.messages);
        state.text = edit.text;
        state.reason = reading.reason || '';
        state.submitted = reading.value || '';
        state.known = reading.value || '';
        state.typing = true;
        if (props.onValueChange) {
          props.onValueChange({ value: reading.value, reason: reading.reason, text: edit.text });
        }
      }
    },
    handleFocus(event: FocusEvent) {
      if (props.onFocus) props.onFocus(browserEvent(event));
    },
    handleBlur(event: FocusEvent) {
      state.typing = false;
      if (props.onBlur) props.onBlur(browserEvent(event));
    },
  });

  onMount(() => {
    followReset(state.link, field, props.value || '');
    showReason(field, state.reason, props.messages);
  });

  onUnMount(() => {
    stopFollowing(state.link);
  });

  onUpdate(() => {
    const incoming = props.value || '';
    const isNew = incoming !== state.received && incoming !== state.known;
    const current = isNew ? incoming : state.known;
    const fields = parseFormat(state.pattern, props.resolveYear);
    if (isNew || current) {
      const date = parseDate(current);
      const reading = readValue(current, state.rules);
      state.text = date ? writeText(date, fields) : '';
      state.reason = reading.reason || '';
      state.submitted = reading.value || '';
      showReason(field, reading.reason || '', props.messages);
    } else {
      showReason(field, state.reason, props.messages);
    }
    state.received = incoming;
    state.known = current;
  }, [props.value, props.format, props.min, props.max, props.messages]);

  return (
    <div
      class="lu-date-input"
      data-size={props.size || 'medium'}
      data-invalid={state.isWrong ? '' : undefined}
      data-disabled={state.isDisabled ? '' : undefined}
      data-readonly={state.isReadOnly ? '' : undefined}
    >
      <input
        class="lu-date-input__field"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        ref={field}
        id={props.inputId}
        value={state.text}
        placeholder={props.placeholder || state.pattern}
        disabled={state.isDisabled}
        readOnly={state.isReadOnly}
        required={state.isRequired}
        aria-invalid={state.isWrong ? 'true' : undefined}
        aria-describedby={props.describedBy}
        onInput={(event) => state.handleInput(event)}
        onFocus={(event) => state.handleFocus(event)}
        onBlur={(event) => state.handleBlur(event)}
      />
      <input type="hidden" name={props.name} value={state.submitted} disabled={state.isDisabled} />
    </div>
  );
}
