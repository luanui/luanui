import { languageOf } from '../core/language';

/** Words between braces, such as `{total}`, are replaced with their values. */
export interface TableTexts {
  /** Name of the area that scrolls, when the table has no `label`. */
  table: string;
  loading: string;
  empty: string;
  failed: string;
  retry: string;
  /** Before what identifies the record, in the name of its checkbox. */
  select: string;
  selectAll: string;
  /** Has `{count}`. */
  selected: string;
  pageSize: string;
  pages: string;
  first: string;
  previous: string;
  next: string;
  last: string;
  /** Has `{page}` and `{pages}`. */
  page: string;
  /** Has `{from}`, `{to}` and `{total}`. */
  range: string;
  /** Said after sorting. Both have `{column}`. */
  ascending: string;
  descending: string;
}

const texts: Record<'en' | 'pt' | 'es', TableTexts> = {
  en: {
    table: 'Table',
    loading: 'Loading…',
    empty: 'No records found.',
    failed: 'The records could not be loaded.',
    retry: 'Try again',
    select: 'Select',
    selectAll: 'Select all on this page',
    selected: '{count} selected',
    pageSize: 'Rows per page',
    pages: 'Pages',
    first: 'First page',
    previous: 'Previous page',
    next: 'Next page',
    last: 'Last page',
    page: 'Page {page} of {pages}',
    range: '{from}–{to} of {total}',
    ascending: 'Sorted by {column}, ascending.',
    descending: 'Sorted by {column}, descending.',
  },
  pt: {
    table: 'Tabela',
    loading: 'Carregando…',
    empty: 'Nenhum registro encontrado.',
    failed: 'Não foi possível carregar os registros.',
    retry: 'Tentar novamente',
    select: 'Selecionar',
    selectAll: 'Selecionar todos desta página',
    selected: 'Selecionados: {count}',
    pageSize: 'Linhas por página',
    pages: 'Páginas',
    first: 'Primeira página',
    previous: 'Página anterior',
    next: 'Próxima página',
    last: 'Última página',
    page: 'Página {page} de {pages}',
    range: '{from}–{to} de {total}',
    ascending: 'Ordenado por {column}, crescente.',
    descending: 'Ordenado por {column}, decrescente.',
  },
  es: {
    table: 'Tabla',
    loading: 'Cargando…',
    empty: 'No se encontraron registros.',
    failed: 'No se pudieron cargar los registros.',
    retry: 'Reintentar',
    select: 'Seleccionar',
    selectAll: 'Seleccionar todos de esta página',
    selected: 'Seleccionados: {count}',
    pageSize: 'Filas por página',
    pages: 'Páginas',
    first: 'Primera página',
    previous: 'Página anterior',
    next: 'Página siguiente',
    last: 'Última página',
    page: 'Página {page} de {pages}',
    range: '{from}–{to} de {total}',
    ascending: 'Ordenado por {column}, ascendente.',
    descending: 'Ordenado por {column}, descendente.',
  },
};

export const tableTexts = (locale?: string, given?: Partial<TableTexts>): TableTexts => ({
  ...texts[languageOf(locale)],
  ...given,
});
