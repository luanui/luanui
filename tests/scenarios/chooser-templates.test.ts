// Content of the application in the parts of the choosers, given as functions that return elements.
import { expect, test, vi } from 'vitest';
import { subSearch } from '../../src/lookup/sub-search';
import '../../src/styles/lookup.css';
import '../../src/styles/tag-input.css';
import { inEveryTarget, type Person, type Screen } from './chooser-run';

const people: Person[] = [
  { id: 1, name: 'Ana', group: 'Adults' },
  { id: 2, name: 'Bia', group: 'Adults' },
];

const make = (tag: string, text = '', ...children: Node[]) => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.append(...children);
  return node;
};
// A picture inside the file, so nothing is requested.
const picture = () =>
  Object.assign(document.createElement('img'), {
    alt: '',
    width: 40,
    height: 90,
    src: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='40' height='90'/>",
  });
const panel = (screen: Screen) => screen.find<HTMLDialogElement>('.lu-lookup__panel');
const isOpen = (screen: Screen) => panel(screen).open || panel(screen).matches(':popover-open');
const face = (screen: Screen) => screen.find('.lu-lookup__selected');

inEveryTarget('templates of the Lookup', 'Lookup', (open) => {
  test('draws the items, the group, nothing found and the chosen record', async () => {
    const screen = await open({
      options: people,
      name: 'choice',
      renderOption: (record: Person) => make('b', `${record.name}!`),
      renderGroup: (name: string) => name.toUpperCase(),
      renderEmpty: ({ text }: { text: string }) => make('u', `no ${text}`),
      renderSelected: (record: Person) => make('span', `> ${record.name}`, picture()),
    });
    await screen.click(screen.field);
    expect(screen.options()).toEqual(['Ana!', 'Bia!']);
    expect(screen.find('.lu-lookup__group-name').textContent).toBe('ADULTS');
    await screen.press('zz');
    expect(screen.find('.lu-lookup__status u').textContent).toBe('no zz');
    await screen.press('{Backspace}{Backspace}');
    await screen.click(screen.all('[role="option"]')[1]);
    expect(face(screen).textContent).toBe('> Bia');
    expect(screen.field.value).toBe('Bia');
    expect(screen.sent()).toEqual(['2']);
    // The field grows to hold what is in it.
    await vi.waitFor(() => expect(screen.field.offsetHeight).toBeGreaterThan(90));
    await vi.waitFor(() => expect(face(screen).offsetWidth).toBe(screen.field.offsetWidth));
    await screen.click('.lu-lookup__clear');
    expect(face(screen).hidden).toBe(true);
    expect(screen.field.value).toBe('');
  });

  test('shows the plain text while the person may be typing', async () => {
    const screen = await open({
      options: people,
      mode: 'lookup',
      value: 1,
      renderSelected: (record: Person) => make('b', record.name),
    });
    expect(face(screen).hidden).toBe(false);
    await screen.focus();
    expect(face(screen).hidden).toBe(true);
    await screen.leave();
    expect(face(screen).hidden).toBe(false);
  });

  test('leaves the buttons and links of the content to their own work', async () => {
    const used = vi.fn();
    const button = () => {
      const node = make('button', 'info') as HTMLButtonElement;
      node.type = 'button';
      node.addEventListener('click', used);
      return node;
    };
    const screen = await open({
      options: people,
      value: 1,
      renderSelected: button,
      renderOption: (record: Person) => make('span', record.name, button()),
    });
    await screen.click(face(screen).querySelector('button')!);
    expect(used).toHaveBeenCalledTimes(1);
    expect(isOpen(screen)).toBe(false);
    await screen.click(screen.field);
    await screen.click(screen.all('[role="option"] button')[1]);
    expect(used).toHaveBeenCalledTimes(2);
    expect(isOpen(screen)).toBe(true);
    expect(screen.field.value).toBe('Ana');
  });

  test('keeps an option that is itself a button', async () => {
    const screen = await open({
      options: people,
      renderList: ({ records }: { records: Person[] }) =>
        make(
          'div',
          '',
          ...records.map((record, index) => {
            const node = make('button', record.name) as HTMLButtonElement;
            node.type = 'button';
            node.dataset.index = String(index);
            return node;
          }),
        ),
    });
    await screen.click(screen.field);
    await screen.click(screen.all('[role="option"]')[1]);
    expect(screen.field.value).toBe('Bia');
  });

  test('draws nothing found in the sub-search too', async () => {
    const commands = subSearch();
    const screen = await open({
      options: people,
      subSearch: commands,
      renderGroup: (name: string) => `[${name}]`,
      renderEmpty: ({ text }: { text: string }) => make('u', `no ${text}`),
    });
    commands.open('zz');
    await screen.settle();
    expect(screen.find('.lu-sub .lu-lookup__status u').textContent).toBe('no zz');
    await screen.press('{Control>}a{/Control}an');
    expect(screen.find('.lu-sub .lu-lookup__group-name').textContent).toBe('[Adults]');
  });
});

inEveryTarget('templates of the Tag Input', 'TagInput', (open) => {
  test('leaves the fields and buttons of a tag their keys', async () => {
    const used = vi.fn();
    const screen = await open({
      options: people,
      value: [1, 2],
      renderTag: (record: Person) => {
        const node = make('button', record.name) as HTMLButtonElement;
        node.type = 'button';
        node.addEventListener('click', used);
        return make('span', '', node, document.createElement('input'));
      },
    });
    const tags = () => screen.all('.lu-tag');
    screen.find<HTMLInputElement>('.lu-tag input').focus();
    await screen.press('a{Backspace}');
    expect(tags()).toHaveLength(2);
    screen.find('.lu-tag__label button').focus();
    await screen.press('{Enter}');
    expect(used).toHaveBeenCalledTimes(1);
    screen.find('.lu-tag').focus();
    await screen.press('{Delete}');
    expect(tags()).toHaveLength(1);
  });
});
