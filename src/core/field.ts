import { type Messages, messageFor } from './messages';
import type { Reason } from './reading';

/** Holds what must be undone when a component leaves the page. */
export interface Link {
  stop?: () => void;
}

/** An option written without a value in a template arrives as an empty text in some frameworks. */
export const isOn = (option: unknown): boolean => option === '' || !!option;

/** React wraps browser events. Every target gives the original one to the application. */
export function browserEvent<Type extends Event>(event: Type): Type {
  return (event as unknown as { nativeEvent?: Type }).nativeEvent || event;
}

export function erasesForward(event: Event): boolean {
  return (browserEvent(event) as InputEvent).inputType === 'deleteContentForward';
}

/** Some frameworks ask for this before the field is on the page. */
export function showReason(
  field: HTMLInputElement | null | undefined,
  reason: string,
  messages?: Messages,
): void {
  if (field) field.setCustomValidity(messageFor(reason as Reason, messages));
}

/** Puts the initial value back when the form is reset, as a change made by the user. */
export function followReset(link: Link, field: HTMLInputElement, initial: string): void {
  const root = field.getRootNode();
  const onReset = (event: Event) => {
    if (event.target !== field.form) return;
    // The browser resets its own fields after this event, unless the application prevents it.
    setTimeout(() => {
      if (event.defaultPrevented || !link.stop) return;
      field.value = initial;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  root.addEventListener('reset', onReset);
  link.stop = () => {
    root.removeEventListener('reset', onReset);
    link.stop = undefined;
  };
}

export function stopFollowing(link: Link): void {
  if (link.stop) link.stop();
}
