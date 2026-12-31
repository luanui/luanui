import { expect, test } from 'vitest';
import { inSource, type Screen } from './chooser-run';

const items = [
  { id: 1, name: 'Penicillin' },
  { id: 2, name: 'Dipyrone' },
  { id: 3, name: 'Latex' },
  { id: 4, name: 'Iodine' },
];

const tags = (s: Screen) => s.all('.lu-tag__label').map((n) => n.textContent);

inSource('bug', 'TagInput', (open) => {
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
