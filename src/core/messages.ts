import type { Reason } from './reading';

export type Messages = Partial<Record<Reason, string>>;

const defaults: Record<string, string> = {
  incomplete: 'Complete the date.',
  impossible: 'This date does not exist.',
  'before-min': 'This date is too early.',
  'after-max': 'This date is too late.',
  unavailable: 'This date is not available.',
  unreadable: 'The saved date could not be read.',
};

export function messageFor(reason: Reason | '', messages?: Messages): string {
  if (!reason) return '';
  return (messages && messages[reason]) || defaults[reason];
}
