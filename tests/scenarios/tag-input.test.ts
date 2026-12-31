import axe from 'axe-core';
import { createApp, h, nextTick, reactive } from 'vue';
import { expect, test, vi } from 'vitest';
import { TagInput } from '../../output/vue/src/index';
import { cities, inSource, settle, wait, type Person, type Screen } from './chooser-run';

const allergies = [
  { id: 1, name: 'Penicillin' },
  { id: 2, name: 'Dipyrone' },
  { id: 3, name: 'Latex' },
  { id: 4, name: 'Iodine' },
];

const tags = (screen: Screen) => screen.all('.lu-tag__label').map((node) => node.textContent);
const panel = (screen: Screen) => screen.find<HTMLDialogElement>('.lu-lookup__panel');
const isOpen = (screen: Screen) => panel(screen).open || panel(screen).matches(':popover-open');
const announced = (screen: Screen) => screen.find('.lu-tags__live').textContent;
const focused = () => document.activeElement!.querySelector('.lu-tag__label')?.textContent;

async function paste(screen: Screen, text: string, field = screen.field) {
  const data = new DataTransfer();
  data.setData('text', text);
  const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: data });
  if (field.dispatchEvent(event)) document.execCommand('insertText', false, text);
  await screen.settle();
}

inSource('tag input', 'TagInput', (open) => {
  test('turns each suggestion into a tag and is ready for the next one', async () => {
    const screen = await open({ options: allergies });
    await screen.focus();
    await screen.press('pen{ArrowDown}{Enter}');
    expect(tags(screen)).toEqual(['Penicillin']);
    expect(screen.field.value).toBe('');
    expect(document.activeElement).toBe(screen.field);
    expect(screen.last()).toMatchObject({ value: [1], reason: null, text: '' });
    await screen.press('lat{ArrowDown}{Enter}');
    expect(screen.sent()).toEqual(['1', '3']);
    expect(screen.events.onAdd).toHaveLength(2);
    expect(screen.events.onChange).toHaveLength(2);
    expect(announced(screen)).toBe('Latex added.');
    expect(screen.field.placeholder).toBe('');
  });

  test('does not make a tag of a word when only records are allowed', async () => {
    const screen = await open({ options: allergies });
    await screen.focus();
    await screen.press('dust{Enter}');
    expect(tags(screen)).toEqual([]);
    expect(screen.field.value).toBe('dust');
    await screen.press('{Escape}{Enter}');
    expect(tags(screen)).toEqual([]);
  });

  test('takes new words, which look different from records', async () => {
    const screen = await open({ options: allergies, allow: 'both' });
    await screen.focus();
    await screen.press('dust{Enter}');
    expect(screen.last()!.value).toEqual([{ new: 'dust' }]);
    expect(screen.find('.lu-tag').hasAttribute('data-new')).toBe(true);
    await screen.press('lat{ArrowDown}{Enter}');
    expect(screen.last()!.value).toEqual([{ new: 'dust' }, 3]);
    await screen.press('pollen');
    expect(screen.options()).toEqual(['Add “pollen”']);
    await screen.press('{ArrowDown}{Enter}');
    expect(tags(screen)).toEqual(['dust', 'Latex', 'pollen']);
    expect(screen.sent()).toEqual(['dust', '3', 'pollen']);
    await screen.press('{Enter}');
    expect(tags(screen)).toHaveLength(3);
    // The name of a record written in full is the record.
    await screen.press('{Escape}iodine{Enter}');
    expect(screen.last()!.value).toEqual([{ new: 'dust' }, 3, { new: 'pollen' }, 4]);
  });

  test('takes words from a paste before anything was searched', async () => {
    const screen = await open({ search: () => allergies, allow: 'both' });
    await screen.focus();
    await paste(screen, 'Latex, dust');
    expect(screen.last()!.value).toEqual([{ new: 'Latex' }, { new: 'dust' }]);
  });

  test('leaves alone the Enter that ends a composition', async () => {
    const screen = await open({ allow: 'words' });
    await screen.focus();
    screen.field.value = 'kana';
    for (const composing of [{ isComposing: true }, { keyCode: 229 }]) {
      const enter = { key: 'Enter', bubbles: true, cancelable: true, ...composing };
      screen.field.dispatchEvent(new KeyboardEvent('keydown', enter));
    }
    await settle();
    expect(tags(screen)).toEqual([]);
  });

  test('gives words as text when only words are allowed', async () => {
    const screen = await open({ allow: 'words', value: ['fever'] });
    expect(tags(screen)).toEqual(['fever']);
    await screen.focus();
    await screen.press('cough,');
    expect(screen.last()!.value).toEqual(['fever', 'cough']);
    expect(screen.field.value).toBe('');
    await paste(screen, 'pain, nausea\nchills');
    expect(tags(screen)).toEqual(['fever', 'cough', 'pain', 'nausea', 'chills']);
    // A paste replaces what is selected.
    await screen.press('wrong');
    screen.field.select();
    await paste(screen, 'a, b');
    expect(tags(screen).slice(5)).toEqual(['a', 'b']);
  });

  test('splits with other separators and keeps what it refuses', async () => {
    const screen = await open({
      allow: 'words',
      separators: [';'],
      accept: (text: string) => text !== 'no',
    });
    await screen.focus();
    await screen.press('a, b;');
    expect(tags(screen)).toEqual(['a, b']);
    await paste(screen, 'c;no;d');
    expect(tags(screen)).toEqual(['a, b', 'c', 'd']);
    expect(screen.field.value).toBe('no');
    expect(screen.events.onRefuse).toEqual([{ text: 'no', reason: 'refused' }]);
    expect(announced(screen)).toBe('“no” cannot be added.');
    await screen.press('{Enter}');
    expect(screen.field.value).toBe('no');
    await paste(screen, 'plain');
    expect(screen.field.value).toBe('noplain');
  });

  test('adds nothing while what was refused is edited, and then each word of it', async () => {
    const screen = await open({
      allow: 'words',
      max: 2,
      accept: (text: string) => !/\d/.test(text),
    });
    await screen.focus();
    await paste(screen, 'a1, cat3');
    await screen.press('{Backspace}');
    expect(tags(screen)).toEqual([]);
    screen.field.select();
    await paste(screen, 'a,b,c,d');
    expect(screen.field.value).toBe('c, d');
    await screen.click(screen.all('.lu-tag__remove')[0]);
    await screen.press('{Enter}');
    expect(tags(screen)).toEqual(['b', 'c']);
    expect(screen.field.value).toBe('d');
  });

  test('does not repeat a value, and shows the one that is there', async () => {
    const screen = await open({ options: allergies, value: [1], allow: 'both' });
    await screen.focus();
    await screen.press('penicillin{Enter}');
    expect(tags(screen)).toEqual(['Penicillin']);
    expect(screen.events.onRefuse).toEqual([{ text: 'Penicillin', reason: 'duplicate' }]);
    expect(screen.find('.lu-tag').hasAttribute('data-flash')).toBe(true);
    await wait(1300);
    expect(screen.find('.lu-tag').hasAttribute('data-flash')).toBe(false);
    await screen.press('{Control>}a{/Control}{Backspace}{ArrowDown}{Enter}');
    expect(screen.events.onRefuse).toHaveLength(2);
    expect(announced(screen)).toBe('Penicillin is already there.');
    // A record is not added beside a word with its name.
    await screen.set({ value: [{ new: 'latex' }] });
    await screen.press('{Escape}lat{ArrowDown}{Enter}');
    expect(tags(screen)).toEqual(['latex']);
  });

  test('stops at the maximum and says why', async () => {
    const screen = await open({ options: allergies, value: [1, 2], max: 2 });
    await screen.focus();
    await screen.press('lat{ArrowDown}{Enter}');
    expect(tags(screen)).toHaveLength(2);
    expect(announced(screen)).toBe('No more than 2.');
    expect(screen.events.onRefuse).toEqual([{ text: 'Latex', reason: 'too-many' }]);
  });

  test('selects the last tag with Backspace and removes it with a second press', async () => {
    const screen = await open({ options: allergies, value: [1, 2, 3] });
    await screen.focus();
    await screen.press('{Backspace}');
    expect(focused()).toBe('Latex');
    expect(tags(screen)).toHaveLength(3);
    await screen.press('{Backspace}');
    expect(tags(screen)).toEqual(['Penicillin', 'Dipyrone']);
    expect(focused()).toBe('Dipyrone');
    expect(announced(screen)).toBe('Latex removed.');
    expect(screen.events.onRemove).toHaveLength(1);
    expect(screen.last()!.value).toEqual([1, 2]);
  });

  test('moves between tags and removes the one chosen', async () => {
    const screen = await open({ options: allergies, value: [1, 2, 3] });
    await screen.focus();
    await screen.press('{ArrowLeft}{ArrowLeft}');
    expect(focused()).toBe('Dipyrone');
    await screen.press('{Delete}');
    expect(focused()).toBe('Latex');
    await screen.press('{Home}');
    expect(focused()).toBe('Penicillin');
    await screen.press('{ArrowLeft}{End}');
    expect(focused()).toBe('Latex');
    await screen.press('a');
    expect(focused()).toBe('Latex');
    await screen.press('{ArrowRight}');
    expect(document.activeElement).toBe(screen.field);
    await screen.press('{ArrowLeft}{Escape}');
    expect(document.activeElement).toBe(screen.field);
    await screen.press('{ArrowLeft}{Delete}{Delete}');
    expect(tags(screen)).toEqual([]);
    expect(document.activeElement).toBe(screen.field);
    await screen.press('{Backspace}{Shift}');
    expect(screen.sent()).toEqual([]);
    // Removing the focused tag is not leaving the component.
    expect(screen.events.onBlur).toHaveLength(0);
  });

  test('removes with the pointer', async () => {
    const screen = await open({ options: allergies, value: [1, 2] });
    const remove = screen.find<HTMLButtonElement>('.lu-tag__remove');
    expect(remove.getAttribute('aria-label')).toBe('Remove Penicillin');
    await screen.click(remove);
    expect(tags(screen)).toEqual(['Dipyrone']);
    expect(document.activeElement).toBe(screen.field);
    screen.root.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(screen.field);
  });

  test('counts the tags that do not fit, which can still be reached', async () => {
    const screen = await open({ options: allergies, value: [1, 2, 3, 4], maxVisible: 2 });
    expect(tags(screen)).toEqual(['Penicillin', 'Dipyrone']);
    expect(screen.find('.lu-tags__more').textContent).toBe('+2 more');
    await screen.click('.lu-tags__more');
    expect(tags(screen)).toHaveLength(4);
    // Nor are the hidden ones hidden again by a removal.
    await screen.press('{ArrowLeft}{ArrowLeft}{Delete}');
    expect(tags(screen)).toEqual(['Penicillin', 'Dipyrone', 'Iodine']);
    await screen.set({ value: [1, 2, 3, 4] });
    await screen.leave();
    expect(tags(screen)).toHaveLength(2);
    await screen.focus();
    await screen.press('{Backspace}');
    expect(focused()).toBe('Iodine');
  });

  test('asks for the minimum, after the person has used it', async () => {
    const screen = await open({ options: allergies, min: 2 });
    expect(screen.form.checkValidity()).toBe(true);
    await screen.set({ required: true });
    expect(screen.form.checkValidity()).toBe(false);
    expect(screen.field.validationMessage).toBe('Add at least 2.');
    expect(screen.root.hasAttribute('data-invalid')).toBe(false);
    await screen.focus();
    await screen.leave();
    expect(screen.root.hasAttribute('data-invalid')).toBe(true);
    await screen.set({ value: [1, 2] });
    expect(screen.form.checkValidity()).toBe(true);
    await screen.set({ required: false, value: [1] });
    expect(screen.field.validationMessage).toBe('Add at least 2.');
  });

  test('takes identifiers, records and words as value', async () => {
    const find = vi.fn(async (ids: number[]) =>
      ids.filter((id) => id !== 99).map((id) => ({ id, name: `Saved ${id}` })),
    );
    const screen = await open({
      options: allergies,
      find,
      allow: 'both',
      value: [1, { id: 50, name: 'Given' }, { new: 'word' }, 7, 99],
    });
    await settle();
    expect(find).toHaveBeenCalledWith([7, 99], expect.any(AbortSignal));
    expect(tags(screen)).toEqual([
      'Penicillin',
      'Given',
      'word',
      'Saved 7',
      'This record is not available.',
    ]);
    expect(screen.field.validationMessage).toBe('This record is not available.');
    expect(screen.sent()).toEqual(['1', '50', 'word', '7', '99']);
    // Removing what was not found ends the problem.
    await screen.click(screen.all('.lu-tag__remove')[4]);
    expect(screen.last()).toMatchObject({ reason: null });
    expect(screen.form.checkValidity()).toBe(true);
    // A record given again with a new name shows it.
    await screen.set({ value: [{ id: 50, name: 'Renamed' }] });
    await screen.set({ value: [{ id: 50, name: 'Again' }] });
    expect(tags(screen)).toEqual(['Again']);
    await screen.set({ value: null });
    expect(tags(screen)).toEqual([]);
  });

  test('delivers records when asked to, and keeps unknown identifiers', async () => {
    const screen = await open({ options: allergies, deliver: 'record', value: [2, 8] });
    expect(tags(screen)).toEqual(['Dipyrone', '8']);
    await screen.focus();
    await screen.press('lat{ArrowDown}{Enter}');
    expect(screen.last()!.value).toEqual([allergies[1], 8, allergies[2]]);
    await screen.set({
      options: allergies.map((it) => (it.id === 3 ? { id: 3, name: 'Rubber' } : it)),
    });
    await screen.press('{ArrowDown}');
    expect(tags(screen)).toContain('Rubber');
  });

  test('reports a failure to find the records', async () => {
    const screen = await open({ find: () => Promise.reject(new Error('offline')), value: [1] });
    await settle();
    expect(screen.events.onError).toHaveLength(1);
    expect(screen.field.validationMessage).toBe('The search failed.');
    await screen.set({
      find: () => {
        throw new Error('broken');
      },
      value: [2],
    });
    expect(screen.events.onError).toHaveLength(2);
  });

  test('ignores records that arrive after the value changed', async () => {
    const calls: ((records: Person[]) => void)[] = [];
    const rejects: ((error: Error) => void)[] = [];
    const find = () =>
      new Promise<Person[]>((resolve, reject) => {
        calls.push(resolve);
        rejects.push(reject);
      });
    const screen = await open({ find, value: [1] });
    await screen.set({ value: [2] });
    calls.at(-2)!([{ id: 1, name: 'Late' }]);
    rejects.at(-2)!(new Error('late'));
    calls.at(-1)!([{ id: 2, name: 'Current' }]);
    await settle();
    expect(tags(screen)).toEqual(['Current']);
    expect(screen.events.onError).toHaveLength(0);
  });

  test('checks the records again when what they depend on changes', async () => {
    const screen = await open({ options: cities, value: [1, 3], dependsOn: 'a' });
    await screen.set({ options: cities.slice(2), dependsOn: 'b' });
    expect(screen.last()).toMatchObject({ reason: 'unavailable', value: [1, 3] });
  });

  test('keeps the chosen records when a search alone cannot check them again', async () => {
    const renderTag = (record: Person) => record.name.toUpperCase();
    const screen = await open({
      search: () => cities,
      renderTag,
      dependsOn: 'a',
      value: [cities[1]],
    });
    await screen.set({ dependsOn: 'b' });
    expect(tags(screen)).toEqual(['SANTOS']);
  });

  test('reports records that no longer apply, however it is told', async () => {
    // By options that arrive later.
    const later = await open({ options: cities, value: [1, 3], dependsOn: 'a' });
    await later.set({ options: [], dependsOn: 'b' });
    expect(later.last()).toBeUndefined();
    await later.set({ options: cities.slice(2) });
    expect(later.last()).toMatchObject({ value: [1, 3], reason: 'unavailable' });
    later.remove();
    document.body.innerHTML = '';
    // By `find`.
    let found = [cities[0]];
    const screen = await open({ find: async () => found, value: [1], dependsOn: 'a' });
    await screen.set({ dependsOn: 'b' });
    expect(screen.last()).toBeUndefined();
    found = [];
    await screen.set({ dependsOn: 'c' });
    expect(tags(screen)).toEqual(['This record is not available.']);
    expect(screen.last()).toMatchObject({ value: [1], reason: 'unavailable' });
    expect(screen.events.onValueChange).toHaveLength(1);
  });

  test('works as a select, where nothing is typed in the field', async () => {
    const screen = await open({ options: allergies, mode: 'select', allow: 'both' });
    await screen.click(screen.field);
    expect(panel(screen).open).toBe(true);
    await screen.press('pen{ArrowDown}{Enter}');
    expect(tags(screen)).toEqual(['Penicillin']);
    expect(isOpen(screen)).toBe(true);
    await screen.press('dust{Enter}');
    expect(tags(screen)).toEqual(['Penicillin', 'dust']);
    await screen.press('{Escape}');
    await screen.press('{Enter}');
    expect(isOpen(screen)).toBe(true);
    await screen.press('{Escape}');
    await screen.press('o');
    expect(screen.find<HTMLInputElement>('.lu-lookup__search').value).toBe('o');
    await screen.press('{Escape}');
    screen.field.value = 'x';
    screen.field.dispatchEvent(new InputEvent('input', { bubbles: true }));
    expect(screen.field.value).toBe('');
    await paste(screen, 'a,b');
    expect(tags(screen)).toHaveLength(2);
  });

  test('opens with a press and the arrows, and closes with Tab', async () => {
    const screen = await open({ options: allergies });
    await screen.click(screen.field);
    expect(isOpen(screen)).toBe(true);
    await screen.click(screen.field);
    expect(isOpen(screen)).toBe(true);
    await screen.press('{Tab}');
    expect(isOpen(screen)).toBe(false);
    await screen.focus();
    await screen.press('{ArrowDown}');
    expect(screen.options()).toHaveLength(4);
  });

  test('cannot be changed when read-only or disabled', async () => {
    const screen = await open({ options: allergies, value: [1], readOnly: true });
    expect(screen.all('.lu-tag__remove')).toHaveLength(0);
    await screen.focus();
    await screen.press('{Backspace}{Backspace}');
    expect(tags(screen)).toEqual(['Penicillin']);
    await screen.press('{ArrowRight}{ArrowDown}');
    expect(isOpen(screen)).toBe(false);
    await screen.set({ readOnly: false, disabled: true });
    expect(screen.field.disabled).toBe(true);
    expect(screen.sent()).toEqual([]);
    // A disabled `fieldset` around it keeps the tags too.
    await screen.set({ disabled: false });
    const fieldset = document.createElement('fieldset');
    screen.form.append(fieldset);
    fieldset.append(screen.root);
    fieldset.disabled = true;
    await screen.click(screen.all('.lu-tag__label')[0]);
    await screen.press('{Delete}');
    expect(tags(screen)).toEqual(['Penicillin']);
  });

  test('has its own content, buttons of the application and a reset', async () => {
    const screen = await open({
      options: allergies,
      value: [1],
      renderTag: (record: Person, state: { isNew: boolean }) => `${record.name} (${state.isNew})`,
      actions: [
        {
          label: 'Common',
          run: (context: { choose(record: Person): void }) => context.choose(allergies[3]),
        },
      ],
    });
    expect(tags(screen)).toEqual(['Penicillin (false)']);
    await screen.click('.lu-lookup__action');
    await screen.click('.lu-lookup__action');
    expect(tags(screen)).toEqual(['Penicillin (false)', 'Iodine (false)']);
    screen.form.reset();
    await wait(20);
    await settle();
    expect(tags(screen)).toEqual(['Penicillin (false)']);
    // A record not found yet is not given to the template.
    const renderTag = vi.fn(() => 'x');
    await screen.set({ value: [7], find: () => new Promise(() => {}), renderTag });
    expect(tags(screen)).toEqual(['7']);
    expect(renderTag).not.toHaveBeenCalled();
  });

  test('has no accessibility violation, with tags and the list open', async () => {
    const screen = await open({ options: allergies, value: [1, 2], inputId: 'allergies' });
    const label = document.createElement('label');
    label.htmlFor = 'allergies';
    label.textContent = 'Allergies';
    screen.form.prepend(label);
    await screen.focus();
    await screen.press('{ArrowDown}{ArrowDown}');
    const rules = { rules: { region: { enabled: false } } };
    expect((await axe.run(screen.form, rules)).violations).toEqual([]);
  });
});

inSource('tag input on a phone', 'TagInput', (open) => {
  test('stays open for more, keeps the search focused and is left with Done', async () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const screen = await open({ options: cities, locale: 'pt-BR' });
    const panel = () => screen.find<HTMLDialogElement>('.lu-lookup__panel');
    await screen.click(screen.field);
    await screen.click(screen.all('[role="option"]')[1]);
    expect(panel().open).toBe(true);
    expect(document.activeElement).toBe(screen.find('.lu-lookup__search'));
    const done = screen.find('.lu-lookup__cancel');
    expect(done.textContent).toBe('Concluir');
    await screen.click(done);
    expect(panel().open).toBe(false);
    expect(screen.all('.lu-tag__label').map((node) => node.textContent)).toEqual(['Santos']);
  });

  test('splits what is typed or pasted in the search', async () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const screen = await open({ allow: 'words', accept: (text: string) => text !== 'no' });
    await screen.click(screen.field);
    await screen.press('a,no,');
    const search = screen.find<HTMLInputElement>('.lu-lookup__search');
    expect(tags(screen)).toEqual(['a']);
    expect(search.value).toBe('no');
    search.select();
    await paste(screen, 'b\nc', search);
    expect(tags(screen)).toEqual(['a', 'b', 'c']);
    expect(search.value).toBe('');
    expect(panel(screen).open).toBe(true);
  });
});

test('Vue: a tag pushed into the list of `v-model` is shown', async () => {
  const value = reactive(['a']);
  const host = document.body.appendChild(document.createElement('div'));
  const app = createApp({
    render: () => h(TagInput as never, { allow: 'words', value } as never),
  });
  app.mount(host);
  await settle();
  value.push('b');
  await nextTick();
  await settle();
  const shown = Array.from(host.querySelectorAll('.lu-tag__label'), (node) => node.textContent);
  app.unmount();
  host.remove();
  expect(shown).toEqual(['a', 'b']);
});
