import axe from 'axe-core';
import { describe, expect, test, vi } from 'vitest';
import { clearButton, partStyles } from '../../src/addons/index';
import type { SearchQuery } from '../../src/core/lookup';
import { cities, inSource, settle, wait, type Person, type Screen } from './chooser-run';
import { userEvent } from 'vitest/browser';
import '../../src/styles/lookup.css';

const panel = (screen: Screen) => screen.find<HTMLDialogElement>('.lu-lookup__panel');
const search = (screen: Screen) => screen.find<HTMLInputElement>('.lu-lookup__search');
const status = (screen: Screen) => screen.find('.lu-lookup__status').textContent;
const isOpen = (screen: Screen) => panel(screen).open || panel(screen).matches(':popover-open');

const patients: Person[] = [
  { id: 10, name: 'Maria Silva', details: '01/02/1980', group: 'Adults' },
  { id: 11, name: 'Maria Silva', details: '03/04/1995', group: 'Adults' },
  { id: 12, name: 'Mario Souza', details: '05/06/2015', group: 'Children', disabled: true },
  { id: 13, name: 'Marta Lima', group: 'Children' },
];

const many = Array.from({ length: 100 }, (_, at) => ({ id: at + 1, name: `Record ${at + 1}` }));

/** A server that answers when the test says so. */
function server() {
  const calls: (SearchQuery & {
    answer(result: unknown): Promise<void>;
    fail(): Promise<void>;
  })[] = [];
  return {
    calls,
    search(query: SearchQuery) {
      return new Promise<never>((resolve, reject) => {
        calls.push({
          ...query,
          async answer(result) {
            resolve(result as never);
            await settle();
          },
          async fail() {
            reject(new Error('offline'));
            await settle();
          },
        });
      });
    },
  };
}

inSource('lookup as a select', 'Lookup', (open) => {
  test('opens a panel with a search field and delivers the chosen record', async () => {
    const screen = await open({ options: cities });
    expect(screen.field.placeholder).toBe('Select…');
    await screen.click(screen.field);
    expect(panel(screen).open).toBe(true);
    expect(document.activeElement).toBe(search(screen));
    expect(screen.options()).toEqual(['São Paulo', 'Santos', 'Recife', 'Rio Branco']);
    await screen.press('sao');
    expect(screen.options()).toEqual(['São Paulo']);
    expect(screen.find('mark').textContent).toBe('São');
    await screen.press('{ArrowDown}{Enter}');
    expect(isOpen(screen)).toBe(false);
    expect(screen.field.value).toBe('São Paulo');
    expect(document.activeElement).toBe(screen.field);
    expect(screen.last()).toEqual({
      value: 1,
      record: cities[0],
      reason: null,
      text: 'São Paulo',
    });
    expect(screen.events.onChange).toHaveLength(1);
    expect(screen.events.onOpen).toHaveLength(1);
    expect(screen.events.onClose).toHaveLength(1);
    expect(screen.sent()).toEqual(['1']);
    expect(screen.events.onSearch.at(-1)).toBe('sao');
    expect(screen.events.onResults.length).toBeGreaterThan(0);
  });

  test('moves with the keyboard and keeps the record on Escape', async () => {
    const screen = await open({ options: cities, value: 2 });
    expect(screen.field.value).toBe('Santos');
    await screen.focus();
    await screen.press('{ArrowDown}');
    const active = () =>
      screen.find(`#${search(screen).getAttribute('aria-activedescendant')}`).textContent;
    expect(active()).toBe('Santos');
    await screen.press('{ArrowDown}');
    expect(active()).toBe('Recife');
    await screen.press('{ArrowUp}');
    expect(active()).toBe('Santos');
    await screen.press('{End}');
    expect(active()).toBe('Rio Branco');
    await screen.press('{Home}');
    expect(active()).toBe('São Paulo');
    await screen.press('{PageDown}');
    expect(active()).toBe('Rio Branco');
    await screen.press('{PageUp}');
    expect(active()).toBe('São Paulo');
    expect(screen.find('[role="option"]').getAttribute('aria-posinset')).toBe('1');
    expect(screen.find('[role="option"]').getAttribute('aria-setsize')).toBe('4');
    await screen.press('{Escape}');
    expect(isOpen(screen)).toBe(false);
    expect(screen.field.value).toBe('Santos');
    expect(screen.last()).toBeUndefined();
  });

  test('opens by typing, with what was typed', async () => {
    const screen = await open({ options: cities });
    await screen.focus();
    await screen.press('r');
    expect(search(screen).value).toBe('r');
    expect(screen.options()).toEqual(['Recife', 'Rio Branco']);
    await screen.press('{Escape}');
    await screen.press('{Enter}');
    expect(isOpen(screen)).toBe(true);
    await screen.press('{Enter}');
    expect(isOpen(screen)).toBe(true);
    expect(screen.last()).toBeUndefined();
  });

  test('shows groups, details and disabled options, which cannot be chosen', async () => {
    const screen = await open({ options: patients, keepDetails: true });
    await screen.click(screen.field);
    expect(screen.all('[role="group"]').map((node) => node.getAttribute('aria-label'))).toEqual([
      'Adults',
      'Children',
    ]);
    expect(screen.options()[1]).toBe('Maria Silva03/04/1995');
    expect(screen.all('[role="option"]')[2].getAttribute('aria-disabled')).toBe('true');
    // Pressing an option keeps the focus in the field. Pressing a title of a group does not matter.
    const press = (selector: string) =>
      screen
        .find(selector)
        .dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    expect(press('[role="option"]')).toBe(false);
    expect(press('[role="group"]')).toBe(true);
    screen.all('[role="option"]')[2].click();
    await screen.settle();
    expect(isOpen(screen)).toBe(true);
    await screen.click(screen.all('[role="option"]')[1]);
    expect(screen.last()!.value).toBe(11);
    expect(screen.find('.lu-lookup__details').textContent).toBe('03/04/1995');
    expect(screen.field.getAttribute('aria-describedby')).toBe(
      screen.find('.lu-lookup__details').id,
    );
  });

  test('clears an optional record with the button and the keyboard', async () => {
    const screen = await open({ options: cities, value: 3, addons: [clearButton()] });
    const clear = screen.find<HTMLButtonElement>('.lu-lookup__clear');
    expect(clear.getAttribute('aria-label')).toBe('Clear');
    await screen.click(clear);
    expect(screen.field.value).toBe('');
    expect(screen.last()!.value).toBeNull();
    expect(screen.sent()).toEqual(['']);
    await screen.set({ value: 2 });
    await screen.focus();
    await screen.press('{Delete}');
    expect(screen.field.value).toBe('');
    await screen.press('{Delete}{Shift}');
    expect(screen.events.onValueChange).toHaveLength(2);
  });

  test('a required record cannot be cleared and is asked by the form', async () => {
    const screen = await open({ options: cities, required: true });
    expect(screen.form.checkValidity()).toBe(false);
    await screen.set({ value: 1 });
    expect(screen.form.checkValidity()).toBe(true);
    expect(screen.find<HTMLButtonElement>('.lu-lookup__clear').hidden).toBe(true);
  });

  test('takes records given by the application', async () => {
    const screen = await open({ options: cities, value: cities[2], deliver: 'record' });
    expect(screen.field.value).toBe('Recife');
    await screen.click(screen.field);
    await screen.press('santos{ArrowDown}{Enter}');
    expect(screen.last()!.value).toEqual(cities[1]);
    await screen.set({ value: { id: 2, name: 'Santos, SP' } });
    expect(screen.field.value).toBe('Santos, SP');
    await screen.set({ value: '' });
    expect(screen.field.value).toBe('');
    await screen.set({ value: null });
    expect(screen.field.value).toBe('');
  });

  test('shows the new name of a record when it arrives', async () => {
    const screen = await open({ options: cities, value: 1 });
    await screen.set({ options: [{ id: 1, name: 'Sampa' }, ...cities.slice(1)] });
    await screen.click(screen.field);
    await screen.press('{Escape}');
    expect(screen.field.value).toBe('Sampa');
  });

  test('reads records in the way the application says', async () => {
    const screen = await open({
      options: [{ code: 'sp', city: { name: 'São Paulo' }, uf: 'SP', off: true }, 'Another'],
      fields: {
        id: 'code',
        label: (record: { city: { name: string } }) => record.city.name,
        details: 'uf',
        disabled: 'off',
      },
    });
    await screen.click(screen.field);
    expect(screen.options()).toEqual(['São PauloSP', 'Another']);
    expect(screen.find('[role="option"]').getAttribute('aria-disabled')).toBe('true');
    await screen.click(screen.all('[role="option"]')[1]);
    expect(screen.last()!.value).toBe('Another');
  });

  test('uses its own rule to search and its own content', async () => {
    const screen = await open({
      options: cities,
      match: (record: Person, text: string) => record.name.endsWith(text),
      renderOption: (record: Person, state: { text: string }) =>
        Object.assign(document.createElement('b'), { textContent: record.name + state.text }),
    });
    await screen.click(screen.field);
    await screen.press('o');
    expect(screen.all('[role="option"] b').map((node) => node.textContent)).toEqual([
      'São Pauloo',
      'Rio Brancoo',
    ]);
  });

  test('lets the whole list be replaced', async () => {
    const screen = await open({
      options: cities,
      renderList: ({ records }: { records: Person[] }) => {
        const table = document.createElement('div');
        records.forEach((record, at) => {
          const row = document.createElement('p');
          row.dataset.index = String(at);
          row.textContent = `#${record.id}`;
          table.append(row);
        });
        return table;
      },
    });
    await screen.click(screen.field);
    expect(screen.options()).toEqual(['#1', '#2', '#3', '#4']);
    await screen.press('{ArrowDown}{ArrowDown}{Enter}');
    expect(screen.last()!.value).toBe(2);
  });

  test('offers to add what was not found', async () => {
    const asked: string[] = [];
    const screen = await open({
      options: cities,
      allowCreate: true,
      onCreate: ({ text, choose }: { text: string; choose(record: Person): void }) => {
        asked.push(text);
        choose({ id: 9, name: text });
      },
    });
    await screen.click(screen.field);
    await screen.press('santos');
    expect(screen.all('[data-create]')).toHaveLength(0);
    // Nor with a space around it.
    await screen.press('{Backspace>6/} santos ');
    expect(screen.all('[data-create]')).toHaveLength(0);
    await screen.press('{Backspace>8/}Olinda ');
    expect(screen.options()).toEqual(['Add “Olinda”']);
    expect(status(screen)).toBe('No results for “Olinda”.');
    await screen.press('{ArrowDown}{Enter}');
    expect(asked).toEqual(['Olinda']);
    expect(screen.field.value).toBe('Olinda');
    expect(screen.last()!.value).toBe(9);
  });

  test('has buttons of the application beside the input and in the list', async () => {
    const run = vi.fn();
    const screen = await open({
      options: cities,
      actions: [
        {
          label: 'Open record',
          disabled: (record: Person | null) => !record,
          run: (context: { record: Person }) => run(context.record.name),
        },
        {
          label: 'New city',
          places: ['list'],
          run: (context: {
            text: string;
            choose(record: Person): void;
            search(text?: string): void;
            close(): void;
          }) => {
            run(context.text);
            context.search('rec');
            context.close();
            context.choose({ id: 8, name: 'Natal' });
          },
        },
      ],
    });
    const actions = () => screen.all('.lu-lookup > .lu-lookup__action') as HTMLButtonElement[];
    expect(actions()[0].disabled).toBe(true);
    await screen.click(screen.field);
    await screen.press('san');
    await screen.click('.lu-lookup__footer .lu-lookup__action');
    expect(run).toHaveBeenLastCalledWith('san');
    expect(screen.field.value).toBe('Natal');
    expect(actions()[0].disabled).toBe(false);
    await screen.click(actions()[0]);
    expect(run).toHaveBeenLastCalledWith('Natal');
    await screen.set({ actions: [] });
    expect(actions()).toHaveLength(0);
  });

  test('does not open when disabled or read-only', async () => {
    const screen = await open({ options: cities, value: 1, readOnly: true });
    await screen.click(screen.field);
    await screen.focus();
    await screen.press('{ArrowDown}');
    expect(isOpen(screen)).toBe(false);
    expect(screen.field.readOnly).toBe(true);
    await screen.set({ readOnly: false, disabled: true });
    expect(screen.field.disabled).toBe(true);
    expect(screen.root.hasAttribute('data-disabled')).toBe(true);
    expect(screen.sent()).toEqual([]);
    // What is open closes with it.
    for (const locked of [{ disabled: true }, { readOnly: true }]) {
      await screen.set({ disabled: false, readOnly: false });
      await screen.click(screen.field);
      await screen.set(locked);
      expect(isOpen(screen)).toBe(false);
    }
  });

  test('keeps the focus on a button of the application that updates, also from it', async () => {
    let update = () => {};
    const actions = (label = 'Refresh') => [{ label, run: () => update() }];
    const screen = await open({ options: cities, actions: actions() });
    update = () => void screen.set({ actions: actions() });
    const button = () => screen.find<HTMLButtonElement>('.lu-lookup > .lu-lookup__action');
    button().focus();
    await screen.set({ actions: actions() });
    expect(document.activeElement).toBe(button());
    await screen.press('{Enter}');
    expect(document.activeElement).toBe(button());
    expect(screen.events.onBlur).toHaveLength(0);
    // A button that is another one is drawn again, even from its own press.
    update = () => void screen.set({ actions: actions('Again') });
    await screen.press('{Enter}');
    expect(screen.all('.lu-lookup > .lu-lookup__action').map((node) => node.textContent)).toEqual([
      'Again',
    ]);
  });

  test('goes back to the first value when the form is reset', async () => {
    const screen = await open({ options: cities, value: 1 });
    await screen.click(screen.field);
    await screen.press('rec{ArrowDown}{Enter}');
    expect(screen.field.value).toBe('Recife');
    screen.form.reset();
    await wait(20);
    await settle();
    expect(screen.field.value).toBe('São Paulo');
    expect(screen.last()!.value).toBe(1);
  });

  test('gives the saved identifier again on a reset, while its record is looked for', async () => {
    const screen = await open({ find: () => new Promise(() => {}), search: () => [], value: 1 });
    screen.form.reset();
    await wait(20);
    await settle();
    expect(screen.last()!.value).toBe(1);
    expect(screen.sent()).toEqual(['1']);
  });

  test('tells once when the person arrives and leaves, not while the panel is used', async () => {
    const screen = await open({ options: cities });
    await screen.focus();
    await screen.click(screen.field);
    await screen.press('{Escape}');
    expect(screen.events.onFocus).toHaveLength(1);
    expect(screen.events.onBlur).toHaveLength(0);
    await screen.leave();
    expect(screen.events.onBlur).toHaveLength(1);
  });

  test('closes with a press outside, with Cancel on a phone and with Tab', async () => {
    const screen = await open({ options: cities });
    await screen.click(screen.field);
    panel(screen).click();
    await settle();
    expect(isOpen(screen)).toBe(false);
    await screen.click(screen.field);
    panel(screen).close();
    // The browser tells of a close with the next frame, which a busy machine may take long to draw.
    await settle();
    expect(screen.field.getAttribute('aria-expanded')).toBe('false');
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    await screen.click(screen.field);
    expect(panel(screen).classList.contains('lu-lookup__panel--full')).toBe(true);
    await screen.click('.lu-lookup__cancel');
    expect(isOpen(screen)).toBe(false);
    await screen.set({ fullScreen: false });
    await screen.click(screen.field);
    expect(panel(screen).classList.contains('lu-lookup__panel--full')).toBe(false);
  });

  test('from right to left, the list lines up with the right side of the field', async () => {
    // Narrower than the list.
    const narrow = { rootStyle: 'display:block;width:200px' };
    const screen = await open({ options: cities, fullScreen: false, ...narrow });
    screen.form.dir = 'rtl';
    screen.form.style.cssText = 'width:300px;margin:0 auto';
    const box = (node: Element) => node.getBoundingClientRect();
    await screen.click(screen.field);
    expect(box(panel(screen)).right).toBeCloseTo(box(screen.root).right, 0);
    await screen.press('{Escape}');
    // Without room on its left, it stays inside the window.
    screen.form.style.cssText = 'width:200px';
    await screen.click(screen.field);
    expect(box(panel(screen)).left).toBeCloseTo(4, 0);
  });

  test('follows the language and accepts other texts', async () => {
    const screen = await open({ options: cities, locale: 'pt-BR' });
    expect(screen.field.placeholder).toBe('Selecione…');
    await screen.click(screen.field);
    expect(search(screen).getAttribute('aria-label')).toBe('Pesquisar');
    await screen.press('{Escape}');
    await screen.set({ texts: { placeholder: 'Cidade' } });
    expect(screen.field.placeholder).toBe('Cidade');
    await screen.set({ placeholder: 'Outra' });
    expect(screen.field.placeholder).toBe('Outra');
  });

  test('takes the appearance given by the application', async () => {
    const fieldRef = vi.fn();
    const screen = await open({
      options: cities,
      size: 'large',
      rootClass: 'mine',
      rootStyle: { marginTop: 3 },
      fieldClass: 'its field',
      fieldStyle: 'color: red',
      inputId: 'city',
      describedBy: 'help',
      autoFocus: true,
      invalid: true,
      fieldRef,
      addons: [partStyles({ 'lu-lookup__list': { class: 'striped' } })],
    });
    await wait(20);
    expect(document.activeElement).toBe(screen.field);
    expect(screen.root.dataset.size).toBe('large');
    expect(screen.root.classList.contains('mine')).toBe(true);
    expect(screen.root.style.marginTop).toBe('3px');
    expect(screen.field.classList.contains('its')).toBe(true);
    expect(screen.field.style.color).toBe('red');
    expect(screen.field.id).toBe('city');
    expect(screen.field.getAttribute('aria-describedby')).toBe('help');
    expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    expect(fieldRef).toHaveBeenLastCalledWith(screen.field);
    await screen.click(screen.field);
    expect(screen.find('.lu-lookup__list').classList.contains('striped')).toBe(true);
    screen.remove();
    await settle();
    expect(fieldRef).toHaveBeenLastCalledWith(null);
  });

  test('has no accessibility violation, closed or open', async () => {
    const screen = await open({ options: patients, inputId: 'patient' });
    const label = document.createElement('label');
    label.htmlFor = 'patient';
    label.textContent = 'Patient';
    screen.form.prepend(label);
    const rules = { rules: { region: { enabled: false } } };
    expect((await axe.run(screen.form, rules)).violations).toEqual([]);
    await screen.click(screen.field);
    await screen.press('{ArrowDown}');
    expect((await axe.run(screen.form, rules)).violations).toEqual([]);
  });
});

inSource('lookup as the person types', 'Lookup', (open) => {
  const lookup = { options: cities, mode: 'lookup' };

  test('lists under the input and delivers only what was chosen', async () => {
    const screen = await open(lookup);
    await screen.focus();
    await screen.press('sa');
    expect(panel(screen).matches(':popover-open')).toBe(true);
    expect(document.activeElement).toBe(screen.field);
    expect(screen.options()).toEqual(['São Paulo', 'Santos']);
    expect(screen.last()).toEqual({ value: null, record: null, reason: 'unchosen', text: 's' });
    expect(screen.root.hasAttribute('data-invalid')).toBe(false);
    await screen.press('{ArrowDown}{Enter}');
    expect(screen.field.value).toBe('São Paulo');
    expect(screen.last()!.value).toBe(1);
    expect(isOpen(screen)).toBe(false);
  });

  test('keeps text that was not chosen and says that a choice is missing', async () => {
    const screen = await open(lookup);
    await screen.focus();
    await screen.press('San');
    await screen.leave();
    expect(screen.field.value).toBe('San');
    expect(screen.root.hasAttribute('data-invalid')).toBe(true);
    expect(screen.field.validationMessage).toBe('Choose an option from the list.');
    expect(screen.sent()).toEqual(['']);
    expect(screen.events.onChange.at(-1)).toMatchObject({ value: null, text: 'San' });
    expect(isOpen(screen)).toBe(false);
    await screen.set({ locale: 'en-GB' });
    expect(screen.field.value).toBe('San');
  });

  test('drops the record as soon as its text is edited', async () => {
    const screen = await open({ ...lookup, value: 2 });
    await screen.focus();
    screen.field.setSelectionRange(6, 6);
    await screen.press('{Backspace}');
    expect(screen.last()).toMatchObject({ value: null, reason: 'unchosen' });
    await screen.press('{Control>}a{/Control}{Backspace}');
    expect(screen.last()).toMatchObject({ value: null, reason: null, text: '' });
    await screen.press('{Enter}');
    expect(screen.events.onChange.at(-1)).toMatchObject({ value: null, reason: null });
  });

  test('opens with the arrows and closes with Escape and Tab', async () => {
    const screen = await open({ ...lookup, value: 2 });
    await screen.focus();
    await screen.press('{ArrowDown}');
    expect(screen.options()).toHaveLength(4);
    await screen.press('{Escape}');
    expect(isOpen(screen)).toBe(false);
    await screen.click(screen.field);
    expect(isOpen(screen)).toBe(true);
    await screen.click(screen.field);
    expect(isOpen(screen)).toBe(false);
    await screen.press('{ArrowDown}{Tab}');
    expect(isOpen(screen)).toBe(false);
    expect(screen.field.value).toBe('Santos');
  });

  test('reaches the buttons of the list with the keyboard', async () => {
    const run = vi.fn();
    const screen = await open({
      ...lookup,
      actions: [{ label: 'New city', places: ['list'], run }],
    });
    const button = () => screen.find<HTMLButtonElement>('.lu-lookup__footer button');
    await screen.focus();
    await screen.press('zz{Tab}');
    expect(document.activeElement).toBe(button());
    await screen.press('{Enter}{Shift}');
    expect(run).toHaveBeenCalledTimes(1);
    expect(isOpen(screen)).toBe(true);
    await screen.press('{Escape}');
    expect(isOpen(screen)).toBe(false);
    expect(document.activeElement).toBe(screen.field);
    // Leaving the list closes it.
    await screen.press('{ArrowDown}{Tab}{Tab}');
    expect(isOpen(screen)).toBe(false);
    await screen.focus();
    await screen.press('{ArrowDown}{Shift>}{Tab}{/Shift}');
    expect(isOpen(screen)).toBe(false);
  });

  test('searches again when an input method finishes a character', async () => {
    const screen = await open(lookup);
    await screen.focus();
    screen.field.dispatchEvent(new CompositionEvent('compositionstart'));
    screen.field.value = 's';
    screen.field.dispatchEvent(new InputEvent('input', { isComposing: true, bubbles: true }));
    await settle();
    expect(isOpen(screen)).toBe(false);
    screen.field.value = 'São';
    screen.field.dispatchEvent(new CompositionEvent('compositionend'));
    await settle();
    expect(screen.options()).toEqual(['São Paulo']);
    await screen.press('{Enter}{Shift}');
    expect(screen.last()!.value).toBeNull();
  });

  test('takes the whole screen on a phone, with what was typed', async () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const screen = await open(lookup);
    await screen.click(screen.field);
    expect(panel(screen).open).toBe(true);
    expect(document.activeElement).toBe(search(screen));
    search(screen).dispatchEvent(new CompositionEvent('compositionstart'));
    await screen.press('rec');
    expect(screen.options()).toHaveLength(4);
    search(screen).dispatchEvent(new CompositionEvent('compositionend'));
    await settle();
    await screen.press('{ArrowDown}{Enter}');
    expect(screen.field.value).toBe('Recife');
  });
});

inSource('lookup in a server', 'Lookup', (open) => {
  test('says how many characters are needed and asks only after a pause', async () => {
    const api = server();
    const screen = await open({
      search: api.search,
      delay: 400,
      minChars: 3,
      showInitial: false,
    });
    await screen.click(screen.field);
    expect(status(screen)).toBe('Type at least 3 characters.');
    await screen.press('di');
    expect(api.calls).toHaveLength(0);
    await screen.press('pirona');
    await wait(600);
    expect(api.calls).toHaveLength(1);
    expect(api.calls[0]).toMatchObject({ text: 'dipirona', page: 0, size: 20 });
    expect(status(screen)).toBe('Loading…');
    await api.calls[0].answer([{ id: 1, name: 'Dipirona 500 mg' }]);
    expect(screen.options()).toEqual(['Dipirona 500 mg']);
    expect(status(screen)).toBe('');
  });

  test('ignores and cancels the answer of an older search', async () => {
    const api = server();
    const screen = await open({ search: api.search, delay: 0, showInitial: false });
    await screen.click(screen.field);
    await screen.press('ab');
    await screen.press('c');
    const [older, newer] = api.calls;
    expect(older.signal.aborted).toBe(true);
    await newer.answer([{ id: 2, name: 'New' }]);
    await older.answer([{ id: 1, name: 'Old' }]);
    expect(screen.options()).toEqual(['New']);
    await screen.press('d');
    await screen.press('e');
    await api.calls.at(-2)!.fail();
    expect(screen.events.onError).toHaveLength(0);
  });

  test('shows a failure and repeats the same search', async () => {
    const api = server();
    const screen = await open({ search: api.search, delay: 0 });
    await screen.click(screen.field);
    await screen.press('ana');
    await api.calls.at(-1)!.fail();
    expect(status(screen)).toBe('The search failed.');
    expect(screen.events.onError).toHaveLength(1);
    await screen.click('.lu-lookup__retry');
    expect(api.calls.at(-1)!.text).toBe('ana');
    await api.calls.at(-1)!.answer({ records: [] });
    expect(status(screen)).toBe('No results for “ana”.');
    expect(document.activeElement).toBe(search(screen));
  });

  test('lists the first records when a select opens', async () => {
    const api = server();
    const screen = await open({ search: api.search });
    await screen.click(screen.field);
    expect(api.calls).toMatchObject([{ text: '', page: 0 }]);
    await api.calls[0].answer([{ id: 1, name: 'First' }]);
    expect(screen.options()).toEqual(['First']);
  });

  test('takes a search that answers at once or throws', async () => {
    const screen = await open({
      search: ({ text }: SearchQuery) => {
        if (text === 'x') throw new Error('no');
        return [{ id: 1, name: text }];
      },
      delay: 0,
      minChars: 0,
      showInitial: true,
    });
    await screen.click(screen.field);
    await screen.press('x');
    expect(status(screen)).toBe('The search failed.');
    await screen.press('{Backspace}');
    expect(screen.options()).toHaveLength(1);
  });

  test('loads the next part at the end of the list', async () => {
    const screen = await open({ options: many });
    await screen.click(screen.field);
    expect(screen.options()).toHaveLength(20);
    await screen.press('{End}');
    expect(screen.options()).toHaveLength(40);
    const list = screen.find('.lu-lookup__list');
    list.style.height = '100px';
    list.style.overflow = 'auto';
    list.scrollTop = list.scrollHeight;
    list.dispatchEvent(new Event('scroll'));
    await settle();
    expect(screen.options().length).toBeGreaterThanOrEqual(60);
  });

  test('asks for the record of a saved identifier', async () => {
    const api = server();
    let answer: (records: Person[]) => void = () => {};
    const find = vi.fn(() => new Promise<Person[]>((resolve) => void (answer = resolve)));
    const screen = await open({ search: api.search, find, value: 7 });
    expect(screen.field.value).toBe('Loading…');
    expect(find).toHaveBeenCalledWith([7], expect.any(AbortSignal));
    answer([{ id: 7, name: 'Maria' }]);
    await settle();
    expect(screen.field.value).toBe('Maria');
    expect(screen.sent()).toEqual(['7']);
    await screen.set({ value: 8 });
    answer([]);
    await settle();
    expect(screen.field.value).toBe('This record is not available.');
    expect(screen.field.validationMessage).toBe('This record is not available.');
    expect(screen.sent()).toEqual(['8']);
  });

  test('reports a failure to find a record, and ignores one no longer wanted', async () => {
    const calls: { resolve(records: Person[]): void; reject(error: Error): void }[] = [];
    const find = () =>
      new Promise<Person[]>((resolve, reject) => void calls.push({ resolve, reject }));
    const screen = await open({ find, search: () => [], value: 1 });
    const older = calls.at(-1)!;
    await screen.set({ value: 2 });
    older.reject(new Error('late'));
    older.resolve([]);
    await settle();
    expect(screen.events.onError).toHaveLength(0);
    calls.at(-1)!.reject(new Error('offline'));
    await settle();
    expect(screen.events.onError).toHaveLength(1);
    expect(screen.field.validationMessage).toBe('The search failed.');
    await screen.set({
      find: () => {
        throw new Error('broken');
      },
      value: 3,
    });
    expect(screen.events.onError).toHaveLength(2);
  });

  test('keeps an identifier that the lists do not have', async () => {
    const screen = await open({ options: [], value: 5 });
    expect(screen.field.value).toBe('5');
    await screen.set({ options: cities });
    expect(screen.field.value).toBe('This record is not available.');
    await screen.set({ options: [{ id: 5, name: 'Natal' }] });
    expect(screen.field.value).toBe('Natal');
  });

  test('is valid with a record that a search brought after the find failed', async () => {
    const screen = await open({
      search: () => cities,
      find: () => Promise.reject(new Error('offline')),
      value: 1,
    });
    await screen.click(screen.field);
    await screen.press('{Escape}');
    expect(screen.field.value).toBe('São Paulo');
    expect(screen.field.validationMessage).toBe('');
  });

  test('checks the record again when what it depends on changes', async () => {
    const screen = await open({ options: cities, value: 1, dependsOn: 'SP' });
    await screen.set({ options: cities.slice(2), dependsOn: 'PE' });
    expect(screen.last()).toMatchObject({ value: 1, reason: 'unavailable' });
    expect(screen.sent()).toEqual(['1']);
  });

  test('keeps the chosen record when a search alone cannot check it again', async () => {
    const screen = await open({ search: () => cities, dependsOn: 'SP' });
    await screen.click(screen.field);
    await screen.click(screen.all('[role="option"]')[1]);
    await screen.set({ dependsOn: 'PE' });
    expect(screen.field.value).toBe('Santos');
  });

  test('reports a record that no longer applies, however it is told', async () => {
    // By options that arrive later, after the first choice of the parent.
    const later = await open({ options: cities, value: 1, dependsOn: undefined });
    await later.set({ options: [], dependsOn: 'PE' });
    expect(later.last()).toBeUndefined();
    await later.set({ options: cities.slice(2) });
    expect(later.last()).toMatchObject({ value: 1, reason: 'unavailable' });
    later.remove();
    document.body.innerHTML = '';
    // By `find`.
    let found = [cities[0]];
    const screen = await open({ find: async () => found, value: 1, dependsOn: 'SP' });
    found = [];
    await screen.set({ dependsOn: 'PE' });
    expect(screen.field.value).toBe('This record is not available.');
    expect(screen.last()).toMatchObject({ value: 1, reason: 'unavailable' });
  });
});

describe('lookup without a page', () => {
  test('does nothing before it is mounted', async () => {
    const { updateLookup, unmountLookup } = await import('../../src/lookup/lookup-field');
    const link = {};
    updateLookup(link, {});
    unmountLookup(link);
    expect(link).toEqual({ controller: undefined });
  });
});

test('Web Component: keep-details and allow-create written as attributes are on', async () => {
  await import('../../output/webcomponent/src/index');
  document.body.innerHTML = '<lu-lookup keep-details allow-create></lu-lookup>';
  const host = document.querySelector('lu-lookup') as HTMLElement & {
    options: unknown;
    value: unknown;
  };
  host.options = [{ id: 1, name: 'Ana', details: '01/02/1980' }];
  host.value = 1;
  await settle();
  expect(host.querySelector('.lu-lookup__details')?.textContent).toBe('01/02/1980');
  await userEvent.click(host.querySelector('input')!);
  await userEvent.keyboard('Bia');
  await settle();
  expect(host.querySelector('[data-create]')).not.toBeNull();
  document.body.innerHTML = '';
});

// createSync ignores these in the Masked, Number and Time Range inputs.
inSource('a value written back late to a Lookup', 'Lookup', (open) => {
  const two = [
    { id: 1, name: 'Santos' },
    { id: 2, name: 'Recife' },
  ];

  test('does not replace the record chosen after it', async () => {
    // Quiet: this application writes back only when told to, as one behind a server.
    const screen = await open({ options: two, mode: 'lookup', quiet: true });
    // Still, as a page of a busy computer may stop for longer than a late value is waited for.
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now);
    await screen.focus();
    await screen.press('San');
    await screen.press('{ArrowDown}{Enter}');
    await screen.press('{Control>}a{/Control}Rec');
    await screen.press('{ArrowDown}{Enter}');
    expect(screen.field.value).toBe('Recife');
    // The application, behind a server, now writes back the first change.
    await screen.set({ value: 1 });
    expect(screen.field.value).toBe('Recife');
  });

  test('is taken as new after a while', async () => {
    const screen = await open({ options: two, mode: 'lookup', quiet: true });
    await screen.focus();
    await screen.press('San');
    await screen.press('{ArrowDown}{Enter}');
    await screen.press('{Control>}a{/Control}Rec');
    await screen.press('{ArrowDown}{Enter}');
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + 11_000);
    await screen.set({ value: 1 });
    expect(screen.field.value).toBe('Santos');
  });
});

describe('a list that changes under the person', () => {
  const activeText = (screen: Screen, input: HTMLElement) => {
    const id = input.getAttribute('aria-activedescendant');
    return id ? screen.find(`#${id}`).textContent : '';
  };

  /** The list scrolls, as it does with the stylesheet of the library. */
  function scrolling(screen: Screen) {
    const list = screen.find('.lu-lookup__list');
    list.style.height = '100px';
    list.style.overflow = 'auto';
    return list;
  }

  inSource('a lookup', 'Lookup', (open) => {
    test('a record with the identifier 0 is marked as the chosen one', async () => {
      const options = [
        { id: 1, name: 'One' },
        { id: 0, name: 'Zero' },
      ];
      const screen = await open({ options, value: 0 });
      expect(screen.field.value).toBe('Zero');
      await screen.click(screen.field);
      expect(
        screen.all('[role="option"]').map((node) => node.getAttribute('aria-selected')),
      ).toEqual(['false', 'true']);
      expect(activeText(screen, search(screen))).toBe('Zero');
    });

    test('loading the next part does not scroll back to the active option', async () => {
      const screen = await open({ options: many, value: 2 });
      await screen.click(screen.field);
      const list = scrolling(screen);
      list.scrollTop = list.scrollHeight;
      const before = list.scrollTop;
      list.dispatchEvent(new Event('scroll'));
      await screen.settle();
      expect(screen.options()).toHaveLength(40);
      expect(list.scrollTop).toBeGreaterThanOrEqual(before);
    });

    test('a list renewed while open does not move the cursor to another record', async () => {
      const screen = await open({ options: cities });
      await screen.click(screen.field);
      await screen.press('{ArrowDown}{ArrowDown}');
      expect(activeText(screen, search(screen))).toBe('Santos');
      await screen.set({ options: [{ id: 9, name: 'Aracaju' }, ...cities] });
      await screen.press('{Enter}');
      // Santos, or nothing, but never a record the person did not point at.
      expect([undefined, 2]).toContain(screen.last()?.value);
    });

    test('a renewed list of records without identifiers keeps the cursor on its record', async () => {
      const options = [{ name: 'One' }, { name: 'Two' }];
      const screen = await open({ options });
      await screen.click(screen.field);
      await screen.press('{ArrowDown}{ArrowDown}');
      await screen.set({ options: [{ name: 'Zero' }, ...options] });
      expect(activeText(screen, search(screen))).toBe('Two');
    });

    test('a renewed list keeps the cursor on the option that creates', async () => {
      const screen = await open({ options: cities, allowCreate: true });
      await screen.click(screen.field);
      await screen.press('zz{ArrowDown}');
      await screen.set({ options: cities.slice(1) });
      expect(activeText(screen, search(screen))).toContain('zz');
    });

    test('Tab reaches the buttons of the list in the select mode', async () => {
      const screen = await open({
        options: cities,
        actions: [{ label: 'New city', places: ['list'], run: () => {} }],
      });
      await screen.click(screen.field);
      await screen.press('{Tab}');
      expect(document.activeElement).toBe(screen.find('.lu-lookup__footer button'));
    });

    test('checks the record again when the list of the new dependency arrives later', async () => {
      const screen = await open({ options: cities, value: 1, dependsOn: 'SP' });
      // The parent changes at once, and its list is fetched.
      await screen.set({ dependsOn: 'PE' });
      await screen.set({ options: cities.slice(2) });
      expect(screen.last()).toMatchObject({ value: 1, reason: 'unavailable' });
    });

    test('a new name given in the options is shown with the list closed', async () => {
      const screen = await open({ options: cities, value: 1 });
      await screen.set({ options: [{ id: 1, name: 'Sampa' }, ...cities.slice(1)] });
      expect(screen.field.value).toBe('Sampa');
    });

    test('a message of the field is not given to an action as the typed text', async () => {
      const texts: string[] = [];
      const screen = await open({
        options: cities,
        value: 99,
        actions: [
          { label: 'Register', run: (context: { text: string }) => texts.push(context.text) },
        ],
      });
      expect(screen.field.value).toBe('This record is not available.');
      await screen.click('.lu-lookup > .lu-lookup__action');
      expect(texts).toEqual(['']);
    });

    test('clearing closes the list of the text that was cleared', async () => {
      const screen = await open({ options: cities, mode: 'lookup' });
      await screen.focus();
      await screen.press('re');
      await screen.click('.lu-lookup__clear');
      expect(screen.field.value).toBe('');
      // Closed, or showing what an empty field shows.
      expect(!isOpen(screen) || screen.options().length === 4).toBe(true);
    });

    test('an update with equal records keeps the parts already loaded', async () => {
      const screen = await open({ options: many });
      await screen.click(screen.field);
      await screen.press('{End}');
      expect(screen.options()).toHaveLength(40);
      // As `options={items.map(toOption)}` gives on each render.
      await screen.set({ options: many.map((record) => ({ ...record })) });
      expect(screen.options()).toHaveLength(40);
    });

    test('an update does not erase a character being composed', async () => {
      const screen = await open({ options: cities, mode: 'lookup' });
      await screen.focus();
      screen.field.dispatchEvent(new CompositionEvent('compositionstart'));
      screen.field.value = 's';
      screen.field.dispatchEvent(new InputEvent('input', { isComposing: true, bubbles: true }));
      await screen.set({ invalid: false });
      expect(screen.field.value).toBe('s');
    });

    test('follows the class of the field, replaced or taken back', async () => {
      const screen = await open({ options: cities, fieldClass: 'warning' });
      await screen.set({ fieldClass: 'other' });
      expect(screen.field.classList.contains('warning')).toBe(false);
      await screen.set({ fieldClass: '' });
      expect(screen.field.classList.contains('other')).toBe(false);
      expect(screen.field.classList.contains('warning')).toBe(false);
    });

    test('a failed search in the select mode can be repeated with the keyboard', async () => {
      const screen = await open({
        search: () => Promise.reject(new Error('offline')),
        delay: 0,
      });
      await screen.click(screen.field);
      await screen.press('{Tab}');
      expect(document.activeElement).toBe(screen.find('.lu-lookup__retry'));
    });
  });

  inSource('a value written while a change is told', 'Lookup', (open) => {
    test('takes a value the application writes while it is told of a change', async () => {
      const screen: Screen = await open({
        options: cities,
        value: 1,
        dependsOn: 'SP',
        // The city of the other state is emptied as soon as it is reported.
        onValueChange: (change: { reason: string | null }) => {
          if (change.reason === 'unavailable') void screen.set({ value: '' });
        },
      });
      await screen.set({ options: cities.slice(2), dependsOn: 'PE' });
      await settle();
      expect(screen.field.value).toBe('');
      expect(screen.sent()).toEqual(['']);
    });
  });
});
