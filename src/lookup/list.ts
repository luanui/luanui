// The options of a search, following the listbox pattern of WAI-ARIA. The focus stays in the text
// field, which says which option is active.
import { keyOf, matchRange, type Accessors, type LookupRecord } from '../core/lookup';
import { element } from '../pickers/dom';
import type { ChooserConfig, ListView } from './types';

export interface ListContent extends ListView {
  access: Accessors;
  selected(record: LookupRecord): boolean;
  renderOption?: ChooserConfig['renderOption'];
  renderList?: ChooserConfig['renderList'];
  renderGroup?: ChooserConfig['renderGroup'];
  /** Text of the option that adds what was not found, or an empty text. */
  create: string;
}

/** What has its own use inside content given by the application. */
export const CONTROLS = 'a[href], button, input, select, textarea, label';

/** The name with the searched part marked. Nothing of it is read as code. */
function highlighted(label: string, text: string): (Node | string)[] {
  const range = matchRange(label, text);
  if (!range) return [label];
  const [start, end] = range;
  return [label.slice(0, start), element('mark', {}, label.slice(start, end)), label.slice(end)];
}

export function createList(
  box: HTMLElement,
  input: () => HTMLElement,
  on: { choose(record: LookupRecord): void; create?(): void; end(): void },
) {
  const id = `lu-list-${Math.random().toString(36).slice(2, 8)}`;
  box.id = id;
  box.setAttribute('role', 'listbox');
  let nodes: HTMLElement[] = [];
  let content: ListContent | undefined;
  let active = -1;

  function activate(index: number): void {
    active = Math.max(-1, Math.min(nodes.length - 1, index));
    nodes.forEach((node, at) => node.toggleAttribute('data-active', at === active));
    const node = nodes[active];
    if (!node) return input().removeAttribute('aria-activedescendant');
    input().setAttribute('aria-activedescendant', node.id);
    node.scrollIntoView({ block: 'nearest' });
  }

  function choose(index: number): boolean {
    const node = nodes[index];
    if (!node || node.getAttribute('aria-disabled') === 'true') return false;
    if (node.hasAttribute('data-create')) on.create!();
    else on.choose(content!.records[Number(node.dataset.index)]);
    return true;
  }

  function option(record: LookupRecord, index: number): HTMLElement {
    const { access, renderOption, text } = content!;
    const details = access.details(record);
    const node = element('div', { class: 'lu-lookup__option', 'data-index': index });
    if (renderOption) node.append(renderOption(record, { text }));
    else {
      const label = highlighted(access.label(record), text);
      node.append(element('span', { class: 'lu-lookup__label' }, ...label));
      if (details) node.append(element('span', { class: 'lu-lookup__extra' }, details));
    }
    return node;
  }

  function build(): Node[] {
    const { records, access, renderList, renderGroup } = content!;
    if (renderList) {
      const { text, more, status } = content!;
      return [renderList({ records, text, more, status })];
    }
    const children: HTMLElement[] = [];
    let group = '';
    let holder: HTMLElement | undefined;
    records.forEach((record, index) => {
      const name = access.group(record);
      if (name !== group) {
        group = name;
        holder = undefined;
        if (name) {
          const title = element('div', { class: 'lu-lookup__group-name', role: 'presentation' });
          title.append(renderGroup?.(name) ?? name);
          holder = element('div', { class: 'lu-lookup__group', role: 'group', 'aria-label': name });
          holder.append(title);
          children.push(holder);
        }
      }
      if (holder) holder.append(option(record, index));
      else children.push(option(record, index));
    });
    return children;
  }

  box.addEventListener('click', (event) => {
    const target = event.target as Element;
    const node = target.closest<HTMLElement>('[role="option"]');
    const control = target.closest(CONTROLS);
    // A button or a link inside an option does its own work.
    if (node && (control === node || !node.contains(control))) choose(nodes.indexOf(node));
  });
  // The focus stays in the text field while options are pressed, so the next search can be typed.
  box.addEventListener('mousedown', (event) => {
    if ((event.target as Element).closest('[role="option"], a[href], button'))
      event.preventDefault();
  });
  box.addEventListener('scroll', () => {
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 40) on.end();
  });

  const moves: Record<string, () => number> = {
    ArrowDown: () => active + 1,
    ArrowUp: () => Math.max(0, active - 1),
    PageDown: () => active + 10,
    PageUp: () => Math.max(0, active - 10),
    Home: () => 0,
    End: () => nodes.length - 1,
  };

  return {
    id,
    draw(next: ListContent): void {
      const same = content?.text === next.text;
      // What an option stands for: its record, by the identifier when it has one, or the creation.
      const stands = (node: HTMLElement, records: LookupRecord[]) => {
        const record = records[Number(node.dataset.index)];
        return record === undefined ? null : keyOf(next.access.id(record)) || record;
      };
      // The same option stays active, wherever it is now.
      const held = same && nodes[active] ? stands(nodes[active], content!.records) : undefined;
      const top = same ? box.scrollTop : 0;
      content = next;
      const children = build();
      if (next.create) {
        const add = element('div', { class: 'lu-lookup__option', 'data-create': '' }, next.create);
        children.push(add);
      }
      box.replaceChildren(...children);
      nodes = Array.from(box.querySelectorAll<HTMLElement>('[data-index], [data-create]'));
      const kept =
        held === undefined ? -1 : nodes.findIndex((node) => stands(node, next.records) === held);
      nodes.forEach((node, at) => {
        const record = next.records[Number(node.dataset.index)];
        const real = node.dataset.index !== undefined;
        node.id = `${id}-${at}`;
        node.setAttribute('role', 'option');
        node.setAttribute('aria-selected', String(real && next.selected(record)));
        node.setAttribute('aria-disabled', String(real && next.access.disabled(record)));
        node.setAttribute('aria-posinset', String(at + 1));
        node.setAttribute('aria-setsize', String(next.more ? -1 : nodes.length));
      });
      activate(kept);
      // After it, so the list does not go back to the active option.
      box.scrollTop = top;
    },
    /** Makes the chosen option active, to start from it. */
    start(): void {
      activate(nodes.findIndex((node) => node.getAttribute('aria-selected') === 'true'));
    },
    /** Moves with a key of the pattern. Says whether the key is one of them. */
    move(key: string): boolean {
      if (!(key in moves)) return false;
      activate(moves[key]());
      if (active >= nodes.length - 1) on.end();
      return true;
    },
    chooseActive: () => choose(active),
    clear(): void {
      content = undefined;
      box.replaceChildren();
      nodes = [];
      activate(-1);
    },
  };
}
