import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { isOn } from '../core/field';
import { joinClasses } from '../core/style';
import { mountMaskedInput, unmountMaskedInput, updateMaskedInput } from './masked-field';
import type { MaskedLink } from './masked-field';
import type { MaskedInputProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-masked-input',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function MaskedInput(props: MaskedInputProps) {
  const container = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    reason: '',
    link: {} as MaskedLink,
    get rootClasses(): string {
      return joinClasses('lu-date-input lu-masked-input', props.rootClass);
    },
    // The controller does everything in the page, so every target behaves the same.
    refresh() {
      updateMaskedInput(state.link, {
        value: props.value,
        mask: props.mask,
        shape: props.shape,
        deliver: props.deliver,
        uppercase: props.uppercase,
        validate: props.validate,
        displayFormat: props.displayFormat,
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
    mountMaskedInput(state.link, container, field);
    state.refresh();
    if (props.fieldRef) props.fieldRef(field);
    // After the framework has put the input on the page.
    if (isOn(props.autoFocus)) setTimeout(() => field?.focus());
  });

  onUnMount(() => {
    if (props.fieldRef) props.fieldRef(null);
    unmountMaskedInput(state.link);
  });

  onUpdate(() => {
    state.refresh();
  }, [
    props.value,
    props.mask,
    props.shape,
    props.deliver,
    props.uppercase,
    props.validate,
    props.displayFormat,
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
