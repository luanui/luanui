import { type Messages, messageFor } from './messages';
import type { Reason } from './reading';

/** Holds what must be undone when a component leaves the page. */
export interface Link {
  /** The value an Angular form wrote last, which a reset of the form goes back to. */
  written?: string;
  stop?: () => void;
  /** A change of the user that was not yet reported as finished. */
  pending?: unknown;
  /** The valid date on screen. Kept here because React effects may hold an older state. */
  date?: string;
  /** Whether there is any text. The field itself may not show it yet. */
  filled?: boolean;
  /** The exact moment on screen, which a reading of the clock shown twice does not tell. */
  moment?: string;
  /** Whether the focus is somewhere in the component. */
  inside?: boolean;
  /** What was delivered to the application and it has not written back, from the oldest. */
  owed?: string[];
  owedAt?: number;
  /** The last value of the application, and whether it came back late. */
  heard?: string;
  late?: boolean;
  /** The last moment the clock showed twice, whose occurrence typing keeps. */
  kept?: number;
}

export function noteShown(link: Link, date: string, text: string, moment?: string): void {
  link.moment = moment;
  link.date = date;
  link.filled = !!text;
}

export function noteKept(link: Link, moment: number | undefined): void {
  link.kept = moment;
}

export const keptOf = (link: Link): number | undefined => link.kept;
export const dateOf = (link: Link): string => link.date || '';
export const momentOf = (link: Link): string | undefined => link.moment;
export const isFilled = (link: Link): boolean => !!link.filled;

export function noteChange(link: Link, change: unknown): void {
  link.pending = change;
}

/** Says whether the focus has just arrived in the component, or just left it. */
export function focusMoved(link: Link, inside: boolean): boolean {
  if (!!link.inside === inside) return false;
  link.inside = inside;
  return true;
}

/** Gives the pending change once, to be reported when the user finishes. */
export function takeChange(link: Link): unknown {
  const change = link.pending;
  link.pending = undefined;
  return change;
}

/** The focus of the picker, its button or its dialog, is still in the component. */
export function hasLeft(container: Element | null | undefined, next: EventTarget | null): boolean {
  return (
    !container || (!container.contains(next as Node) && !container.querySelector('dialog[open]'))
  );
}

const compose = (event: Event) => {
  if ((event as InputEvent).isComposing) event.stopPropagation();
  else if (event.type !== 'input') {
    const done = { bubbles: true, inputType: 'insertText' };
    event.target!.dispatchEvent(new InputEvent('input', done));
  }
};

/**
 * Leaves the text of an input method alone while it is composed, as rewriting it would corrupt it,
 * and hands it over as one input when it is done. The listeners are on an element around the fields,
 * and are added once, as the same function.
 */
export function holdComposition(box: HTMLElement): void {
  box.addEventListener('input', compose, true);
  box.addEventListener('compositionend', compose, true);
}

/** Tells the field when the focus leaves through another part of the component. */
export function followFocus(container: HTMLElement, field: HTMLInputElement): void {
  container.addEventListener('focusout', (event) => {
    const { target, relatedTarget } = event;
    if (target === field || !hasLeft(container, relatedTarget)) return;
    // React listens to focusout, and the others to blur.
    field.dispatchEvent(new FocusEvent('blur', { relatedTarget }));
    field.dispatchEvent(new FocusEvent('focusout', { relatedTarget, bubbles: true }));
  });
}

/** An option written without a value in a template arrives as an empty text in some frameworks. */
export const isOn = (option: unknown): boolean => option === '' || !!option;

/** React wraps browser events. Every target gives the original one to the application. */
export function browserEvent<Type extends Event>(event: Type): Type {
  return (event as unknown as { nativeEvent?: Type }).nativeEvent || event;
}

/** A date chosen in a picker, or given back by a reset, needs no further step from the user. */
export function isFinished(event: Event, field: HTMLInputElement): boolean {
  const { finished } = browserEvent(event) as Event & { finished?: boolean };
  // Inside a shadow root, the document only knows of its host.
  return finished ?? (field.getRootNode() as Document).activeElement !== field;
}

/** Whether the field has the focus of its page, even while another window is used. */
export const isActive = (field: HTMLElement): boolean =>
  // Inside a shadow root, the document only knows of its host.
  (field.getRootNode() as Document).activeElement === field;

/**
 * Writes the text in another form, as when the focus arrives, keeping what is selected. Some
 * browsers select or place the cursor before saying that the field has the focus.
 */
export function keepSelection(field: HTMLInputElement, write: () => void): void {
  const { selectionStart, selectionEnd, value } = field;
  write();
  // A cursor at the end stays at the end. Only the focused field, which some browsers would focus.
  if (field.value !== value && selectionStart! < value.length && isActive(field)) {
    field.setSelectionRange(
      selectionStart,
      selectionEnd === value.length ? field.value.length : selectionEnd,
    );
  }
}

export function erasesForward(event: Event): boolean {
  return (browserEvent(event) as InputEvent).inputType === 'deleteContentForward';
}

/** Some frameworks ask for this before the field is on the page. */
export function showReason(
  field: HTMLInputElement | null | undefined,
  reason: string,
  messages?: Messages,
  locale?: string,
): void {
  if (field) field.setCustomValidity(messageFor(reason as Reason, messages, locale));
}

/**
 * Hears the reset of the forms around a part of a component, also after a Web Component is moved
 * into or out of a shadow root. Gives what stops it.
 */
export function hearReset(node: Node, heard: (event: Event) => void): () => void {
  let root: Node;
  const listen = () => {
    root?.removeEventListener('reset', heard);
    root = node.getRootNode();
    root.addEventListener('reset', heard);
  };
  listen();
  node.addEventListener('lu-moved', listen);
  return () => {
    node.removeEventListener('lu-moved', listen);
    root.removeEventListener('reset', heard);
  };
}

/** Puts the initial value back when the form is reset, as a change made by the user. */
export function followReset(link: Link, field: HTMLInputElement, initial: string): void {
  const onReset = (event: Event) => {
    if (event.target !== field.form) return;
    // The browser resets its own fields after this event, unless the application prevents it.
    setTimeout(() => {
      if (event.defaultPrevented || !link.stop) return;
      // What a form of Angular wrote last is its default, and may arrive after the field.
      field.value = link.written ?? initial;
      // Marked, so that what the text does not show of the initial value can be kept.
      field.dispatchEvent(Object.assign(new Event('input', { bubbles: true }), { reset: true }));
    });
  };
  const stop = hearReset(field, onReset);
  link.stop = () => {
    stop();
    link.stop = undefined;
  };
}

export function stopFollowing(link: Link): void {
  if (link.stop) link.stop();
}
