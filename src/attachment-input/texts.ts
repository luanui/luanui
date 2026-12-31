import { languageOf } from '../core/language';

export interface AttachmentTexts {
  /** In the area that opens the chooser. */
  choose: string;
  /** In the same area, with room for more than one. */
  chooseMany: string;
  list: string;
  remove: string;
  cancel: string;
  retry: string;
  open: string;
  added: string;
  removed: string;
  sending: string;
  failed: string;
  canceled: string;
  reduced: string;
  required: string;
  busy: string;
  unsent: string;
  type: string;
  size: string;
  total: string;
  count: string;
  empty: string;
  folder: string;
  repeated: string;
  content: string;
  photo: string;
}

const texts: Record<'en' | 'pt' | 'es', AttachmentTexts> = {
  en: {
    choose: 'Choose a file or drop it here',
    chooseMany: 'Choose files or drop them here',
    list: 'Files',
    remove: 'Remove',
    cancel: 'Cancel',
    retry: 'Try again',
    open: 'Open',
    added: 'added',
    removed: 'removed',
    sending: 'Sending',
    failed: 'Not sent',
    canceled: 'Canceled',
    reduced: 'Image reduced',
    required: 'Choose a file.',
    busy: 'Wait until the files are sent.',
    unsent: 'A file was not sent. Try again or remove it.',
    type: 'This type of file is not accepted.',
    size: 'This file is too large.',
    total: 'The files together are too large.',
    count: 'There are too many files.',
    empty: 'This file is empty.',
    folder: 'Folders are not accepted.',
    repeated: 'This file is already in the list.',
    content: 'This file is not accepted.',
    photo: 'This image could not be prepared.',
  },
  pt: {
    choose: 'Escolha um arquivo ou solte aqui',
    chooseMany: 'Escolha arquivos ou solte aqui',
    list: 'Arquivos',
    remove: 'Remover',
    cancel: 'Cancelar',
    retry: 'Tentar novamente',
    open: 'Abrir',
    added: 'adicionado',
    removed: 'removido',
    sending: 'Enviando',
    failed: 'Não enviado',
    canceled: 'Cancelado',
    reduced: 'Imagem reduzida',
    required: 'Escolha um arquivo.',
    busy: 'Aguarde o envio dos arquivos.',
    unsent: 'Um arquivo não foi enviado. Tente novamente ou remova.',
    type: 'Este tipo de arquivo não é aceito.',
    size: 'Este arquivo é grande demais.',
    total: 'Os arquivos juntos são grandes demais.',
    count: 'Há arquivos demais.',
    empty: 'Este arquivo está vazio.',
    folder: 'Pastas não são aceitas.',
    repeated: 'Este arquivo já está na lista.',
    content: 'Este arquivo não é aceito.',
    photo: 'Não foi possível preparar esta imagem.',
  },
  es: {
    choose: 'Elija un archivo o suéltelo aquí',
    chooseMany: 'Elija archivos o suéltelos aquí',
    list: 'Archivos',
    remove: 'Quitar',
    cancel: 'Cancelar',
    retry: 'Reintentar',
    open: 'Abrir',
    added: 'añadido',
    removed: 'quitado',
    sending: 'Enviando',
    failed: 'No enviado',
    canceled: 'Cancelado',
    reduced: 'Imagen reducida',
    required: 'Elija un archivo.',
    busy: 'Espere a que se envíen los archivos.',
    unsent: 'Un archivo no se envió. Reintente o quítelo.',
    type: 'Este tipo de archivo no se acepta.',
    size: 'Este archivo es demasiado grande.',
    total: 'Los archivos juntos son demasiado grandes.',
    count: 'Hay demasiados archivos.',
    empty: 'Este archivo está vacío.',
    folder: 'No se aceptan carpetas.',
    repeated: 'Este archivo ya está en la lista.',
    content: 'Este archivo no se acepta.',
    photo: 'No se pudo preparar esta imagen.',
  },
};

export const attachmentTexts = (
  locale?: string,
  given?: Partial<AttachmentTexts>,
): AttachmentTexts => ({ ...texts[languageOf(locale)], ...given });
