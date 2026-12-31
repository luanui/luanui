// Places for content a framework draws with its own templates, inside elements the controllers
// create, such as an option of a list. Used by the adapters of the packages.
import type { AttachmentStatus } from '../attachment-input/types';
import type { TableCell, TableColumn } from '../data-table/types';
import { element } from '../pickers/dom';
import type { LookupRecord } from './lookup';

export type TemplateName =
  | 'option'
  | 'selected'
  | 'tag'
  | 'group'
  | 'empty'
  | 'item'
  | 'message'
  | 'cell'
  | 'title'
  | 'failure'
  | 'appointment'
  | 'resource';

export interface TemplateProps {
  record?: LookupRecord;
  /** Title of a group. */
  name?: string;
  /** Text being searched. */
  text?: string;
  /** Whether a tag is a new word. */
  isNew?: boolean;
  /** Of a file of the Attachment Input. */
  status?: AttachmentStatus;
  /** Of a cell or a title of the Data Table. */
  column?: TableColumn;
  value?: unknown;
  /** The cell of a record with a key of its own, whose content stays when the record changes. */
  spot?: string;
  /** Of the failure of the Data Table. */
  retry?: () => void;
}

/** One place to draw in. */
export interface Drawn {
  id: number;
  template: TemplateName;
  props: TemplateProps;
  host: HTMLElement;
}

/** The arguments of a template, for the frameworks whose templates are functions. */
export function templateArgs({ template, props }: Drawn): unknown[] {
  const { record, name, text, isNew, status } = props;
  if (template === 'item') return [record, { status }];
  if (template === 'message') return [record];
  const { column, value, retry } = props;
  if (template === 'cell') return [record, { column, value }];
  if (template === 'title') return [column];
  if (template === 'failure') return [{ retry }];
  if (template === 'option') return [record, { text }];
  if (template === 'tag') return [record, { isNew }];
  if (template === 'group') return [name];
  return template === 'empty' ? [{ text }] : [record];
}

export function createTemplates(changed: (drawn: Drawn[]) => void) {
  let kept: (Drawn & { state: string; taken: boolean })[] = [];
  let shown = '';
  let count = 0;
  let revision = 0;
  let queued = false;
  // Made when first used, since a server has none.
  let observer: MutationObserver | undefined;

  const later = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(flush);
  };

  function flush(): void {
    queued = false;
    // Messages taken off the page with a window of the application are about to come back.
    kept = kept.filter(
      (place) => place.host.isConnected || place.host.closest('.lu-toaster__region'),
    );
    for (const place of kept) {
      place.taken = false;
      // Told when what holds it is taken away, such as by closing a list.
      observer ||= new MutationObserver(later);
      observer.observe(place.host.closest('.lu-lookup, [data-lu-root]')!, {
        childList: true,
        subtree: true,
      });
    }
    const now = `${revision}:${kept.map((place) => place.id)}`;
    if (now === shown) return;
    shown = now;
    changed([...kept]);
  }

  /** What, besides the record, tells that the content must be made again. */
  function stateOf(rest: object): string {
    try {
      return JSON.stringify(rest);
    } catch {
      // Such as a value with a BigInt, or one that holds itself.
      return `new ${count++}`;
    }
  }

  function draw(template: TemplateName, props: TemplateProps): HTMLElement {
    const { record, spot, ...rest } = props;
    const state = stateOf(rest);
    // The same place is used again, so its content is not made twice and images do not blink.
    let place = kept.find(
      (other) =>
        other.template === template &&
        other.props.spot === spot &&
        (spot || (!other.taken && other.props.record === record && other.state === state)),
    );
    if (!place) {
      const host = element('span', { class: 'lu-template' });
      place = { id: count++, template, props, host, state, taken: false };
      kept.push(place);
    } else if (spot && (place.props.record !== record || place.state !== state)) {
      // The template stays, with what it holds such as the focus, and receives what is new.
      Object.assign(place, { props, state });
      revision++;
    }
    place.taken = true;
    later();
    return place.host;
  }

  return {
    /** The functions the components take, which give the place where a template goes. */
    render: {
      renderOption: (record: LookupRecord, { text }: { text: string }) =>
        draw('option', { record, text }),
      renderSelected: (record: LookupRecord) => draw('selected', { record }),
      renderTag: (record: LookupRecord, { isNew }: { isNew: boolean }) =>
        draw('tag', { record, isNew }),
      renderGroup: (name: string) => draw('group', { name }),
      renderEmpty: ({ text }: { text: string }) => draw('empty', { text }),
      // A saved file is changed in place, so its description tells that the content is old.
      renderItem: (record: LookupRecord, { status }: { status: AttachmentStatus }) =>
        draw('item', { record, status, value: record.saved }),
      // A message that changes is a new object, so its content is made again.
      renderMessage: (message: object) => draw('message', { record: message as LookupRecord }),
      renderCell: (row: object, { column, value, spot }: TableCell & { spot?: string }) =>
        draw('cell', { record: row as LookupRecord, column, value, spot }),
      renderAppointment: (appointment: object) =>
        draw('appointment', { record: appointment as LookupRecord }),
      renderResource: (resource: object) => draw('resource', { record: resource as LookupRecord }),
      // By its key, since an application may give its columns anew each time.
      renderTitle: (column: TableColumn) => draw('title', { name: column.key, column }),
      // By the function, which is in the record's place so that another one is another place.
      renderFailure: ({ retry }: { retry: () => void }) =>
        draw('failure', { record: retry as unknown as LookupRecord, retry }),
    },
    destroy(): void {
      observer?.disconnect();
      kept = [];
      shown = '';
      changed([]);
    },
  };
}
