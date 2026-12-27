// Places for content a framework draws with its own templates, inside elements the controllers
// create, such as an option of a list. Used by the adapters of the packages.
import { element } from '../pickers/dom';
import type { LookupRecord } from './lookup';

export type TemplateName = 'option' | 'selected' | 'tag' | 'group' | 'empty';

export interface TemplateProps {
  record?: LookupRecord;
  /** Title of a group. */
  name?: string;
  /** Text being searched. */
  text?: string;
  /** Whether a tag is a new word. */
  isNew?: boolean;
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
  const { record, name, text, isNew } = props;
  if (template === 'option') return [record, { text }];
  if (template === 'tag') return [record, { isNew }];
  if (template === 'group') return [name];
  return template === 'empty' ? [{ text }] : [record];
}

export function createTemplates(changed: (drawn: Drawn[]) => void) {
  let kept: (Drawn & { state: string; taken: boolean })[] = [];
  let shown = '';
  let count = 0;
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
    kept = kept.filter((place) => place.host.isConnected);
    for (const place of kept) {
      place.taken = false;
      // Told when what holds it is taken away, such as by closing a list.
      observer ||= new MutationObserver(later);
      observer.observe(place.host.closest('.lu-lookup')!, { childList: true, subtree: true });
    }
    const now = kept.map((place) => place.id).join();
    if (now === shown) return;
    shown = now;
    changed([...kept]);
  }

  function draw(template: TemplateName, props: TemplateProps): HTMLElement {
    const { record, ...rest } = props;
    const state = JSON.stringify(rest);
    // The same place is used again, so its content is not made twice and images do not blink.
    let place = kept.find(
      (other) =>
        !other.taken &&
        other.template === template &&
        other.props.record === record &&
        other.state === state,
    );
    if (!place) {
      const host = element('span', { class: 'lu-template' });
      place = { id: count++, template, props, host, state, taken: false };
      kept.push(place);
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
    },
    destroy(): void {
      observer?.disconnect();
      kept = [];
      shown = '';
      changed([]);
    },
  };
}
