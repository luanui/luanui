import type { Style } from '../core/style';
import type { ScheduleTexts } from './texts';

export type { ScheduleTexts, Style };

export type ScheduleView = 'day' | 'week';

/** A professional, a room or anything that has its own column. */
export interface Resource {
  id: string | number;
  name: string;
  /** Used on an appointment of the week view where the name does not fit. */
  shortName?: string;
}

export interface Appointment {
  /** Unique among the appointments. */
  id: string | number;
  /** Moments as ISO text. Without an offset, a reading of the clock of `valueZone`. */
  start: string;
  end: string;
  resource?: string | number;
  title: string;
  /** Cannot be moved. */
  fixed?: boolean;
  /** Anything the template of the application needs. */
  data?: unknown;
}

export interface Period {
  start: string;
  end: string;
}

/** The working hours of a day of the week, as `HH:mm`. */
export interface WorkingDay extends Period {
  breaks?: Period[];
}

/** By day of the week, where 0 is Sunday. A day that is not listed is not worked. */
export type WorkingHours = Partial<Record<number, WorkingDay>>;

/** A free time that was activated. */
export interface Slot {
  start: string;
  end: string;
  resource?: string | number;
  /** Name of the zone of the screen, such as `America/Sao_Paulo`. */
  zone: string;
}

/** An appointment and the time and column the person chose for it. */
export interface Move extends Slot {
  appointment: Appointment;
}

export interface ScheduleProps {
  view?: ScheduleView;
  /** The day shown, as `yyyy-MM-dd`. Today by default. */
  date?: string;
  /** The columns of the day view. */
  resources?: Resource[];
  appointments?: Appointment[];
  /** Asks for the appointments of the visible period. Used instead of `appointments`. */
  load?: (
    period: Period,
    options: { signal: AbortSignal },
  ) => Appointment[] | Promise<Appointment[]>;
  /** The appointments are loaded again when this changes, such as after saving one. */
  dependsOn?: unknown;
  /** First and last visible hours, from 0 to 24. */
  startHour?: number;
  endHour?: number;
  /** Minutes of each free time, from 5 to 120. */
  interval?: number;
  workingHours?: WorkingHours;
  /** 0 is Sunday. Follows the region by default. */
  firstDay?: number;
  /** Zone of what is shown. The one of the device by default. */
  displayZone?: string;
  /** Zone of the moments received without an offset. UTC by default. */
  valueZone?: string;
  /** Zone of the moments delivered. UTC by default. */
  outputZone?: string;
  /** Which time a free time means when the clock shows it twice. */
  repeatedTime?: 'first' | 'second';
  showZone?: boolean;
  movable?: boolean;
  locale?: string;
  size?: 'small' | 'medium' | 'large';
  rootClass?: string;
  rootStyle?: Style;
  /** Replaces the built-in texts. */
  texts?: Partial<ScheduleTexts>;
  /** Content of each appointment. */
  renderAppointment?: (appointment: Appointment) => Node | string;
  /** Content of the title of each column of the day view. */
  renderResource?: (resource: Resource) => Node | string;
  onSlot?: (slot: Slot) => void;
  onOpen?: (appointment: Appointment) => void;
  /** Asked before a move. `false`, or a promise of `false`, refuses it. Save the move here. */
  beforeMove?: (move: Move) => boolean | void | Promise<boolean | void>;
  /** A move was accepted. */
  onMove?: (move: Move) => void;
  onDateChange?: (date: string) => void;
  onViewChange?: (view: ScheduleView) => void;
  onError?: (error: unknown) => void;
}
