import { createApp, h, nextTick, reactive } from 'vue';
import { expect, test, vi } from 'vitest';
import { TagInput } from '../../output/vue/src/index';
import { inSource, settle, type Screen } from './chooser-run';

const items = [
  { id: 1, name: 'Penicillin' },
  { id: 2, name: 'Dipyrone' },
  { id: 3, name: 'Latex' },
  { id: 4, name: 'Iodine' },
];

const tags = (s: Screen) => s.all('.lu-tag__label').map((n) => n.textContent);

async function paste(screen: Screen, text: string) {
  const data = new DataTransfer();
  data.setData('text', text);
  const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: data });
  if (screen.field.dispatchEvent(event)) document.execCommand('insertText', false, text);
  await screen.settle();
}

inSource('bug', 'TagInput', (open) => {
  test('removing the unavailable tag makes the input valid again', async () => {
    const s = await open({ options: items, value: [1, 99] });
    await s.click(s.all('.lu-tag__remove')[1]);
    expect(s.last()).toMatchObject({ value: [1], reason: null });
    expect(s.form.checkValidity()).toBe(true);
  });

  test('a paste replaces the selected text', async () => {
    const s = await open({ allow: 'words' });
    await s.focus();
    await s.press('wrong');
    s.field.select();
    await paste(s, 'a, b');
    expect(tags(s)).toEqual(['a', 'b']);
  });

  test('editing what was refused does not add half-edited words', async () => {
    const s = await open({ allow: 'words', accept: (t: string) => !/\d/.test(t) });
    await s.focus();
    await paste(s, 'a1, cat3');
    expect(s.field.value).toBe('a1, cat3');
    await s.press('{Backspace}');
    expect(tags(s)).toEqual([]);
  });

  test('what was left by the maximum is not later added as one tag', async () => {
    const s = await open({ allow: 'words', max: 2 });
    await s.focus();
    await paste(s, 'a,b,c,d');
    await s.click(s.all('.lu-tag__remove')[0]);
    await s.press('{Enter}');
    expect(tags(s)).not.toContain('c, d');
  });

  test('Enter that ends a composition does not add a tag', async () => {
    const s = await open({ allow: 'words' });
    await s.focus();
    s.field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    s.field.value = 'にほ';
    s.field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    s.field.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        isComposing: true,
        keyCode: 229,
        bubbles: true,
        cancelable: true,
      }),
    );
    await settle();
    expect(tags(s)).toEqual([]);
  });

  test('a separator ends a word in the search field of a phone', async () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const s = await open({ allow: 'words' });
    await s.click(s.field);
    await s.press('a,b,');
    expect(tags(s)).toEqual(['a', 'b']);
  });

  test('a tag template does not receive a text as the record of an identifier', async () => {
    const given: unknown[] = [];
    await open({
      value: [7],
      find: () => new Promise(() => {}),
      renderTag: (record: unknown, state: { isNew: boolean }) => {
        if (!state.isNew) given.push(record);
        return 'x';
      },
    });
    expect(given.filter((record) => typeof record !== 'object')).toEqual([]);
  });

  test('removing a tag with Delete is not leaving the component', async () => {
    const s = await open({ options: items, value: [1, 2, 3] });
    await s.focus();
    await s.press('{Backspace}{Delete}');
    expect(s.events.onBlur).toHaveLength(0);
  });

  test('Delete keeps the hidden tags shown', async () => {
    const s = await open({ options: items, value: [1, 2, 3, 4], maxVisible: 2 });
    await s.focus();
    await s.press('{Backspace}{ArrowLeft}{Delete}');
    expect(tags(s)).toEqual(['Penicillin', 'Dipyrone', 'Iodine']);
  });

  test('a disabled fieldset keeps the tags', async () => {
    const s = await open({ options: items, value: [1, 2] });
    const set = document.createElement('fieldset');
    s.form.append(set);
    set.append(s.root);
    set.disabled = true;
    await settle();
    await s.click(s.all('.lu-tag__label')[0]);
    await s.press('{Delete}');
    expect(tags(s)).toEqual(['Penicillin', 'Dipyrone']);
  });

  test('Enter on the exact name of a record takes the record', async () => {
    const s = await open({ options: items, allow: 'both' });
    await s.focus();
    await s.press('latex{Enter}');
    expect(s.last()!.value).toEqual([3]);
  });

  test('a record is not added beside a word with its name', async () => {
    const s = await open({ options: items, allow: 'both', value: [{ new: 'latex' }] });
    await s.focus();
    await s.press('lat{ArrowDown}{Enter}');
    expect(tags(s)).toEqual(['latex']);
  });

  test('a record given again with a new name shows it', async () => {
    const s = await open({ value: [{ id: 1, name: 'Old' }] });
    await s.set({ value: [{ id: 1, name: 'New' }] });
    expect(tags(s)).toEqual(['New']);
  });
});

test('Vue: a tag pushed into the v-model array is shown', async () => {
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
  const shown = Array.from(host.querySelectorAll('.lu-tag__label'), (n) => n.textContent);
  app.unmount();
  host.remove();
  expect(shown).toEqual(['a', 'b']);
});
