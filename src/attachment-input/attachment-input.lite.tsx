import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { isOn } from '../core/field';
import { joinClasses } from '../core/style';
import {
  mountAttachmentInput,
  unmountAttachmentInput,
  updateAttachmentInput,
} from './attachment-field';
import type { AttachmentInputLink } from './attachment-field';
import type { AttachmentInputProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-attachment-input',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function AttachmentInput(props: AttachmentInputProps) {
  const container = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    reason: '',
    link: {} as AttachmentInputLink,
    get rootClasses(): string {
      return joinClasses('lu-attachment-input', props.rootClass);
    },
    // The controller does everything in the page, so every target behaves the same.
    refresh() {
      updateAttachmentInput(state.link, {
        value: props.value,
        resetKey: props.resetKey,
        multiple: props.multiple,
        accept: props.accept,
        maxSize: props.maxSize,
        maxTotalSize: props.maxTotalSize,
        maxFiles: props.maxFiles,
        upload: props.upload,
        check: props.check,
        same: props.same,
        allowRepeated: props.allowRepeated,
        beforeRemove: props.beforeRemove,
        photo: props.photo,
        renderItem: props.renderItem,
        renderList: props.renderList,
        texts: props.texts,
        locale: props.locale,
        disabled: props.disabled,
        readOnly: props.readOnly,
        required: props.required,
        invalid: props.invalid,
        name: props.name,
        describedBy: props.describedBy,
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
        onRefuse: (given) => {
          if (props.onRefuse) props.onRefuse(given);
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
    mountAttachmentInput(state.link, container, field);
    state.refresh();
    if (props.fieldRef) props.fieldRef(field);
    // After the framework has put the input on the page.
    if (isOn(props.autoFocus)) setTimeout(() => field?.focus());
  });

  onUnMount(() => {
    if (props.fieldRef) props.fieldRef(null);
    unmountAttachmentInput(state.link);
  });

  onUpdate(() => {
    state.refresh();
  }, [
    props.value,
    props.resetKey,
    props.multiple,
    props.accept,
    props.maxSize,
    props.maxTotalSize,
    props.maxFiles,
    props.upload,
    props.check,
    props.same,
    props.allowRepeated,
    props.beforeRemove,
    props.photo,
    props.renderItem,
    props.renderList,
    props.texts,
    props.locale,
    props.disabled,
    props.readOnly,
    props.required,
    props.invalid,
    props.name,
    props.describedBy,
    props.rootStyle,
    props.onValueChange,
    props.onChange,
    props.onRefuse,
    props.onFocus,
    props.onBlur,
    props.onError,
  ]);

  return (
    <div ref={container} class={state.rootClasses} data-size={props.size || 'medium'}>
      <input
        class="lu-attachment-input__field"
        type="file"
        autoComplete="off"
        ref={field}
        id={props.inputId}
        name={props.upload ? '' : props.name || ''}
      />
    </div>
  );
}
