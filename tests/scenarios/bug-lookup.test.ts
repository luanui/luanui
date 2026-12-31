import { expect, test } from 'vitest';
import { cities, inSource, settle, wait } from './chooser-run';

const search = () => new Promise((resolve) => setTimeout(() => resolve(cities), 30));

inSource('BUG', 'Lookup', (open) => {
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

  test('allowCreate: a name with a space around it is not offered again', async () => {
    const screen = await open({ options: cities, allowCreate: true });
    await screen.click(screen.field);
    await screen.press('Santos ');
    expect(screen.all('[data-create]')).toHaveLength(0);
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
