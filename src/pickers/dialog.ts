import type { PickerParts, PickerState } from '../core/picker';
import { button, element } from './dom';
import { textsFor, type PickerTexts } from './texts';

export interface DialogOptions {
  /** `false` leaves only the picker to choose a date. */
  typing?: boolean;
  /** Replace the built-in texts of the language. */
  texts?: Partial<PickerTexts>;
}

/** The button that opens a picker, and the native dialog that holds it. */
export function dialog(
  { container, field }: PickerParts,
  kind: string,
  onOpen: (box: HTMLDialogElement) => void,
) {
  const icon = element('span', { class: 'lu-date-input__icon', 'aria-hidden': 'true' });
  const trigger = button('lu-date-input__button', '', icon);
  trigger.setAttribute('aria-haspopup', 'dialog');
  const box = element('dialog', { class: `lu-picker lu-${kind}` });
  container.append(trigger, box);
  const mode = field.inputMode;
  let typing = true;
  let locked = false;
  let events: PickerState;

  const place = () => {
    const at = field.getBoundingClientRect();
    const height = box.offsetHeight;
    const below = at.bottom + 4;
    const top =
      below + height > innerHeight && at.top - height - 4 >= 0 ? at.top - height - 4 : below;
    const left = Math.max(4, Math.min(at.left, innerWidth - box.offsetWidth - 4));
    box.style.setProperty(
      '--lu-picker-top',
      `${Math.max(4, Math.min(top, innerHeight - height - 4))}px`,
    );
    box.style.setProperty('--lu-picker-left', `${left}px`);
  };
  const open = () => {
    if (locked || box.open) return;
    // Nothing of the last time is there to take the focus, or to be updated.
    box.replaceChildren();
    box.showModal();
    onOpen(box);
    place();
    events.onOpen?.();
  };
  const close = () => box.close();
  const block = (event: Event) => {
    // Events created by the picker are not marked as cancelable.
    if (!typing && event.cancelable) event.preventDefault();
  };
  const openByPointer = () => {
    if (!typing) open();
  };
  const onKey = (event: KeyboardEvent) => {
    const chooses = events?.list && (event.key === 'Enter' || event.key === ' ');
    if (chooses || (event.key === 'ArrowDown' && (event.altKey || !typing))) {
      event.preventDefault();
      open();
    }
  };
  // The focus stays in the field until the dialog takes it.
  trigger.addEventListener('mousedown', (event) => event.preventDefault());
  trigger.addEventListener('click', open);
  field.addEventListener('beforeinput', block);
  field.addEventListener('click', openByPointer);
  field.addEventListener('keydown', onKey);
  box.addEventListener('click', (event) => {
    // A click on the dialog itself is a click outside its content.
    if (event.target !== box) return;
    // Inside a `<label>`, the browser would repeat the click on the field, which may open it again.
    event.preventDefault();
    close();
  });
  box.addEventListener('close', () => {
    field.focus();
    events.onClose?.();
  });

  return {
    box,
    close,
    update(state: PickerState, options: DialogOptions) {
      events = state;
      typing = !state.list && options.typing !== false;
      locked = state.disabled || state.readOnly;
      trigger.disabled = locked;
      const label = state.list?.label || textsFor(state.locale, options.texts).open;
      trigger.setAttribute('aria-label', label);
      field.inputMode = typing ? mode : 'none';
      if (locked && box.open) close();
    },
    destroy() {
      field.removeEventListener('beforeinput', block);
      field.removeEventListener('click', openByPointer);
      field.removeEventListener('keydown', onKey);
      field.inputMode = mode;
      trigger.remove();
      box.remove();
    },
  };
}
