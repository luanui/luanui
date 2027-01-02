// What the fields drawn by controllers share: state, focus, form and extras. The Lookup has its own,
// because it opens things.
import { stillOwed, valueKey } from './codec';
import { hearReset, isOn } from './field';
import { type Addon, type AddonsLink, detachAddons, type PickerState, syncAddons } from './picker';
import { applyStyle, type Style } from './style';

/** Options every field has, besides its value. */
export interface EntryProps {
  name?: string;
  inputId?: string;
  describedBy?: string;
  placeholder?: string;
  locale?: string;
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  /** Receives the field, to focus it from the application, and `null` when it is removed. */
  fieldRef?: (field: HTMLInputElement | null) => void;
  rootClass?: string;
  rootStyle?: Style;
  fieldClass?: string;
  fieldStyle?: Style;
  addons?: Addon[];
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
  onError?: (error: unknown) => void;
}

export interface EntryState {
  /** What a form sends. */
  submitted: string;
  /** Why the content is refused, as the message of the field, or an empty text. */
  message: string;
  /** The content is unfinished, which is not marked while the person is in the component. */
  unfinished?: boolean;
  /** Ids of the elements of the component that describe the field. */
  describedBy?: string;
}

export interface EntryHooks {
  focus?(): void;
  /** The person left the component. */
  leave(): void;
  /** The form was reset. */
  reset(): void;
}

export function createEntry(container: HTMLElement, field: HTMLInputElement, hooks: EntryHooks) {
  const addons: AddonsLink = {};
  const hidden = document.createElement('input');
  hidden.type = 'hidden';
  container.append(hidden);
  const added: string[] = [];
  let config: EntryProps = {};
  let inside = false;

  const onFocusIn = (event: FocusEvent) => {
    if (inside) return;
    inside = true;
    hooks.focus?.();
    config.onFocus?.(event);
  };
  const onFocusOut = (event: FocusEvent) => {
    if (!inside || container.contains(event.relatedTarget as Node)) return;
    inside = false;
    hooks.leave();
    config.onBlur?.(event);
  };
  const onReset = (event: Event) => {
    if (event.target !== field.form) return;
    // The browser resets its own fields after this event, unless the application prevents it.
    setTimeout(() => {
      if (!event.defaultPrevented && container.isConnected) hooks.reset();
    });
  };
  container.addEventListener('focusin', onFocusIn);
  container.addEventListener('focusout', onFocusOut);
  const deaf = hearReset(container, onReset);

  return {
    isInside: () => inside,
    /** Applies the options and the state to the field and to what is around it. */
    apply(next: EntryProps, state: EntryState): void {
      config = next;
      const disabled = isOn(next.disabled);
      const readOnly = isOn(next.readOnly);
      const required = isOn(next.required);
      field.disabled = disabled;
      field.readOnly = readOnly;
      field.required = required;
      const described = [next.describedBy, state.describedBy].filter(Boolean).join(' ');
      if (described) field.setAttribute('aria-describedby', described);
      else field.removeAttribute('aria-describedby');
      field.setCustomValidity(state.message);
      const wrong = isOn(next.invalid) || (!!state.message && !(state.unfinished && inside));
      if (wrong) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
      container.toggleAttribute('data-invalid', wrong);
      container.toggleAttribute('data-disabled', disabled);
      container.toggleAttribute('data-readonly', readOnly);
      hidden.name = next.name || '';
      hidden.value = state.submitted;
      hidden.disabled = disabled;
      applyStyle(container, next.rootStyle);
      applyStyle(field, next.fieldStyle);
      // The frameworks write the classes of the field only once.
      const classes = next.fieldClass?.split(/\s+/).filter(Boolean) || [];
      field.classList.remove(...added.splice(0));
      for (const name of classes) {
        if (!field.classList.contains(name)) added.push(name);
        field.classList.add(name);
      }
      const situation: PickerState = {
        value: '',
        filled: !!field.value,
        format: '',
        locale: next.locale,
        disabled,
        readOnly,
        check: () => null,
        clearLabels: { en: 'Clear', pt: 'Limpar', es: 'Borrar' },
      };
      syncAddons(addons, next.addons, container, field, situation);
    },
    destroy(): void {
      container.removeEventListener('focusin', onFocusIn);
      container.removeEventListener('focusout', onFocusOut);
      deaf();
      detachAddons(addons);
      hidden.remove();
    },
  };
}

/**
 * Takes the values of the application, without mistaking for new what the person has just given.
 *
 * A value may be written back late, as after a server, when the person has already typed more. Values
 * come back in the order they were given, so, while the person is in the field, one that was given and
 * has not come back yet is such an echo and is ignored. Any other value is applied, as is any value
 * given from outside the field. The limit: from inside the field, an application cannot choose a value
 * that the person has passed through and never had written back, until some time after the last
 * delivery (see `stillOwed`). The empty value stays owed.
 */
export function createSync(
  set: (value: unknown) => void,
  delivered: () => unknown,
  box: HTMLElement,
) {
  let received: string | undefined;
  let initial: unknown;
  let started = false;
  // Only what the person has written can come back from the application as an echo.
  let edited = false;
  // What was delivered before the current value, and may still come back.
  let pending: string[] = [];
  let pendingAt = 0;
  const take = (value: unknown) => {
    edited = false;
    pending = [];
    set(value);
  };
  return {
    update(value: unknown): void {
      if (!started) initial = value;
      started = true;
      const incoming = value === undefined ? undefined : valueKey(value);
      if (incoming === received) return;
      received = incoming;
      // Without a value the application no longer follows, as when a Web Component is emptied.
      if (incoming === undefined) {
        pending = [];
        return;
      }
      // Also while the person is in another window, which the focus events take for leaving.
      const inside = box.contains((box.getRootNode() as Document).activeElement);
      pending = stillOwed(pending, pendingAt);
      const late = inside ? pending.indexOf(incoming) : -1;
      // The older ones will not come anymore.
      if (late >= 0) pending.splice(0, late + 1);
      else if (!edited || incoming !== valueKey(delivered())) take(value);
      else pending = [];
    },
    /** A value of a form, which wins over what the person wrote, and is what its reset goes back to. */
    write(value: unknown): void {
      // A reset of the form writes its default before the field resets itself.
      initial = value;
      received = valueKey(value);
      take(value);
    },
    /** Called before what the person does changes the value. */
    edited(): void {
      pending = stillOwed(pending, pendingAt);
      pendingAt = Date.now();
      if (edited) {
        const before = valueKey(delivered());
        // Nothing to wait for when the application already has it and no other is on the way.
        if (
          (pending.length || before !== (received ?? '')) &&
          before !== pending[pending.length - 1]
        )
          pending.push(before);
      }
      edited = true;
    },
    initial: () => initial,
  };
}

/** Reports each change, and once more when the person has finished. */
export function createReport<Change>(
  listeners: () => {
    onValueChange?: (change: Change) => void;
    onChange?: (change: Change) => void;
  },
) {
  let pending: Change | undefined;
  return {
    change(change: Change): void {
      pending = change;
      listeners().onValueChange?.(change);
    },
    commit(): void {
      const change = pending;
      pending = undefined;
      if (change) listeners().onChange?.(change);
    },
    forget(): void {
      pending = undefined;
    },
  };
}
