import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { joinClasses } from '../core/style';
import { mountTimeRange, unmountTimeRange, updateTimeRange } from './range-field';
import type { TimeRangeLink } from './range-field';
import type { TimeRangeProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-time-range',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function TimeRange(props: TimeRangeProps) {
  const container = useRef<HTMLDivElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    reason: '',
    link: {} as TimeRangeLink,
    get rootClasses(): string {
      return joinClasses('lu-date-input lu-time-range', props.rootClass);
    },
    // The controller does everything in the page, so every target behaves the same.
    refresh() {
      updateTimeRange(state.link, {
        value: props.value,
        valueFormat: props.valueFormat,
        outputFormat: props.outputFormat,
        displayFormat: props.displayFormat,
        format: props.format,
        placeholder: props.placeholder,
        min: props.min,
        max: props.max,
        step: props.step,
        isUnavailable: props.isUnavailable,
        overnight: props.overnight,
        minDuration: props.minDuration,
        maxDuration: props.maxDuration,
        messages: props.messages,
        picker: props.picker,
        addons: props.addons,
        locale: props.locale,
        disabled: props.disabled,
        readOnly: props.readOnly,
        required: props.required,
        invalid: props.invalid,
        autoFocus: props.autoFocus,
        fieldRef: props.fieldRef,
        name: props.name,
        startName: props.startName,
        endName: props.endName,
        inputId: props.inputId,
        endInputId: props.endInputId,
        startLabel: props.startLabel,
        endLabel: props.endLabel,
        describedBy: props.describedBy,
        rootStyle: props.rootStyle,
        fieldClass: props.fieldClass,
        fieldStyle: props.fieldStyle,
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
        onOpen: () => {
          if (props.onOpen) props.onOpen();
        },
        onClose: () => {
          if (props.onClose) props.onClose();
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
    mountTimeRange(state.link, container);
    state.refresh();
  });

  onUnMount(() => {
    unmountTimeRange(state.link);
  });

  onUpdate(() => {
    state.refresh();
  }, [
    props.value,
    props.valueFormat,
    props.outputFormat,
    props.displayFormat,
    props.format,
    props.placeholder,
    props.min,
    props.max,
    props.step,
    props.isUnavailable,
    props.overnight,
    props.minDuration,
    props.maxDuration,
    props.messages,
    props.picker,
    props.addons,
    props.locale,
    props.disabled,
    props.readOnly,
    props.required,
    props.invalid,
    props.autoFocus,
    props.fieldRef,
    props.name,
    props.startName,
    props.endName,
    props.inputId,
    props.endInputId,
    props.startLabel,
    props.endLabel,
    props.describedBy,
    props.rootStyle,
    props.fieldClass,
    props.fieldStyle,
    props.onValueChange,
    props.onChange,
    props.onOpen,
    props.onClose,
    props.onFocus,
    props.onBlur,
    props.onError,
  ]);

  return <div ref={container} class={state.rootClasses} data-size={props.size || 'medium'} />;
}
