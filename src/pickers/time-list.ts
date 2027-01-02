// The list of the Time Select, following the select-only combobox pattern of WAI-ARIA.
// The focus stays in the field, which says which time is active.
import type { Picker, PickerState } from '../core/picker';
import { typeAhead } from '../core/time-list';
import { element, hearOutside } from './dom';

export function timeList(): Picker {
  return {
    type: 'list',
    attach({ container, field, select }) {
      let state: PickerState;
      let active = -1;
      const search = typeAhead();
      let drawn = '';
      let deaf: () => void;
      let from: unknown;
      const id = `lu-list-${Math.random().toString(36).slice(2, 8)}`;
      const box = element('div', { class: 'lu-time-list', role: 'listbox', id, popover: 'manual' });
      container.append(box);
      field.setAttribute('role', 'combobox');
      field.setAttribute('aria-haspopup', 'listbox');
      field.setAttribute('aria-controls', id);
      field.setAttribute('aria-expanded', 'false');

      const isOpen = () => box.matches(':popover-open');
      const choices = () => state.list!.choices;

      function place(): void {
        const at = field.getBoundingClientRect();
        box.style.minWidth = `${at.width}px`;
        const height = box.offsetHeight;
        const below = at.bottom + 4;
        const above = at.top - height - 4;
        const top = below + height > innerHeight && above >= 0 ? above : below;
        const width = box.offsetWidth;
        // From right to left, the right sides line up.
        const left = getComputedStyle(field).direction === 'rtl' ? at.right - width : at.left;
        box.style.left = `${Math.max(4, Math.min(left, innerWidth - width - 4))}px`;
        box.style.top = `${Math.max(4, Math.min(top, innerHeight - height - 4))}px`;
      }

      function activate(index: number): void {
        active = Math.max(-1, Math.min(choices().length - 1, index));
        Array.from(box.children).forEach((item, at) =>
          item.toggleAttribute('data-active', at === active),
        );
        const item = choices()[active] && (box.children[active] as HTMLElement);
        if (!item) return field.removeAttribute('aria-activedescendant');
        field.setAttribute('aria-activedescendant', item.id);
        // Only the list scrolls, never the page.
        const { offsetTop, offsetHeight } = item;
        if (offsetTop < box.scrollTop) box.scrollTop = offsetTop;
        else if (offsetTop + offsetHeight > box.scrollTop + box.clientHeight) {
          box.scrollTop = offsetTop + offsetHeight - box.clientHeight;
        }
      }

      function draw(): void {
        const { render, empty, label } = state.list!;
        box.setAttribute('aria-label', label);
        const key = JSON.stringify([choices(), state.value, empty]);
        // A new function may write something else, even with the same source.
        if (key === drawn && render === from) return;
        drawn = key;
        from = render;
        const items = choices().map(({ value, text, disabled }, index) => {
          const item = element(
            'div',
            {
              class: 'lu-time-list__item',
              role: 'option',
              id: `${id}-${index}`,
              'aria-selected': String(value === state.value),
              'aria-disabled': String(disabled),
            },
            render?.(value) ?? text,
          );
          item.addEventListener('click', () => choose(index));
          return item;
        });
        const nothing = element(
          'div',
          { class: 'lu-time-list__empty', role: 'option', 'aria-disabled': 'true' },
          empty,
        );
        box.replaceChildren(...(items.length ? items : [nothing]));
      }

      /**
       * The chosen time, or without a time the first one that can be chosen. A time that is not
       * in the list leaves none active, so Enter does not replace it.
       */
      const current = () =>
        choices().findIndex((choice) =>
          state.value ? choice.value === state.value : !choice.disabled,
        );

      function open(): void {
        if (isOpen() || state.disabled || state.readOnly) return;
        draw();
        box.showPopover();
        field.setAttribute('aria-expanded', 'true');
        place();
        activate(current());
        addEventListener('scroll', place, true);
        addEventListener('resize', place);
        deaf = hearOutside(container, close);
        state.onOpen?.();
      }

      function close(): void {
        if (isOpen()) box.hidePopover();
        closed();
      }

      /** Also for a list the browser closed, when the field is moved in the page. */
      function closed(): void {
        if (field.getAttribute('aria-expanded') !== 'true') return;
        field.setAttribute('aria-expanded', 'false');
        field.removeAttribute('aria-activedescendant');
        removeEventListener('scroll', place, true);
        removeEventListener('resize', place);
        deaf();
        state.onClose?.();
      }

      function choose(index: number): void {
        const choice = choices()[index];
        if (!choice || choice.disabled) return;
        close();
        select(choice.value);
      }

      /** Makes active the first time that starts with what was typed. */
      function find(key: string): void {
        const index = search(
          choices().map((choice) => choice.text),
          key,
        );
        if (index >= 0) activate(index);
      }

      const moves: Record<string, () => number> = {
        ArrowDown: () => active + 1,
        ArrowUp: () => Math.max(0, active - 1),
        PageDown: () => active + 10,
        PageUp: () => Math.max(0, active - 10),
        Home: () => 0,
        End: () => choices().length - 1,
      };

      const onKey = (event: KeyboardEvent) => {
        const { key } = event;
        // A component may keep a key for the field, as the Time Range does with what is typed.
        const { inField } = event as KeyboardEvent & { inField?: boolean };
        if (inField || event.ctrlKey || event.metaKey) return;
        const finds = /^[\dap]$/i.test(key);
        const chooses = key === 'Enter' || key === ' ' || (key === 'ArrowUp' && event.altKey);
        // Leaving chooses nothing, so a time that is not in the list is never replaced by itself.
        if (key === 'Tab') return close();
        if (!(key in moves) && !finds && !chooses && !(key === 'Escape' && isOpen())) return;
        if (state.disabled || state.readOnly) return;
        event.preventDefault();
        if (key === 'Escape') return close();
        if (!isOpen()) {
          open();
          if (finds) find(key);
          else if (key === 'Home' || key === 'End') activate(moves[key]());
        } else if (chooses) {
          choose(active);
          close();
        } else if (finds) find(key);
        else activate(moves[key]());
      };
      const onClick = () => (isOpen() ? close() : open());
      const onBlur = () => close();
      // The focus stays in the field while the list is pressed or scrolled.
      box.addEventListener('mousedown', (event) => event.preventDefault());
      // Inside a `<label>`, a click on a time would also click the field, and open the list again.
      box.addEventListener('click', (event) => event.preventDefault());
      field.addEventListener('keydown', onKey);
      field.addEventListener('click', onClick);
      field.addEventListener('blur', onBlur);
      field.addEventListener('lu-moved', closed);

      return {
        update(next) {
          // What is active keeps its time, not its position. Without it, nothing is active.
          const kept = state && choices()[active]?.value;
          state = next;
          if (!isOpen()) return;
          if (state.disabled || state.readOnly) return close();
          draw();
          activate(choices().findIndex((choice) => choice.value === kept));
          place();
        },
        destroy() {
          close();
          field.removeEventListener('keydown', onKey);
          field.removeEventListener('click', onClick);
          field.removeEventListener('blur', onBlur);
          field.removeEventListener('lu-moved', closed);
          for (const name of ['role', 'aria-haspopup', 'aria-controls', 'aria-expanded']) {
            field.removeAttribute(name);
          }
          box.remove();
        },
      };
    },
  };
}
