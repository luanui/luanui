import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { joinClasses } from '../core/style';
import {
  mountSignatureInput,
  unmountSignatureInput,
  updateSignatureInput,
} from './signature-field';
import type { SignatureInputLink } from './signature-field';
import type { SignatureInputProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-signature-input',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function SignatureInput(props: SignatureInputProps) {
  const container = useRef<HTMLDivElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    reason: '',
    link: {} as SignatureInputLink,
    get rootClasses(): string {
      return joinClasses('lu-signature-input', props.rootClass);
    },
    // The controller does everything in the page, so every target behaves the same.
    refresh() {
      updateSignatureInput(state.link, {
        value: props.value,
        allowTyping: props.allowTyping,
        lines: props.lines,
        minLength: props.minLength,
        name: props.name,
        inputId: props.inputId,
        describedBy: props.describedBy,
        locale: props.locale,
        texts: props.texts,
        disabled: props.disabled,
        readOnly: props.readOnly,
        required: props.required,
        invalid: props.invalid,
        rootStyle: props.rootStyle,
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
    mountSignatureInput(state.link, container);
    state.refresh();
  });

  onUnMount(() => {
    unmountSignatureInput(state.link);
  });

  onUpdate(() => {
    state.refresh();
  }, [
    props.value,
    props.allowTyping,
    props.lines,
    props.minLength,
    props.name,
    props.inputId,
    props.describedBy,
    props.locale,
    props.texts,
    props.disabled,
    props.readOnly,
    props.required,
    props.invalid,
    props.rootStyle,
    props.onValueChange,
    props.onChange,
    props.onFocus,
    props.onBlur,
    props.onError,
  ]);

  return <div ref={container} class={state.rootClasses} data-size={props.size || 'medium'} />;
}
