import { expect, test } from 'vitest';
import { subSearch } from '../../src/lookup/sub-search';
import { cities, inEveryTarget, inSource, settle, wait, type Person } from './chooser-run';

const later = <T>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), 30));
const find = (ids: (string | number)[]) =>
  later(cities.filter((city) => ids.map(String).includes(String(city.id))));
const search = () => later(cities);

inEveryTarget('BUG reset with find', 'Lookup', (open) => {
  test('a reset gives the application the saved value again', async () => {
    const screen = await open({ search, find, value: 1 });
    await wait(60);
    await settle();
    screen.form.reset();
    await wait(100);
    await settle();
    expect(screen.field.value).toBe('São Paulo');
    expect(screen.sent()).toEqual(['1']);
    expect(screen.last()!.value).toBe(1);
  });
});

inSource('BUG', 'Lookup', (open) => {
  test('dependsOn: a record that no longer applies, told by a find, is reported', async () => {
    let allowed = true;
    const screen = await open({
      search,
      find: () => later(allowed ? [cities[0]] : []),
      value: 1,
      dependsOn: 'SP',
    });
    await wait(60);
    allowed = false;
    await screen.set({ dependsOn: 'PE' });
    await wait(60);
    await settle();
    expect(screen.field.value).toBe('This record is not available.');
    expect(screen.last()).toMatchObject({ value: 1, reason: 'unavailable' });
  });

  test('dependsOn: options that arrive later are reported too', async () => {
    const screen = await open({ options: cities, value: 1, dependsOn: 'SP' });
    await screen.set({ options: [], dependsOn: 'PE' });
    await screen.set({ options: cities.slice(2) });
    expect(screen.field.value).toBe('This record is not available.');
    expect(screen.last()).toMatchObject({ value: 1, reason: 'unavailable' });
  });

  test('dependsOn: the first choice of the parent checks the record', async () => {
    const screen = await open({ options: cities, value: 1, dependsOn: undefined });
    await screen.set({ options: cities.slice(2), dependsOn: 'PE' });
    expect(screen.field.value).toBe('This record is not available.');
  });

  test('dependsOn: with search only, the chosen name is not replaced by its identifier', async () => {
    const screen = await open({ search, dependsOn: 'a' });
    await screen.click(screen.field);
    await wait(60);
    await settle();
    await screen.click(screen.all('[role="option"]')[0]);
    expect(screen.field.value).toBe('São Paulo');
    await screen.set({ dependsOn: 'b' });
    expect(screen.field.value).not.toBe('1');
  });

  test('a record that a search brought after a failed find is valid', async () => {
    const screen = await open({
      search,
      find: () => Promise.reject(new Error('offline')),
      value: 1,
    });
    await screen.click(screen.field);
    await wait(60);
    await settle();
    await screen.press('{Escape}');
    expect(screen.field.value).toBe('São Paulo');
    expect(screen.field.validationMessage).toBe('');
  });

  test('disabling the field closes what is open', async () => {
    const screen = await open({ options: cities });
    await screen.click(screen.field);
    await screen.set({ disabled: true });
    screen.find('[role="option"]')?.click();
    await settle();
    expect(screen.field.value).toBe('');
  });

  test('nothing is chosen in a sub-search of a field that became read-only', async () => {
    const screen = await open({ options: cities, subSearch: subSearch() });
    await screen.click(screen.find('.lu-lookup__open-search'));
    await screen.set({ readOnly: true });
    screen.find('.lu-sub [role="option"]')?.click();
    await settle();
    expect(screen.field.value).toBe('');
  });

  test('a button of the application keeps the focus when the application updates', async () => {
    const actions = () => [{ label: 'Open record', run: () => {} }];
    const screen = await open({ options: cities, actions: actions() });
    const button = () => screen.find<HTMLButtonElement>('.lu-lookup > .lu-lookup__action');
    button().focus();
    await screen.set({ actions: actions() });
    expect(document.activeElement).toBe(button());
    expect(screen.events.onBlur).toHaveLength(0);
  });

  test('running a button from the keyboard does not break the component', async () => {
    const errors: string[] = [];
    const hear = (event: ErrorEvent) => {
      errors.push(event.message);
      event.preventDefault();
    };
    addEventListener('error', hear);
    let update = () => {};
    const actions = () => [{ label: 'Refresh', run: () => update() }];
    const screen = await open({ options: cities, actions: actions() });
    update = () => void screen.set({ actions: actions() });
    screen.find<HTMLButtonElement>('.lu-lookup > .lu-lookup__action').focus();
    await screen.press('{Enter}');
    removeEventListener('error', hear);
    expect(errors).toEqual([]);
  });

  test('a button of the list can be reached with the keyboard in the lookup mode', async () => {
    let ran = false;
    const screen = await open({
      options: cities,
      mode: 'lookup',
      actions: [{ label: 'New city', places: ['list'], run: () => (ran = true) }],
    });
    await screen.focus();
    await screen.press('zz');
    await screen.press('{Tab}');
    await screen.press('{Enter}');
    expect(ran).toBe(true);
  });

  test('allowCreate: a name with a space around it is not offered again', async () => {
    const screen = await open({ options: cities, allowCreate: true });
    await screen.click(screen.field);
    await screen.press('Santos ');
    expect(screen.all('[data-create]')).toHaveLength(0);
  });
});

inEveryTarget('BUG app keeps re-rendering', 'Lookup', (open) => {
  test('focus stays on a button of the application', async () => {
    const actions = () => [{ label: 'Open record', run: () => {} }];
    const screen = await open({ options: cities as Person[], actions: actions() });
    const button = () => screen.find<HTMLButtonElement>('.lu-lookup > .lu-lookup__action');
    button().focus();
    await screen.set({ actions: actions() });
    expect(document.activeElement).toBe(button());
  });
});

test('BUG Web Component: keep-details and allow-create written as attributes are on', async () => {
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
  document.body.innerHTML = '';
});
