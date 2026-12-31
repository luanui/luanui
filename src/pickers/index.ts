// Each picker is separate, so an application only receives the ones it imports.
import type { Picker } from '../core/picker';

export { calendar } from './calendar';
export { dayShortcuts } from './shortcuts';
export type { ShortcutOptions } from './shortcuts';
export type { PickerTexts } from './texts';
export type { CalendarActions, CalendarDay, CalendarOptions } from './calendar';
export { timeList } from './time-list';
export { timeSlots } from './time-slots';
export type { TimeSlotsOptions } from './time-slots';
export type { TimeSlots } from '../core/picker';
export { wheels } from './wheels';
export type { WheelsOptions } from './wheels';

/**
 * One picker on phones and another elsewhere, decided when the input starts. On a server, which has
 * no screen, it gives the other one.
 */
export function byDevice(
  phone: Picker,
  other: Picker,
  query = '(pointer: coarse) and (max-width: 599px)',
): Picker {
  return typeof matchMedia === 'function' && matchMedia(query).matches ? phone : other;
}
