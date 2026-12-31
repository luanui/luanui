import { languageOf } from '../core/language';
import type { SignatureTexts } from './types';

const texts: Record<'en' | 'pt' | 'es', SignatureTexts> = {
  en: {
    signature: 'Signature',
    empty: 'not signed',
    signed: 'signed',
    undo: 'Undo',
    clear: 'Clear',
    type: 'Type your name',
    draw: 'Draw instead',
    required: 'Sign here.',
  },
  pt: {
    signature: 'Assinatura',
    empty: 'sem assinatura',
    signed: 'assinada',
    undo: 'Desfazer',
    clear: 'Limpar',
    type: 'Digitar o nome',
    draw: 'Desenhar',
    required: 'Assine aqui.',
  },
  es: {
    signature: 'Firma',
    empty: 'sin firmar',
    signed: 'firmada',
    undo: 'Deshacer',
    clear: 'Borrar',
    type: 'Escribir el nombre',
    draw: 'Dibujar',
    required: 'Firme aquí.',
  },
};

export const signatureTexts = (
  locale?: string,
  given?: Partial<SignatureTexts>,
): SignatureTexts => ({ ...texts[languageOf(locale)], ...given });
