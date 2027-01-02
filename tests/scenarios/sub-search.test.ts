import { expect, test, vi, describe } from 'vitest';
import type { SearchQuery } from '../../src/core/lookup';
import { subSearch, type SubSearchApi } from '../../src/lookup/sub-search';
import { inSource, settle, type Person, type Screen, cities } from './chooser-run';

const patients = [
  { id: 1, name: 'Ana', city: 'Recife', active: true },
  { id: 2, name: 'Bruno', city: 'Santos', active: false },
  { id: 3, name: 'Carla', city: 'Recife', active: true },
];

/** A server that answers at once and remembers what was asked. */
function server() {
  const asked: SearchQuery[] = [];
  return {
    asked,
    search(query: SearchQuery) {
      asked.push(query);
      const { city, name, active } = query.filters;
      return patients.filter(
        (patient) =>
          patient.name.toLowerCase().includes(query.text.toLowerCase()) &&
          (!city || patient.city === city) &&
          (!name || patient.name.startsWith(String(name))) &&
          (!active || patient.active),
      );
    },
  };
}

const window_ = (screen: Screen) => screen.find<HTMLDialogElement>('.lu-sub');
const search = (screen: Screen) => screen.find<HTMLInputElement>('.lu-sub .lu-lookup__search');
const results = (screen: Screen) => screen.options('.lu-sub [role="option"]');
const openButton = (screen: Screen) => screen.find<HTMLButtonElement>('.lu-lookup__open-search');

async function change(screen: Screen, selector: string, value: string, type = 'input') {
  const control = screen.find<HTMLInputElement>(selector);
  control.value = value;
  control.dispatchEvent(new Event(type, { bubbles: true }));
  await screen.settle();
}

const city = () => ({
  name: 'city',
  label: 'City',
  input: () => {
    const select = document.createElement('select');
    for (const name of ['', 'Recife', 'Santos']) select.add(new Option(name || 'All', name));
    return select;
  },
  describe: (value: unknown) => `in ${value}`,
});

const rows = (records: Person[]) => {
  const list = document.createElement('div');
  records.forEach((record, at) => {
    const row = document.createElement('p');
    row.dataset.index = String(at);
    row.textContent = `#${record.name}`;
    list.append(row);
  });
  return list;
};

inSource('sub-search', 'Lookup', (open) => {
  test('prefers what was just typed to the text given or kept', async () => {
    const finder = subSearch({ initial: { text: 'old' }, remember: true });
    const screen = await open({ options: cities, subSearch: finder });
    // The mode may change after the sub-search is attached.
    await screen.set({ mode: 'lookup' });
    await screen.focus();
    await screen.press('san{F4}');
    expect(search(screen).value).toBe('san');
    await screen.press('o{Escape}{F4}');
    expect(search(screen).value).toBe('sano');
    await screen.press('{Escape}');
    screen.field.select();
    await screen.press('rec{F4}');
    expect(search(screen).value).toBe('rec');
  });

  test('stays closed over a disabled fieldset', async () => {
    const finder = subSearch();
    const screen = await open({ options: cities, subSearch: finder });
    const group = document.createElement('fieldset');
    group.append(...screen.form.childNodes);
    screen.form.append(group);
    group.disabled = true;
    finder.open();
    expect(window_(screen).open).toBe(false);
  });

  test('opens with the text already typed and delivers as the list would', async () => {
    const api = server();
    const screen = await open({
      search: api.search,
      delay: 0,
      mode: 'lookup',
      subSearch: subSearch(),
    });
    await screen.focus();
    await screen.press('an');
    await screen.press('{F4}');
    expect(window_(screen).open).toBe(true);
    expect(search(screen).value).toBe('an');
    expect(results(screen)).toEqual(['Ana']);
    await screen.press('{ArrowDown}{Enter}');
    expect(window_(screen).open).toBe(false);
    expect(screen.field.value).toBe('Ana');
    expect(screen.last()!.value).toBe(1);
    expect(screen.events.onChange.at(-1)).toMatchObject({ value: 1 });
    expect(document.activeElement).toBe(screen.field);
    expect(window_(screen).childElementCount).toBe(0);
  });

  test('opens from its button, from the list and by command, and cancels', async () => {
    const finder = subSearch({ title: 'Find a patient' });
    const screen = await open({ options: patients, value: 2, subSearch: finder });
    expect(openButton(screen).getAttribute('aria-label')).toBe('More search options');
    await screen.click(openButton(screen));
    expect(window_(screen).getAttribute('aria-label')).toBe('Find a patient');
    expect(window_(screen).classList.contains('lu-sub--modal')).toBe(true);
    await screen.click('.lu-sub__cancel');
    expect(window_(screen).open).toBe(false);
    await screen.click(screen.field);
    await screen.press('br');
    await screen.click('.lu-lookup__footer .lu-lookup__action');
    expect(search(screen).value).toBe('br');
    await screen.press('{Escape}');
    expect(screen.field.value).toBe('Bruno');
    finder.open('car');
    await settle();
    expect(results(screen)).toEqual(['Carla']);
    await screen.click('.lu-sub__close');
    finder.open();
    await settle();
    finder.close();
    await settle();
    expect(window_(screen).open).toBe(false);
    expect(screen.last()).toBeUndefined();
    finder.open();
    await settle();
    window_(screen).click();
    await settle();
    expect(window_(screen).open).toBe(false);
    finder.open();
    await settle();
    window_(screen).close();
    await settle();
    expect(window_(screen).open).toBe(false);
    expect(screen.events.onBlur).toHaveLength(0);
  });

  test('lets the application stop it from opening and closing', async () => {
    let allow = false;
    const guard = (event: Event) => {
      if (!allow) event.preventDefault();
    };
    const finder = subSearch();
    const closes = vi.fn(guard);
    const screen = await open({
      options: patients,
      subSearch: finder,
      onSearchOpen: guard,
      onSearchClose: closes,
    });
    finder.open();
    await settle();
    expect(window_(screen).open).toBe(false);
    allow = true;
    finder.open();
    await settle();
    allow = false;
    await screen.press('{Escape}');
    expect(window_(screen).open).toBe(true);
    allow = true;
    await screen.press('{Escape}');
    expect(window_(screen).open).toBe(false);
    expect(closes).toHaveBeenCalledTimes(2);
  });

  test('filters the results and shows each active filter, which can be removed', async () => {
    const api = server();
    const screen = await open({
      search: api.search,
      delay: 0,
      subSearch: subSearch({
        filters: [
          city(),
          { name: 'name', label: 'Starts with' },
          {
            name: 'active',
            label: 'Active',
            input: () => Object.assign(document.createElement('input'), { type: 'checkbox' }),
          },
        ],
      }),
    });
    await screen.click(openButton(screen));
    expect(results(screen)).toEqual(['Ana', 'Bruno', 'Carla']);
    await change(screen, '.lu-sub select', 'Recife', 'change');
    expect(results(screen)).toEqual(['Ana', 'Carla']);
    await change(screen, '[data-name="name"] input', 'C');
    expect(results(screen)).toEqual(['Carla']);
    await screen.click('[data-name="active"] input');
    expect(screen.events.onFilterChange.at(-1)).toEqual({
      city: 'Recife',
      name: 'C',
      active: true,
    });
    expect(screen.all('.lu-sub__chip').map((chip) => chip.textContent)).toEqual([
      'City: in Recife×',
      'Starts with: C×',
      'Active: true×',
    ]);
    await screen.click(screen.all('.lu-sub__chip')[0]);
    expect(screen.find<HTMLSelectElement>('.lu-sub select').value).toBe('');
    expect(api.asked.at(-1)!.filters).toEqual({ name: 'C', active: true });
    await change(screen, '[data-name="name"] input', '');
    await screen.click('[data-name="active"] input');
    expect(api.asked.at(-1)!.filters).toEqual({});
    screen.find('[data-name="name"] input').focus();
    await screen.press('{Enter}');
    expect(window_(screen).open).toBe(true);
  });

  test('takes any input as a filter, which tells its value', async () => {
    const api = server();
    let set: (value: unknown) => void = () => {};
    const screen = await open({
      search: api.search,
      delay: 0,
      subSearch: subSearch({
        filters: [
          {
            name: 'city',
            label: 'City',
            input: (tell) => {
              set = tell;
              return document.createElement('span');
            },
          },
        ],
        remember: true,
        initial: { text: 'a', filters: { city: 'Santos' } },
      }),
    });
    await screen.click(openButton(screen));
    expect(search(screen).value).toBe('a');
    expect(api.asked.at(-1)!.filters).toEqual({ city: 'Santos' });
    set('Recife');
    await settle();
    expect(results(screen)).toEqual(['Ana', 'Carla']);
    await screen.press('{Escape}');
    await screen.click(openButton(screen));
    expect(search(screen).value).toBe('a');
    expect(api.asked.at(-1)!.filters).toEqual({ city: 'Recife' });
  });

  test('restores what a native filter had when remembered', async () => {
    const api = server();
    const screen = await open({
      search: api.search,
      delay: 0,
      subSearch: subSearch({
        remember: true,
        filters: [
          city(),
          {
            name: 'active',
            label: 'Active',
            input: () => Object.assign(document.createElement('input'), { type: 'checkbox' }),
          },
        ],
      }),
    });
    await screen.click(openButton(screen));
    await change(screen, '.lu-sub select', 'Santos', 'change');
    await screen.click('[data-name="active"] input');
    await screen.press('{Escape}');
    await screen.click(openButton(screen));
    expect(screen.find<HTMLSelectElement>('.lu-sub select').value).toBe('Santos');
    expect(screen.find<HTMLInputElement>('[data-name="active"] input').checked).toBe(true);
  });

  test('goes step by step, showing the path and going back', async () => {
    const asked: SearchQuery[] = [];
    const screen = await open({
      subSearch: subSearch({
        steps: [
          {
            name: 'clinic',
            label: 'Clinic',
            search: (query) => {
              asked.push(query);
              return [{ id: 1, name: 'North' }];
            },
          },
          {
            name: 'doctor',
            label: 'Professional',
            search: (query) => {
              asked.push(query);
              return [{ id: 5, name: 'Dr. Reis' }];
            },
          },
        ],
      }),
      delay: 0,
    });
    await screen.click(openButton(screen));
    const path = () => screen.find('.lu-sub__path span').textContent;
    expect(path()).toBe('Clinic');
    await screen.press('{ArrowDown}{Enter}');
    expect(path()).toBe('Clinic: North › Professional');
    expect(results(screen)).toEqual(['Dr. Reis']);
    expect(asked.at(-1)!.steps).toEqual({ clinic: { id: 1, name: 'North' } });
    await screen.click('.lu-sub__back');
    expect(path()).toBe('Clinic');
    await screen.press('{ArrowDown}{Enter}{ArrowDown}{Enter}');
    expect(screen.field.value).toBe('Dr. Reis');
  });

  test('shows details before confirming', async () => {
    const screen = await open({
      options: patients,
      subSearch: subSearch({
        areas: {
          details: (api: SubSearchApi) => {
            const { active, marked } = api.state();
            return document.createTextNode((active || marked[0])?.city || '');
          },
        },
      }),
    });
    await screen.click(openButton(screen));
    expect(screen.find('.lu-sub__details').hidden).toBe(true);
    const confirm = () => screen.find<HTMLButtonElement>('.lu-sub__confirm');
    expect(confirm().disabled).toBe(true);
    await screen.press('{ArrowDown}{ArrowDown}');
    expect(screen.find('.lu-sub__details').textContent).toBe('Santos');
    await screen.press('{Enter}');
    expect(screen.last()).toBeUndefined();
    await screen.click(screen.all('.lu-sub [role="option"]')[0]);
    await screen.click(confirm());
    expect(screen.field.value).toBe('Ana');
  });

  test('opens where the developer says, and elsewhere on a phone', async () => {
    const finder = subSearch({ place: 'side', phonePlace: 'list', triggers: ['button'] });
    const screen = await open({ options: patients, subSearch: finder });
    await screen.click(openButton(screen));
    expect(window_(screen).classList.contains('lu-sub--side')).toBe(true);
    await screen.press('{Escape}{F4}');
    expect(window_(screen).open).toBe(false);
    await screen.click(screen.field);
    expect(screen.all('.lu-lookup__footer .lu-lookup__action')).toHaveLength(0);
    await screen.press('{Escape}');
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    await screen.click(openButton(screen));
    expect(window_(screen).classList.contains('lu-sub--list')).toBe(true);
    await screen.press('{Escape}');
    await screen.set({ subSearch: subSearch() });
    await screen.click(openButton(screen));
    expect(window_(screen).classList.contains('lu-sub--full')).toBe(true);
  });

  test('has no trigger while disabled, and goes away when removed', async () => {
    const finder = subSearch({ shortcut: 'F2' });
    const screen = await open({ options: patients, subSearch: finder, disabled: true });
    expect(openButton(screen).disabled).toBe(true);
    finder.open();
    await settle();
    expect(window_(screen).open).toBe(false);
    await screen.set({ disabled: false });
    await screen.focus();
    await screen.press('{F2}');
    expect(window_(screen).open).toBe(true);
    await screen.press('{F2}');
    await screen.set({ subSearch: undefined });
    expect(window_(screen)).toBeNull();
    expect(openButton(screen)).toBeNull();
    finder.open();
    finder.close();
  });

  test('closes when the input becomes disabled or read-only', async () => {
    const screen = await open({ options: [{ id: 1, name: 'Ana' }], subSearch: subSearch() });
    for (const locked of [{ disabled: true }, { readOnly: true }]) {
      await screen.set({ disabled: false, readOnly: false });
      await screen.click(screen.find('.lu-lookup__open-search'));
      await screen.set(locked);
      expect(screen.find<HTMLDialogElement>('.lu-sub').open).toBe(false);
    }
  });

  test('lets each area be replaced, keeping search, choice and keyboard', async () => {
    let seen: SubSearchApi | undefined;
    const text = (value: string) => () => document.createTextNode(value);
    const screen = await open({
      options: patients,
      subSearch: subSearch({
        areas: {
          header: (api) => {
            seen = api;
            return document.createTextNode('My header');
          },
          filters: text('My filters'),
          results: (api) => rows(api.state().records as Person[]),
          footer: text('My footer'),
        },
      }),
    });
    await screen.click(openButton(screen));
    expect(window_(screen).textContent).toContain('My header');
    expect(window_(screen).textContent).toContain('My filters');
    expect(window_(screen).textContent).toContain('My footer');
    expect(results(screen)).toEqual(['#Ana', '#Bruno', '#Carla']);
    seen!.search('br');
    await settle();
    expect(results(screen)).toEqual(['#Bruno']);
    seen!.loadMore();
    seen!.back();
    seen!.confirm();
    await screen.press('{ArrowDown}{Enter}');
    expect(screen.field.value).toBe('Bruno');
  });

  test('lets everything be replaced by a component of the developer', async () => {
    const seen: number[] = [];
    let inner: SubSearchApi | undefined;
    const screen = await open({
      options: patients,
      subSearch: subSearch({
        content: (api) => {
          inner = api;
          api.subscribe((state) => seen.push(state.records.length));
          return document.createTextNode('Mine');
        },
      }),
    });
    await screen.click(openButton(screen));
    expect(window_(screen).textContent).toBe('Mine');
    inner!.search('a');
    inner!.setFilter('x', 1);
    await settle();
    expect(seen.at(-1)).toBe(2);
    inner!.choose(patients[2]);
    await settle();
    expect(screen.field.value).toBe('Carla');
    expect(window_(screen).open).toBe(false);
  });

  test('shows loading and failure, and repeats', async () => {
    let fail = true;
    const screen = await open({
      delay: 0,
      subSearch: subSearch({
        search: async () => {
          if (fail) throw new Error('offline');
          return [patients[0]];
        },
      }),
    });
    await screen.click(openButton(screen));
    expect(screen.find('.lu-sub .lu-lookup__status').textContent).toBe('The search failed.');
    expect(screen.events.onError).toHaveLength(1);
    fail = false;
    await screen.click('.lu-sub .lu-lookup__retry');
    expect(results(screen)).toEqual(['Ana']);
    search(screen).dispatchEvent(new CompositionEvent('compositionstart'));
    search(screen).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }),
    );
    await screen.press('{Shift}');
    expect(window_(screen).open).toBe(true);
    await screen.press('zz');
  });

  test('has buttons of the application, which search again and close', async () => {
    const screen = await open({
      options: patients,
      subSearch: subSearch(),
      actions: [
        {
          label: 'Register',
          places: ['search'],
          run: (context: { text: string; search(text: string): void; close(): void }) => {
            if (context.text === 'carla') context.close();
            else context.search('carla');
          },
        },
      ],
    });
    await screen.click(openButton(screen));
    await screen.click('.lu-sub .lu-lookup__action');
    expect(search(screen).value).toBe('carla');
    expect(results(screen)).toEqual(['Carla']);
    await screen.click('.lu-sub .lu-lookup__action');
    expect(window_(screen).open).toBe(false);
  });

  test('closes only itself inside a window of the application', async () => {
    const screen = await open({ options: patients, subSearch: subSearch(), inWindow: true });
    await screen.click(openButton(screen));
    await screen.press('{Escape}');
    expect(window_(screen).open).toBe(false);
    expect(screen.form.closest('dialog')!.open).toBe(true);
    expect(document.activeElement).toBe(screen.field);
  });
});

inSource('sub-search of tags', 'TagInput', (open) => {
  test('marks several records and adds them all on confirm', async () => {
    const screen = await open({ options: patients, value: [1], max: 2, subSearch: subSearch() });
    await screen.click(openButton(screen));
    const marked = () =>
      screen.all('.lu-sub [aria-selected="true"]').map((node) => node.textContent);
    await screen.click(screen.all('.lu-sub [role="option"]')[0]);
    await screen.click(screen.all('.lu-sub [role="option"]')[1]);
    await screen.click(screen.all('.lu-sub [role="option"]')[2]);
    expect(marked()).toEqual(['Ana', 'Bruno', 'Carla']);
    await screen.click(screen.all('.lu-sub [role="option"]')[2]);
    expect(marked()).toEqual(['Ana', 'Bruno']);
    await screen.click('.lu-sub__confirm');
    expect(screen.all('.lu-tag__label').map((node) => node.textContent)).toEqual(['Ana', 'Bruno']);
    expect(screen.events.onRefuse).toEqual([{ text: 'Ana', reason: 'duplicate' }]);
    // Said after what was added.
    expect(screen.find('.lu-tags__live').textContent).toContain('already');
    await screen.click(openButton(screen));
    await screen.click(screen.all('.lu-sub [role="option"]')[0]);
    await screen.click('.lu-sub__confirm');
    expect(screen.events.onChange).toHaveLength(1);
    // With nothing refused, the last addition is what is said.
    await screen.click(screen.all('.lu-tag__remove')[1]);
    await screen.click(openButton(screen));
    await screen.click(screen.all('.lu-sub [role="option"]')[2]);
    await screen.click('.lu-sub__confirm');
    expect(screen.find('.lu-tags__live').textContent).toBe('Carla added.');
  });
});

describe('a sub-search over a list that changes', () => {
  const subField = (screen: Screen) => screen.find<HTMLInputElement>('.lu-sub .lu-lookup__search');
  const many = Array.from({ length: 100 }, (_, at) => ({ id: at + 1, name: `Record ${at + 1}` }));
  const activeText = (screen: Screen, input: HTMLElement) => {
    const id = input.getAttribute('aria-activedescendant');
    return id ? screen.find(`#${id}`).textContent : '';
  };
  inSource('a sub-search', 'Lookup', (open) => {
    test('a sub-search with nothing to search in stays open through an update', async () => {
      const screen = await open({ subSearch: subSearch() });
      await screen.click('.lu-lookup__open-search');
      await screen.set({ invalid: false });
      expect(screen.find<HTMLDialogElement>('.lu-sub').open).toBe(true);
    });

    test('a message of the field is not searched by the sub-search', async () => {
      const screen = await open({
        options: cities,
        value: 99,
        mode: 'lookup',
        subSearch: subSearch(),
      });
      await screen.click('.lu-lookup__open-search');
      expect(subField(screen).value).toBe('');
    });

    test('the events of the sub-search fields do not reach the form of the application', async () => {
      const screen = await open({
        options: cities,
        subSearch: subSearch({ filters: [{ name: 'uf', label: 'State' }] }),
      });
      const heard: string[] = [];
      for (const type of ['input', 'change']) {
        screen.form.addEventListener(type, (event) =>
          heard.push(`${type} ${(event.target as Element).className || 'filter'}`),
        );
      }
      await screen.click('.lu-lookup__open-search');
      await screen.press('re{Tab}');
      screen.find('.lu-sub__filter input').focus();
      await screen.press('s{Tab}');
      expect(heard).toEqual([]);
    });

    test('an open sub-search shows a list that arrives', async () => {
      const screen = await open({ options: [], subSearch: subSearch() });
      await screen.click('.lu-lookup__open-search');
      await screen.set({ options: cities });
      expect(screen.options('.lu-sub [role="option"]')).toHaveLength(4);
    });

    test('an open sub-search keeps the parts loaded when the list is given again', async () => {
      const screen = await open({ options: many, subSearch: subSearch() });
      await screen.click('.lu-lookup__open-search');
      await screen.press('{End}');
      expect(screen.options('.lu-sub [role="option"]')).toHaveLength(40);
      await screen.set({ options: many.map((record) => ({ ...record })) });
      expect(screen.options('.lu-sub [role="option"]')).toHaveLength(40);
      expect(activeText(screen, subField(screen))).toBe('Record 20');
    });

    test('the sub-search ignores spaces around the text, as the list does', async () => {
      const screen = await open({ options: cities, subSearch: subSearch() });
      await screen.click('.lu-lookup__open-search');
      await screen.press(' santos');
      expect(screen.options('.lu-sub [role="option"]')).toEqual(['Santos']);
    });

    test('a choice of the sub-search lets the application move the focus', async () => {
      const next = document.createElement('input');
      const screen = await open({
        options: cities,
        subSearch: subSearch(),
        onChange: () => next.focus(),
      });
      screen.form.append(next);
      // The list allows it.
      await screen.click(screen.field);
      await screen.press('{ArrowDown}{Enter}');
      expect(document.activeElement).toBe(next);
      await screen.click('.lu-lookup__open-search');
      // The field of the application is outside the window, so it can only take the focus after it.
      await screen.press('{ArrowDown}{ArrowDown}{Enter}');
      await settle();
      expect(document.activeElement).toBe(next);
    });
  });
});
