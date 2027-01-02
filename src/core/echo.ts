// Values written back late by the application, as after a server. The rule is that of `createSync`: while
// the person is in the component, one that it delivered and has not had back yet is such an echo.
// Web Components apply it in the element itself. See overrides/webcomponent/src/core/echo.ts.
import { stillOwed, valueKey } from './codec';
import type { Link } from './field';

/** Notes what is about to be delivered. `value` is the option the application has now. */
export function noteSent(link: Link, output: unknown, value: unknown): void {
  const key = valueKey(output);
  const owed = (link.owed = stillOwed(link.owed || [], link.owedAt));
  link.owedAt = Date.now();
  // Nothing to wait for when the application already has it and no other is on the way.
  const last = owed.length ? owed[owed.length - 1] : valueKey(value);
  // An application that never writes back does not need them all.
  if (key !== last && owed.push(key) > 100) owed.shift();
}

/** Whether the value of the application is an old one, which must not replace what is there. */
export function isLate(
  link: Link,
  value: unknown,
  known: string,
  box: Node | null | undefined,
): boolean {
  const key = valueKey(value);
  // The same value as before is what it was then.
  if (key !== link.heard) {
    link.heard = key;
    const owed = link.owed || [];
    const inside = box?.contains((box.getRootNode() as Document).activeElement);
    // The Angular forms write what they want taken as new, and mark it in what is known.
    const fresh = inside && known !== '\u0000' && stillOwed(owed, link.owedAt).includes(key);
    const at = fresh ? owed.indexOf(key) : -1;
    // The older ones will not come anymore.
    if (at < 0) owed.length = 0;
    else owed.splice(0, at + 1);
    link.late = owed.length > 0 && at >= 0;
  }
  return !!link.late;
}

/** What comes after, as after a form is sent with Enter, is not an echo. */
export function forgetSent(link: Link): void {
  link.owed = [];
}
