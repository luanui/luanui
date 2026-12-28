// Every event reaches the application, everything works without listeners, and the cases where
// little happens.
import { describe, expect, test, vi } from 'vitest';
import type { PickerState } from '../../src/core/picker';
import { createLookup } from '../../src/lookup/lookup-field';
import { subSearch, type SubSearchApi } from '../../src/lookup/sub-search';
import { createTagInput } from '../../src/tag-input/tag-field';
import { cities, inEveryTarget, settle, wait, type Screen } from './chooser-run';

const window_ = (screen: Screen) => screen.find<HTMLDialogElement>('.lu-sub');

/** Does what raises each event of the component. */
async function useEverything(screen: Screen, finder: ReturnType<typeof subSearch>) {
  await screen.focus();
  await screen.press('{ArrowDown}');
  await screen.press('zzz');
  await screen.press('{ArrowDown}{Enter}');
  await screen.press('{Escape}');
  finder.open();
  await settle();
  await screen.press('{Escape}');
  await screen.leave();
}

const broken = () => {
  throw new Error('broken');
};

for (const component of ['Lookup', 'TagInput'] as const) {
  inEveryTarget(`events of the ${component}`, component, (open) => {
    test('reach the application', async () => {
      const finder = subSearch({ filters: [{ name: 'uf', label: 'State' }] });
      const seen: string[] = [];
      const note = (name: string) => () => void seen.push(name);
      const screen = await open({
        options: cities,
        allow: 'both',
        allowCreate: true,
        max: 1,
        subSearch: finder,
        onCreate: note('create'),
        onSearchOpen: note('searchOpen'),
        onSearchClose: note('searchClose'),
        onFilterChange: note('filter'),
      });
      await useEverything(screen, finder);
      finder.open();
      await settle();
      const filter = screen.find<HTMLInputElement>('.lu-sub__filter input');
      filter.value = 'SP';
      filter.dispatchEvent(new Event('input', { bubbles: true }));
      await screen.press('{Escape}');
      expect(seen).toContain('searchOpen');
      expect(seen).toContain('searchClose');
      expect(seen).toContain('filter');
      expect(screen.events.onSearch.length).toBeGreaterThan(0);
      expect(screen.events.onResults.length).toBeGreaterThan(0);
      expect(screen.events.onFocus.length).toBeGreaterThan(0);
      expect(screen.events.onBlur.length).toBeGreaterThan(0);
      if (component === 'Lookup') expect(seen).toContain('create');
      else {
        await screen.focus();
        await screen.press('{ArrowDown}one{Enter}two{Enter}');
        expect(screen.events.onAdd).toHaveLength(1);
        expect(screen.events.onRefuse.length).toBeGreaterThan(0);
        await screen.press('{Escape}{Control>}a{/Control}{Backspace}{Backspace}{Backspace}');
        expect(screen.events.onRemove).toHaveLength(1);
      }
      await screen.set({ find: broken, options: [], value: component === 'Lookup' ? 9 : [9] });
      expect(screen.events.onError).toHaveLength(1);
    });
  });
}

describe.each(['Lookup', 'TagInput'] as const)('%s without listeners', (component) => {
  inEveryTarget(`the ${component}`, component, (open) => {
    test('works', async () => {
      const finder = subSearch({ filters: [{ name: 'uf', label: 'State' }] });
      const screen = await open({
        quiet: true,
        options: cities,
        allow: 'both',
        allowCreate: true,
        max: 1,
        subSearch: finder,
      });
      await useEverything(screen, finder);
      // A choice, which nobody is told about.
      await screen.focus();
      await screen.press('{ArrowDown}sant{ArrowDown}{Enter}');
      await screen.press('{Escape}');
      await screen.focus();
      await screen.press('{ArrowDown}one{Enter}two{Enter}');
      await screen.press('{Escape}{Control>}a{/Control}{Backspace}{Backspace}{Backspace}');
      finder.open();
      await settle();
      const filter = screen.find<HTMLInputElement>('.lu-sub__filter input');
      filter.value = 'SP';
      filter.dispatchEvent(new Event('input', { bubbles: true }));
      await screen.press('{Escape}');
      await screen.set({ find: broken, options: [], value: component === 'Lookup' ? 9 : [9] });
      expect(window_(screen).open).toBe(false);
      expect(screen.last()).toBeUndefined();
    });
  });
});

inEveryTarget('quiet corners of the Lookup', 'Lookup', (open) => {
  test('gives an extra the state of the field', async () => {
    const seen: unknown[] = [];
    await open({
      options: cities,
      addons: [
        {
          type: 'spy',
          attach: () => ({
            update: (state: PickerState) => void seen.push(state.check('')),
            destroy: () => {},
          }),
        },
      ],
    });
    expect(seen.at(-1)).toBeNull();
  });

  test('has a group followed by records without one, and a title that does nothing', async () => {
    const screen = await open({
      options: [
        { id: 1, name: 'A', group: 'First' },
        { id: 2, name: 'B' },
      ],
    });
    await screen.click(screen.field);
    expect(screen.all('[role="group"]')).toHaveLength(1);
    screen.find('.lu-lookup__group-name').click();
    await settle();
    expect(screen.find<HTMLDialogElement>('.lu-lookup__panel').open).toBe(true);
    expect(screen.last()).toBeUndefined();
  });

  test('closes when the browser cancels the panel', async () => {
    const screen = await open({ options: cities });
    await screen.click(screen.field);
    screen.find('.lu-lookup__panel').dispatchEvent(new Event('cancel', { cancelable: true }));
    await settle();
    expect(screen.find<HTMLDialogElement>('.lu-lookup__panel').open).toBe(false);
  });

  test('searches what is typed in the sub-search, and closes it from a replacement', async () => {
    let inner: SubSearchApi | undefined;
    const screen = await open({
      options: cities,
      subSearch: subSearch({
        areas: {
          header: (api) => {
            inner = api;
            return document.createTextNode('');
          },
        },
      }),
    });
    await screen.click('.lu-lookup__open-search');
    await screen.press('rec');
    expect(screen.options('.lu-sub [role="option"]')).toEqual(['Recife']);
    inner!.close();
    await settle();
    expect(window_(screen).open).toBe(false);
  });
});

inEveryTarget('quiet corners of the Tag Input', 'TagInput', (open) => {
  test('finds an identifier once the list of the application has it', async () => {
    const screen = await open({ value: [9] });
    await screen.set({ options: [{ id: 9, name: 'Natal' }] });
    await wait(10);
    expect(screen.find('.lu-tag__label').textContent).toBe('Natal');
  });
});

test('a value written by a form wins over what the person chose', () => {
  const root = document.body.appendChild(document.createElement('div'));
  const field = root.appendChild(document.createElement('input'));
  const lookup = createLookup(root, field);
  lookup.update({ options: cities });
  lookup.write(2);
  expect(field.value).toBe('Santos');
  lookup.write(undefined);
  expect(field.value).toBe('');
  lookup.destroy();
  const tags = createTagInput(root, field);
  tags.update({ options: cities });
  tags.write([3]);
  expect(root.querySelector('.lu-tag__label')!.textContent).toBe('Recife');
  tags.write(null);
  expect(root.querySelector('.lu-tag')).toBeNull();
  tags.destroy();
  root.remove();
});

for (const component of ['Lookup', 'TagInput'] as const) {
  inEveryTarget(`the field of the ${component}`, component, (open) => {
    test('is given to the application, can take the focus and is taken back', async () => {
      const fieldRef = vi.fn();
      const screen = await open({ options: cities, autoFocus: true, fieldRef });
      await wait(20);
      expect(fieldRef).toHaveBeenLastCalledWith(screen.field);
      expect(document.activeElement).toBe(screen.field);
      screen.remove();
      await settle();
      expect(fieldRef).toHaveBeenLastCalledWith(null);
    });
  });
}
