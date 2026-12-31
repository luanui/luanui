import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { isOn } from '../core/field';
import { joinClasses } from '../core/style';
import { mountNumberInput, unmountNumberInput, updateNumberInput } from './number-field';
import type { NumberInputLink } from './number-field';
import type { NumberInputProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-number-input',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function NumberInput(props: NumberInputProps) {
  const container = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    reason: '',
    link: {} as NumberInputLink,
    get rootClasses(): string {
      return joinClasses('lu-date-input lu-number-input', props.rootClass);
    },
    // The controller does everything in the page, so every target behaves the same.
    refresh() {
      updateNumberInput(state.link, {
        value: props.value,
        deliver: props.deliver,
        min: props.min,
        max: props.max,
        decimals: props.decimals,
        negative: props.negative,
        unit: props.unit,
        currency: props.currency,
        thousands: props.thousands,
        step: props.step,
        fromSmallest: props.fromSmallest,
        messages: props.messages,
        locale: props.locale,
        placeholder: props.placeholder,
        disabled: props.disabled,
        readOnly: props.readOnly,
        required: props.required,
        invalid: props.invalid,
        name: props.name,
        describedBy: props.describedBy,
        rootStyle: props.rootStyle,
        fieldClass: props.fieldClass,
        fieldStyle: props.fieldStyle,
        addons: props.addons,
        report: (reason: string) => {
          state.reason = reason;
        },
        // Each event is called here, so that Angular sees an event.
        onValueChange: (change) => {
          if (props.onValueChange) props.onValueChange(change);
        },
        onChange: (change) => {
          if (props.onChange) props.onChange(change);
        },
        onFocus: (event) => {
          if (props.onFocus) props.onFocus(event);
        },
        onBlur: (event) => {
          if (props.onBlur) props.onBlur(event);
        },
        onError: (error) => {
          if (props.onError) props.onError(error);
        },
      });
    },
  });

  onMount(() => {
    mountNumberInput(state.link, container, field);
    state.refresh();
    if (props.fieldRef) props.fieldRef(field);
    // After the framework has put the input on the page.
    if (isOn(props.autoFocus)) setTimeout(() => field?.focus());
  });

  onUnMount(() => {
    if (props.fieldRef) props.fieldRef(null);
    unmountNumberInput(state.link);
  });

  onUpdate(() => {
    state.refresh();
  }, [
    props.value,
    props.deliver,
    props.min,
    props.max,
    props.decimals,
    props.negative,
    props.unit,
    props.currency,
    props.thousands,
    props.step,
    props.fromSmallest,
    props.messages,
    props.locale,
    props.placeholder,
    props.disabled,
    props.readOnly,
    props.required,
    props.invalid,
    props.name,
    props.describedBy,
    props.rootStyle,
    props.fieldClass,
    props.fieldStyle,
    props.addons,
    props.onValueChange,
    props.onChange,
    props.onFocus,
    props.onBlur,
    props.onError,
  ]);

  return (
    <div ref={container} class={state.rootClasses} data-size={props.size || 'medium'}>
      <input
        class="lu-date-input__field"
        type="text"
        autoComplete="off"
        ref={field}
        id={props.inputId}
      />
    </div>
  );
}
