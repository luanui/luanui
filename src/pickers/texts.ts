import { languageOf, type Language } from '../core/language';

export interface PickerTexts {
  open: string;
  previous: string;
  next: string;
  month: string;
  year: string;
  day: string;
  today: string;
  unavailable: string;
  cancel: string;
  confirm: string;
  days(amount: number): string;
  /** Of an input with time, built in with the time itself. */
  time?: string;
  hour?: string;
  minute?: string;
  /** Name of the choice between AM and PM. */
  half?: string;
  /** Names of the months, from January, instead of the ones of the region. */
  months?: string[];
  /** Names of the days of the week, from Sunday, used both short and long. */
  weekdays?: string[];
}

/** Such as "+15 days" and "-1 day", in the words of the language. */
const days = (language: Language) => (amount: number) =>
  new Intl.NumberFormat(language, {
    style: 'unit',
    unit: 'day',
    unitDisplay: 'long',
    signDisplay: 'exceptZero',
  }).format(amount);

const builtIn: Record<Language, PickerTexts> = {
  en: {
    open: 'Choose a date',
    previous: 'Previous month',
    next: 'Next month',
    month: 'Month',
    year: 'Year',
    day: 'Day',
    today: 'Today',
    unavailable: 'Unavailable',
    cancel: 'Cancel',
    confirm: 'Confirm',
    days: days('en'),
  },
  pt: {
    open: 'Escolher data',
    previous: 'Mês anterior',
    next: 'Próximo mês',
    month: 'Mês',
    year: 'Ano',
    day: 'Dia',
    today: 'Hoje',
    unavailable: 'Indisponível',
    cancel: 'Cancelar',
    confirm: 'Confirmar',
    days: days('pt'),
  },
  es: {
    open: 'Elegir fecha',
    previous: 'Mes anterior',
    next: 'Mes siguiente',
    month: 'Mes',
    year: 'Año',
    day: 'Día',
    today: 'Hoy',
    unavailable: 'No disponible',
    cancel: 'Cancelar',
    confirm: 'Confirmar',
    days: days('es'),
  },
};

/** Built-in texts of the language, with the ones of the application over them. */
export const textsFor = (locale?: string, custom?: Partial<PickerTexts>): PickerTexts => ({
  ...builtIn[languageOf(locale)],
  ...custom,
});
