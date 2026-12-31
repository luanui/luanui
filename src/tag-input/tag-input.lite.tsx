import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { isOn } from '../core/field';
import { joinClasses } from '../core/style';
import { mountTagInput, unmountTagInput, updateTagInput } from './tag-field';
import type { TagLink } from './tag-field';
import type { TagInputProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-tag-input',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function TagInput(props: TagInputProps) {
  const container = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    reason: '',
    link: {} as TagLink,
    get rootClasses(): string {
      return joinClasses('lu-lookup lu-tag-input', props.rootClass);
    },
    // The controller does everything in the page, so every target behaves the same.
    refresh() {
      updateTagInput(state.link, {
        value: props.value,
        options: props.options,
        search: props.search,
        find: props.find,
        fields: props.fields,
        deliver: props.deliver,
        mode: props.mode,
        match: props.match,
        minChars: props.minChars,
        delay: props.delay,
        pageSize: props.pageSize,
        showInitial: props.showInitial,
        dependsOn: props.dependsOn,
        fullScreen: props.fullScreen,
        searchButton: props.searchButton,
        renderOption: props.renderOption,
        renderList: props.renderList,
        renderGroup: props.renderGroup,
        renderEmpty: props.renderEmpty,
        subSearch: props.subSearch,
        actions: props.actions,
        texts: props.texts,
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
        allow: props.allow,
        accept: props.accept,
        min: props.min,
        max: props.max,
        separators: props.separators,
        maxVisible: props.maxVisible,
        renderTag: props.renderTag,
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
        onAdd: (tag) => {
          if (props.onAdd) props.onAdd(tag);
        },
        onRemove: (tag) => {
          if (props.onRemove) props.onRemove(tag);
        },
        onRefuse: (refusal) => {
          if (props.onRefuse) props.onRefuse(refusal);
        },
        onSearch: (text) => {
          if (props.onSearch) props.onSearch(text);
        },
        onResults: (view) => {
          if (props.onResults) props.onResults(view);
        },
        onOpen: () => {
          if (props.onOpen) props.onOpen();
        },
        onClose: () => {
          if (props.onClose) props.onClose();
        },
        onSearchOpen: (event) => {
          if (props.onSearchOpen) props.onSearchOpen(event);
        },
        onSearchClose: (event) => {
          if (props.onSearchClose) props.onSearchClose(event);
        },
        onFilterChange: (filters) => {
          if (props.onFilterChange) props.onFilterChange(filters);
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
    mountTagInput(state.link, container, field);
    state.refresh();
    if (props.fieldRef) props.fieldRef(field);
    // After the framework has put the input on the page.
    if (isOn(props.autoFocus)) setTimeout(() => field?.focus());
  });

  onUnMount(() => {
    if (props.fieldRef) props.fieldRef(null);
    unmountTagInput(state.link);
  });

  onUpdate(() => {
    state.refresh();
  }, [
    props.value,
    // Read so that Vue sees a list changed in place.
    String(props.value),
    props.options,
    props.search,
    props.find,
    props.fields,
    props.deliver,
    props.mode,
    props.match,
    props.minChars,
    props.delay,
    props.pageSize,
    props.showInitial,
    props.dependsOn,
    props.fullScreen,
    props.searchButton,
    props.renderOption,
    props.renderList,
    props.renderGroup,
    props.renderEmpty,
    props.subSearch,
    props.actions,
    props.texts,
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
    props.allow,
    props.accept,
    props.min,
    props.max,
    props.separators,
    props.maxVisible,
    props.renderTag,
    props.onValueChange,
    props.onChange,
    props.onAdd,
    props.onRemove,
    props.onRefuse,
    props.onSearch,
    props.onResults,
    props.onOpen,
    props.onClose,
    props.onSearchOpen,
    props.onSearchClose,
    props.onFilterChange,
    props.onFocus,
    props.onBlur,
    props.onError,
  ]);

  return (
    <div ref={container} class={state.rootClasses} data-size={props.size || 'medium'}>
      <input
        class="lu-lookup__field"
        type="text"
        autoComplete="off"
        ref={field}
        id={props.inputId}
      />
    </div>
  );
}
