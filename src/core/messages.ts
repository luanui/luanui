import { languageOf, type Language } from './language';
import type { Reason } from './reading';

export type Messages = Partial<Record<Reason, string>>;

const defaults: Record<Language, Record<string, string>> = {
  en: {
    incomplete: 'Complete the date.',
    impossible: 'This date does not exist.',
    'before-min': 'This date is too early.',
    'after-max': 'This date is too late.',
    unavailable: 'This date is not available.',
    'off-interval': 'This time is not one of the allowed ones.',
    unreadable: 'The saved date could not be read.',
    failed: 'This date could not be processed.',
  },
  pt: {
    incomplete: 'Complete a data.',
    impossible: 'Esta data não existe.',
    'before-min': 'Esta data é anterior ao permitido.',
    'after-max': 'Esta data é posterior ao permitido.',
    unavailable: 'Esta data não está disponível.',
    'off-interval': 'Este horário não é um dos permitidos.',
    unreadable: 'Não foi possível ler a data salva.',
    failed: 'Não foi possível processar esta data.',
  },
  es: {
    incomplete: 'Complete la fecha.',
    impossible: 'Esta fecha no existe.',
    'before-min': 'Esta fecha es anterior a la permitida.',
    'after-max': 'Esta fecha es posterior a la permitida.',
    unavailable: 'Esta fecha no está disponible.',
    'off-interval': 'Este horario no es uno de los permitidos.',
    unreadable: 'No se pudo leer la fecha guardada.',
    failed: 'No se pudo procesar esta fecha.',
  },
};

export function messageFor(reason: Reason | '', messages?: Messages, locale?: string): string {
  if (!reason) return '';
  return (messages && messages[reason]) || defaults[languageOf(locale)][reason];
}
