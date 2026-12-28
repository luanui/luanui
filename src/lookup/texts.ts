import { languageOf, type Language } from '../core/language';

export interface LookupTexts {
  placeholder: string;
  search: string;
  results: string;
  loading: string;
  failed: string;
  retry: string;
  clear: string;
  cancel: string;
  /** Leaves the search of several choices, which are already made. */
  done: string;
  unchosen: string;
  unavailable: string;
  selected: string;
  advanced: string;
  confirm: string;
  back: string;
  empty(text: string): string;
  short(amount: number): string;
  create(text: string): string;
  remove(label: string): string;
  added(label: string): string;
  removed(label: string): string;
  duplicate(label: string): string;
  refused(text: string): string;
  tooMany(amount: number): string;
  tooFew(amount: number): string;
  hidden(amount: number): string;
}

const builtIn: Record<Language, LookupTexts> = {
  en: {
    placeholder: 'Select…',
    search: 'Search',
    results: 'Results',
    loading: 'Loading…',
    failed: 'The search failed.',
    retry: 'Try again',
    clear: 'Clear',
    cancel: 'Cancel',
    done: 'Done',
    unchosen: 'Choose an option from the list.',
    unavailable: 'This record is not available.',
    selected: 'Selected',
    advanced: 'More search options',
    confirm: 'Confirm',
    back: 'Back',
    empty: (text) => (text ? `No results for “${text}”.` : 'No results.'),
    short: (amount) => `Type at least ${amount} characters.`,
    create: (text) => `Add “${text}”`,
    remove: (label) => `Remove ${label}`,
    added: (label) => `${label} added.`,
    removed: (label) => `${label} removed.`,
    duplicate: (label) => `${label} is already there.`,
    refused: (text) => `“${text}” cannot be added.`,
    tooMany: (amount) => `No more than ${amount}.`,
    tooFew: (amount) => `Add at least ${amount}.`,
    hidden: (amount) => `+${amount} more`,
  },
  pt: {
    placeholder: 'Selecione…',
    search: 'Pesquisar',
    results: 'Resultados',
    loading: 'Carregando…',
    failed: 'A pesquisa falhou.',
    retry: 'Tentar novamente',
    clear: 'Limpar',
    cancel: 'Cancelar',
    done: 'Concluir',
    unchosen: 'Escolha uma opção da lista.',
    unavailable: 'Este registro não está disponível.',
    selected: 'Selecionados',
    advanced: 'Pesquisa avançada',
    confirm: 'Confirmar',
    back: 'Voltar',
    empty: (text) => (text ? `Nenhum resultado para “${text}”.` : 'Nenhum resultado.'),
    short: (amount) => `Digite pelo menos ${amount} caracteres.`,
    create: (text) => `Adicionar “${text}”`,
    remove: (label) => `Remover ${label}`,
    added: (label) => `${label} adicionado.`,
    removed: (label) => `${label} removido.`,
    duplicate: (label) => `${label} já foi adicionado.`,
    refused: (text) => `“${text}” não pode ser adicionado.`,
    tooMany: (amount) => `No máximo ${amount}.`,
    tooFew: (amount) => `Adicione pelo menos ${amount}.`,
    hidden: (amount) => `+${amount}`,
  },
  es: {
    placeholder: 'Seleccione…',
    search: 'Buscar',
    results: 'Resultados',
    loading: 'Cargando…',
    failed: 'La búsqueda falló.',
    retry: 'Reintentar',
    clear: 'Borrar',
    cancel: 'Cancelar',
    done: 'Listo',
    unchosen: 'Elija una opción de la lista.',
    unavailable: 'Este registro no está disponible.',
    selected: 'Seleccionados',
    advanced: 'Búsqueda avanzada',
    confirm: 'Confirmar',
    back: 'Volver',
    empty: (text) => (text ? `Sin resultados para “${text}”.` : 'Sin resultados.'),
    short: (amount) => `Escriba al menos ${amount} caracteres.`,
    create: (text) => `Añadir “${text}”`,
    remove: (label) => `Quitar ${label}`,
    added: (label) => `${label} añadido.`,
    removed: (label) => `${label} quitado.`,
    duplicate: (label) => `${label} ya está.`,
    refused: (text) => `“${text}” no se puede añadir.`,
    tooMany: (amount) => `No más de ${amount}.`,
    tooFew: (amount) => `Añada al menos ${amount}.`,
    hidden: (amount) => `+${amount}`,
  },
};

export const lookupTexts = (locale?: string, own?: Partial<LookupTexts>): LookupTexts => ({
  ...builtIn[languageOf(locale)],
  ...own,
});
