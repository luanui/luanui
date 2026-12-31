import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { joinClasses } from '../core/style';
import { mountDataTable, unmountDataTable, updateDataTable } from './table';
import type { DataTableLink } from './table';
import type { DataTableProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-data-table',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function DataTable(props: DataTableProps) {
  const container = useRef<HTMLDivElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    link: {} as DataTableLink,
    get rootClasses(): string {
      return joinClasses('lu-data-table', props.rootClass);
    },
    // The controller does everything in the page, so every target behaves the same.
    refresh() {
      updateDataTable(state.link, {
        columns: props.columns,
        rows: props.rows,
        load: props.load,
        reloadKey: props.reloadKey,
        rowKey: props.rowKey,
        pageSize: props.pageSize,
        pageSizes: props.pageSizes,
        page: props.page,
        sort: props.sort,
        selectable: props.selectable,
        selected: props.selected,
        activatable: props.activatable,
        narrow: props.narrow,
        label: props.label,
        locale: props.locale,
        texts: props.texts,
        rootStyle: props.rootStyle,
        renderCell: props.renderCell,
        renderTitle: props.renderTitle,
        renderEmpty: props.renderEmpty,
        renderFailure: props.renderFailure,
        // Each event is called here, so that Angular sees an event.
        onSelectionChange: (given) => {
          if (props.onSelectionChange) props.onSelectionChange(given);
        },
        onRowActivate: (given) => {
          if (props.onRowActivate) props.onRowActivate(given);
        },
        onSortChange: (given) => {
          if (props.onSortChange) props.onSortChange(given);
        },
        onPageChange: (given) => {
          if (props.onPageChange) props.onPageChange(given);
        },
        onError: (error) => {
          if (props.onError) props.onError(error);
        },
      });
    },
  });

  onMount(() => {
    mountDataTable(state.link, container);
    state.refresh();
  });

  onUnMount(() => {
    unmountDataTable(state.link);
  });

  onUpdate(() => {
    state.refresh();
  }, [
    props.columns,
    props.rows,
    props.load,
    props.reloadKey,
    props.rowKey,
    props.pageSize,
    props.pageSizes,
    props.page,
    props.sort,
    props.selectable,
    props.selected,
    props.activatable,
    props.narrow,
    props.label,
    props.locale,
    props.texts,
    props.rootStyle,
    props.renderCell,
    props.renderTitle,
    props.renderEmpty,
    props.renderFailure,
    props.onSelectionChange,
    props.onRowActivate,
    props.onSortChange,
    props.onPageChange,
    props.onError,
  ]);

  return <div ref={container} class={state.rootClasses} data-size={props.size || 'medium'} />;
}
