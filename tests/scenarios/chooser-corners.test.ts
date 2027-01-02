// Less common paths: late answers, input methods, forms of others and lists near the edge.
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { subSearch, type SubSearchApi } from '../../src/lookup/sub-search';
import { cities, inSource, settle, wait, type Person, type Screen } from './chooser-run';

const panel = (screen: Screen) => screen.find<HTMLDialogElement>('.lu-lookup__panel');
const isOpen = (screen: Screen) => panel(screen).open || panel(screen).matches(':popover-open');
const tags = (screen: Screen) => screen.all('.lu-tag__label').map((node) => node.textContent);

/** A search for identifiers that answers when the test says so. */
function finder() {
  const calls: { resolve(records: Person[]): void; reject(error: Error): void }[] = [];
  const find = vi.fn(
    () => new Promise<Person[]>((resolve, reject) => void calls.push({ resolve, reject })),
  );
  return { calls, find };
}

const send = (node: Element, type: string, init: EventInit & object = {}) => {
  const Kind = type.startsWith('key') ? KeyboardEvent : InputEvent;
  const event = new Kind(type, { bubbles: true, cancelable: true, ...init });
  node.dispatchEvent(event);
  return event;
};

inSource('corners of the Lookup', 'Lookup', (open) => {
  test('ignores an answer that arrives late, and asks once for what is missing', async () => {
    const api = finder();
    const screen = await open({ find: api.find, value: 1 });
    const older = api.calls.at(-1)!;
    await screen.set({ value: 2 });
    older.resolve([{ id: 1, name: 'Late' }]);
    await settle();
    expect(screen.field.value).toBe('Loading…');
    api.calls.at(-1)!.resolve([]);
    await settle();
    const times = api.find.mock.calls.length;
    await screen.set({ size: 'small' });
    await screen.set({ placeholder: 'x' });
    expect(api.find).toHaveBeenCalledTimes(times);
  });

  test('keeps a record that is still there when what it depends on changes', async () => {
    const screen = await open({ options: cities, value: 1, dependsOn: 1 });
    await screen.set({ dependsOn: 2 });
    expect(screen.field.value).toBe('São Paulo');
    expect(screen.last()).toBeUndefined();
  });

  test('keeps the typed text through Enter, the arrows and more typing', async () => {
    const screen = await open({ options: cities, mode: 'lookup' });
    await screen.focus();
    await screen.press('sa{Escape}{Enter}');
    expect(screen.events.onChange).toHaveLength(1);
    await screen.press('n');
    expect(screen.field.value).toBe('san');
    await screen.press('{Escape}{ArrowDown}');
    expect(screen.options()).toEqual(['Santos']);
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    panel(screen).dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
    send(screen.field, 'keydown', { key: 'Enter', isComposing: true });
    expect(screen.field.value).toBe('san');
  });

  test('takes back what is put in a select by anything else', async () => {
    const screen = await open({ options: cities, value: 2 });
    screen.field.value = 'other';
    send(screen.field, 'input');
    expect(screen.field.value).toBe('Santos');
  });

  test('opens above a field near the bottom, or at the top without room', async () => {
    const screen = await open({ options: cities });
    screen.form.style.cssText = 'position: fixed; bottom: 0';
    await screen.click(screen.field);
    const set = (name: string) => panel(screen).style.getPropertyValue(`--lu-lookup-${name}`);
    expect(set('top')).toBe('auto');
    expect(parseFloat(set('bottom'))).toBeGreaterThan(0);
    await screen.press('{Escape}');
    screen.form.style.cssText = '';
    await screen.click(screen.field);
    expect(set('bottom')).toBe('auto');
    expect(parseFloat(set('top'))).toBeGreaterThan(0);
  });

  test('makes the chosen record active when a server answers', async () => {
    const screen = await open({ search: async () => cities, delay: 0, value: cities[2] });
    await screen.click(screen.field);
    expect(screen.find('[data-active]').textContent).toBe('Recife');
  });

  test('takes an empty part as the end, whatever the server says', async () => {
    const search = vi.fn(async ({ page }: { page: number }) => ({
      records: page ? [] : cities.slice(0, 1),
      // Ends the loop, so that a failure does not hang the test.
      more: page < 20,
    }));
    const screen = await open({ search, delay: 0 });
    screen.find('.lu-lookup__list').style.cssText = 'height: 300px; overflow: auto';
    await screen.click(screen.field);
    await wait(50);
    expect(search).toHaveBeenCalledTimes(2);
  });

  test('tells nothing of a record created after it is removed, and fails on a wrong answer', async () => {
    let choose!: (city: Person) => void;
    const screen = await open({
      options: cities,
      allowCreate: true,
      onCreate: (request: { choose: typeof choose }) => (choose = request.choose),
    });
    await screen.click(screen.field);
    await screen.press('zzz{ArrowDown}{Enter}');
    screen.remove();
    choose(cities[0]);
    expect(screen.events.onValueChange).toHaveLength(0);
    const other = await open({ find: async () => ({}) as never, value: 1 });
    expect(other.events.onError).toHaveLength(1);
    expect(other.field.value).not.toContain('Loading');
  });

  test('loads until the list can scroll', async () => {
    const options = Array.from({ length: 30 }, (_, at) => `Item ${at}`);
    const screen = await open({ options, pageSize: 2 });
    const list = screen.find('.lu-lookup__list');
    list.style.cssText = 'height: 80px; overflow: auto';
    await screen.click(screen.field);
    expect(screen.options().length).toBeGreaterThan(2);
    expect(screen.options().length).toBeLessThan(30);
  });

  test('shows the records of a list replaced while it is open', async () => {
    const screen = await open({ options: cities.slice(0, 1) });
    await screen.click(screen.field);
    await screen.set({ options: cities });
    expect(screen.options()).toHaveLength(4);
  });

  test('leaves other forms and a prevented reset alone', async () => {
    const screen = await open({ options: cities, value: 1 });
    await screen.click('.lu-lookup__clear');
    const other = document.body.appendChild(document.createElement('form'));
    other.reset();
    screen.form.addEventListener('reset', (event) => event.preventDefault());
    screen.form.reset();
    await wait(20);
    expect(screen.field.value).toBe('');
  });

  test('lets an action search the text of the field', async () => {
    const screen = await open({
      options: cities,
      mode: 'lookup',
      actions: [{ label: 'Again', run: (context: { search(): void }) => context.search() }],
    });
    await screen.focus();
    await screen.press('rec{Escape}');
    await screen.click('.lu-lookup__action');
    expect(isOpen(screen)).toBe(true);
    expect(screen.options()).toEqual(['Recife']);
  });

  test('shows a button of the application according to the choice', async () => {
    const screen = await open({
      options: cities,
      actions: [{ label: 'Record', hidden: (record: Person | null) => !record, run: () => {} }],
    });
    expect(screen.all('.lu-lookup__action')).toHaveLength(0);
    await screen.set({ value: 1 });
    expect(screen.all('.lu-lookup__action')).toHaveLength(1);
    await screen.set({ size: 'small' });
    await screen.click('.lu-lookup__clear');
    await screen.set({ size: 'large' });
    expect(screen.all('.lu-lookup__action')).toHaveLength(0);
  });

  test('has a sub-search without a button, which waits before searching a server', async () => {
    const search = vi.fn(() => cities);
    const commands = subSearch({ triggers: [] });
    const screen = await open({ search, subSearch: commands });
    expect(screen.find('.lu-lookup__open-search')).toBeNull();
    commands.open('re');
    await settle();
    expect(search).not.toHaveBeenCalled();
    await wait(600);
    expect(search).toHaveBeenCalledTimes(1);
  });

  test('hides the button of the sub-search, which keeps its key', async () => {
    const screen = await open({ options: cities, subSearch: subSearch(), searchButton: false });
    const opener = () => screen.find('.lu-lookup__open-search');
    expect(getComputedStyle(opener()).display).toBe('none');
    await screen.focus();
    await screen.press('{F4}');
    expect(screen.find<HTMLDialogElement>('.lu-sub').open).toBe(true);
    await screen.press('{Escape}');
    await screen.set({ searchButton: true });
    expect(opener().hidden).toBe(false);
  });

  test('tells a replacement of each change', async () => {
    const counts: number[] = [];
    const screen = await open({
      options: cities,
      subSearch: subSearch({
        areas: {
          header: (api: SubSearchApi) => {
            api.subscribe((state) => counts.push(state.records.length));
            return document.createTextNode('');
          },
        },
      }),
    });
    await screen.click('.lu-lookup__open-search');
    expect(counts.at(-1)).toBe(4);
  });
});

inSource('corners of the Tag Input', 'TagInput', (open) => {
  test('keeps the focus of a control inside a tag that is drawn again', async () => {
    const control = document.createElement('button');
    control.type = 'button';
    const screen = await open({
      options: cities,
      value: [1, 2],
      renderTag: (city: Person) => (city.id === 2 ? control : city.name),
    });
    // Also where the document only knows of the host of the focused element.
    const outer = document.body.appendChild(document.createElement('div'));
    const shadow = outer.attachShadow({ mode: 'open' });
    shadow.append(screen.form);
    control.focus();
    await screen.set({ size: 'small' });
    expect(shadow.activeElement).toBe(control);
    expect(screen.events.onBlur).toHaveLength(0);
  });

  test('folds the tags only after the press that took the focus away', async () => {
    const screen = await open({ options: cities, value: [1, 2, 3, 4], maxVisible: 1 });
    screen.root.style.width = '90px';
    const style = document.body.appendChild(document.createElement('style'));
    style.textContent = '.lu-tag { display: block }';
    const below = screen.form.appendChild(document.createElement('button'));
    below.type = 'button';
    below.textContent = 'Below';
    const clicked = vi.fn();
    below.addEventListener('click', clicked);
    await screen.click('.lu-tags__more');
    await userEvent.click(below, { delay: 50 });
    await settle();
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(tags(screen)).toHaveLength(1);
  });

  test('tells the application nothing after it is removed', async () => {
    let choose!: (city: Person) => void;
    const screen = await open({
      options: cities,
      actions: [
        { label: 'New', run: (context: { choose: typeof choose }) => (choose = context.choose) },
      ],
    });
    await screen.click('.lu-lookup__action');
    screen.remove();
    choose(cities[0]);
    expect(screen.events.onAdd).toHaveLength(0);
    expect(screen.events.onValueChange).toHaveLength(0);
  });

  test('fails on an answer that is not a list', async () => {
    const screen = await open({ find: async () => ({}) as never, value: [1] });
    expect(screen.events.onError).toHaveLength(1);
  });

  test('ignores a late failure, and asks once for what is missing', async () => {
    const api = finder();
    const screen = await open({ find: api.find, value: [1] });
    const older = api.calls.at(-1)!;
    await screen.set({ value: [2] });
    older.reject(new Error('late'));
    await settle();
    expect(screen.events.onError).toHaveLength(0);
    api.calls.at(-1)!.resolve([]);
    await settle();
    const times = api.find.mock.calls.length;
    await screen.set({ placeholder: 'x' });
    expect(api.find).toHaveBeenCalledTimes(times);
  });

  test('keeps words and records that are still there when what they depend on changes', async () => {
    const screen = await open({ options: cities, allow: 'both', value: [1, { new: 'w' }] });
    await screen.set({ dependsOn: 1 });
    await screen.set({ dependsOn: 2 });
    expect(tags(screen)).toEqual(['São Paulo', 'w']);
    expect(screen.last()).toBeUndefined();
  });

  test('does not add an empty word, a refused one or one to a locked input', async () => {
    const screen = await open({
      options: cities,
      allow: 'both',
      accept: () => false,
      renderTag: (label: string) => `#${label}`,
      value: [{ new: 'kept' }],
      actions: [
        { label: 'Add', run: (context: { choose(r: Person): void }) => context.choose(cities[0]) },
      ],
    });
    expect(tags(screen)).toEqual(['#kept']);
    await screen.focus();
    await screen.press('{ArrowDown}{Enter}');
    await screen.press('zzz{ArrowDown}{Enter}');
    expect(screen.events.onRefuse).toHaveLength(1);
    await screen.set({ readOnly: true });
    await screen.click('.lu-lookup__action');
    expect(tags(screen)).toEqual(['#kept']);
  });

  test('waits for an input method and ignores a paste without text', async () => {
    const screen = await open({ options: cities, allow: 'words' });
    await screen.focus();
    screen.field.value = 'a,';
    send(screen.field, 'input', { isComposing: true });
    expect(tags(screen)).toEqual([]);
    screen.field.dispatchEvent(new CompositionEvent('compositionend', { data: 'a,' }));
    await settle();
    expect(tags(screen)).toEqual(['a']);
    send(screen.field, 'paste');
    expect(tags(screen)).toEqual(['a']);
  });

  test('takes nothing typed in a select, and closes on a second press', async () => {
    const screen = await open({ options: cities, mode: 'select' });
    expect(send(screen.field, 'beforeinput').defaultPrevented).toBe(true);
    send(screen.field, 'beforeinput', { cancelable: false });
    await screen.click(screen.field);
    screen.field.click();
    await settle();
    expect(isOpen(screen)).toBe(false);
  });

  test('leaves the keys of the count of hidden tags alone', async () => {
    const screen = await open({ options: cities, value: [1, 2], maxVisible: 1 });
    const event = send(screen.find('.lu-tags__more'), 'keydown', { key: 'Delete' });
    expect(event.defaultPrevented).toBe(false);
    expect(tags(screen)).toHaveLength(1);
  });
});

inSource('focus of the Tag Input', 'TagInput', (open) => {
  test('takes it when it appears, and gives the field to the application', async () => {
    const fieldRef = vi.fn();
    const screen = await open({ options: cities, autoFocus: true, inputId: 'tags', fieldRef });
    await wait(20);
    expect(document.activeElement).toBe(screen.field);
    expect(fieldRef).toHaveBeenLastCalledWith(screen.field);
    screen.remove();
    await settle();
    expect(fieldRef).toHaveBeenLastCalledWith(null);
  });
});
