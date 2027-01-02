import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { Picker, PickerParts, PickerState } from '../../src/core/picker';
import { byDevice, calendar, dayShortcuts, wheels } from '../../src/pickers/index';
import { inReact, type Screen } from './run';
import '../../src/styles/theme.css';
import '../../src/styles/date-input.css';
import '../../src/styles/picker.css';
import '../../src/styles/calendar.css';

const find = <Type extends HTMLElement>(screen: Screen, selector: string) =>
  screen.root.querySelector<Type>(selector)!;
const dialogOf = (screen: Screen) => find<HTMLDialogElement>(screen, 'dialog');
const day = (screen: Screen, date: string) => find(screen, `[data-date="${date}"]`);
const focused = () => (document.activeElement as HTMLElement).dataset.date;

async function click(screen: Screen, selector: string) {
  find(screen, selector).click();
  await screen.settle();
}
async function keys(screen: Screen, text: string) {
  await userEvent.keyboard(text);
  await screen.settle();
}
async function choose(screen: Screen, selector: string, value: string) {
  const control = find<HTMLSelectElement>(screen, selector);
  control.value = value;
  control.dispatchEvent(new Event('change'));
  await screen.settle();
}
const open = (screen: Screen) => click(screen, '.lu-date-input__button');

inReact('calendar', (start) => {
  const options = { locale: 'en-US', value: '2026-12-24' };

  test('opens on the value and picking a day delivers it like typing', async () => {
    const screen = await start({ ...options, picker: calendar(), name: 'birth' });
    await open(screen);
    expect(dialogOf(screen).open).toBe(true);
    expect(focused()).toBe('2026-12-24');
    await click(screen, '[data-date="2026-12-10"]');
    expect(dialogOf(screen).open).toBe(false);
    expect(screen.field.value).toBe('10/12/2026');
    expect(screen.last()?.value).toBe('2026-12-10');
    expect(new FormData(screen.form).get('birth')).toBe('2026-12-10');
    expect(document.activeElement).toBe(screen.field);
    expect([...new FormData(screen.form).keys()]).toEqual(['birth']);
  });

  test('is fully usable with the keyboard', async () => {
    const screen = await start({ ...options, picker: calendar() });
    await open(screen);
    for (const [key, date] of [
      ['{ArrowRight}', '2026-12-25'],
      ['{ArrowLeft}', '2026-12-24'],
      ['{ArrowDown}', '2026-12-31'],
      ['{ArrowUp}', '2026-12-24'],
      ['{Home}', '2026-12-20'],
      ['{End}', '2026-12-26'],
      ['{PageUp}', '2026-11-26'],
      ['{PageDown}', '2026-12-26'],
      ['{Shift>}{PageUp}{/Shift}', '2025-12-26'],
      ['{Shift>}{PageDown}{/Shift}', '2026-12-26'],
    ]) {
      await keys(screen, key);
      expect(focused(), key).toBe(date);
    }
    await keys(screen, 'a');
    await keys(screen, '{Enter}');
    expect(screen.last()?.value).toBe('2026-12-26');
  });

  test('from right to left, lines up with the right side of the field, inside the window', async () => {
    const screen = await start({ ...options, picker: calendar() });
    screen.form.dir = 'rtl';
    screen.form.style.cssText = 'width:360px;margin:0 auto';
    const box = (node: Element) => node.getBoundingClientRect();
    await open(screen);
    expect(box(dialogOf(screen)).right).toBeCloseTo(box(screen.field).right, 0);
    dialogOf(screen).close();
    // Without room on its left, it stays inside the window.
    screen.form.style.cssText = 'width:200px';
    await open(screen);
    expect(box(dialogOf(screen)).left).toBeCloseTo(4, 0);
  });

  test('closing without choosing changes nothing', async () => {
    const screen = await start({ ...options, picker: calendar() });
    await open(screen);
    dialogOf(screen).querySelector<HTMLElement>('.lu-picker__content')!.click();
    expect(dialogOf(screen).open).toBe(true);
    dialogOf(screen).click();
    await screen.settle();
    expect(dialogOf(screen).open).toBe(false);
    expect(screen.changes).toEqual([]);
  });

  test('a render of the application keeps the focus in the open calendar', async () => {
    const screen = await start({ ...options, picker: calendar() });
    await open(screen);
    find(screen, '.lu-calendar__month').focus();
    // What `picker={calendar()}` does on each render of the application.
    await screen.set({ picker: calendar() });
    expect(document.activeElement).toBe(find(screen, '.lu-calendar__month'));
  });

  test('choosing the date just typed finishes the change', async () => {
    const onChange = vi.fn();
    const screen = await start({ picker: calendar(), onChange });
    await screen.press('24122026');
    await keys(screen, '{Alt>}{ArrowDown}{/Alt}');
    await keys(screen, '{Enter}');
    expect(dialogOf(screen).open).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('names the shortcuts to one day and to days before', async () => {
    const screen = await start({ picker: calendar({ renderFooter: dayShortcuts([-7, 1]) }) });
    await open(screen);
    const texts = [...dialogOf(screen).querySelectorAll('.lu-calendar__shortcut')];
    expect(texts.map((item) => item.textContent)).toEqual(['-7 days', '+1 day']);
  });

  test('a click outside does not reopen a picker inside a label', async () => {
    for (const picker of [calendar({ typing: false }), wheels({ typing: false })]) {
      const screen = await start({ ...options, picker });
      const label = document.createElement('label');
      screen.form.append(label);
      // The element of the application, which React must go on finding its own nodes in.
      label.append(screen.root.parentElement!);
      await open(screen);
      dialogOf(screen).click();
      await screen.settle();
      expect(dialogOf(screen).open).toBe(false);
      screen.remove();
      document.body.innerHTML = '';
    }
  });

  test('month and year can be chosen directly', async () => {
    const screen = await start({ ...options, picker: calendar() });
    const heard = vi.fn();
    screen.form.addEventListener('input', heard);
    screen.form.addEventListener('change', heard);
    await open(screen);
    // The lists are not fields of the form around the calendar.
    find(screen, '.lu-calendar__month').dispatchEvent(new Event('input', { bubbles: true }));
    find(screen, '.lu-calendar__month').dispatchEvent(new Event('change', { bubbles: true }));
    expect(heard).not.toHaveBeenCalled();
    await choose(screen, '.lu-calendar__year', '1986');
    await choose(screen, '.lu-calendar__month', '2');
    expect(day(screen, '1986-02-24')).not.toBeNull();
    await click(screen, '.lu-calendar__next');
    expect(day(screen, '1986-03-24')).not.toBeNull();
    await click(screen, '.lu-calendar__previous');
    await click(screen, '.lu-calendar__previous');
    expect(day(screen, '1986-01-24')).not.toBeNull();
    await click(screen, '.lu-calendar__today');
    expect(focused()).toBe(new Intl.DateTimeFormat('sv-SE').format(new Date()));
  });

  test('far years can be reached and left again in one step', async () => {
    const screen = await start({ ...options, picker: calendar() });
    await open(screen);
    const now = new Date().getFullYear();
    for (const year of ['1800', String(now), '1906', String(now + 100), '1800']) {
      await choose(screen, '.lu-calendar__year', year);
      expect(find<HTMLSelectElement>(screen, '.lu-calendar__year').value, year).toBe(year);
    }
  });

  test('unavailable days cannot be picked', async () => {
    const screen = await start({
      ...options,
      min: '2026-12-20',
      max: '2026-12-28',
      unavailableWeekdays: [5],
      picker: calendar(),
    });
    await open(screen);
    for (const date of ['2026-12-19', '2026-12-25', '2026-12-29']) {
      expect(day(screen, date).getAttribute('aria-disabled'), date).toBe('true');
      expect(day(screen, date).getAttribute('aria-label')).toContain('Unavailable');
    }
    await click(screen, '[data-date="2026-12-25"]');
    expect(dialogOf(screen).open).toBe(true);
    expect(screen.changes).toEqual([]);
  });

  test('accepts several months, another first day and content of its own', async () => {
    const screen = await start({
      ...options,
      picker: calendar({
        months: 2,
        firstDay: 1,
        closeOnSelect: false,
        zone: 'UTC',
        renderDay: ({ day }) =>
          day === 10 ? '3 places' : day === 11 ? document.createElement('b') : null,
        renderHeader: () => document.createTextNode('Schedule'),
        renderFooter: (actions) => {
          const shortcut = document.createElement('button');
          shortcut.type = 'button';
          shortcut.className = 'shortcut';
          shortcut.onclick = () => actions.select('2026-12-31');
          const go = document.createElement('button');
          go.type = 'button';
          go.className = 'go';
          go.onclick = () => actions.show('2030-05-05');
          const end = document.createElement('div');
          end.append(shortcut, go);
          return end;
        },
      }),
    });
    await open(screen);
    expect(screen.root.querySelectorAll('table')).toHaveLength(2);
    expect(screen.root.querySelector('th')!.getAttribute('abbr')).toBe('Monday');
    expect(day(screen, '2026-12-10').textContent).toContain('3 places');
    expect(day(screen, '2026-12-11').querySelector('b')).not.toBeNull();
    expect(dialogOf(screen).textContent).toContain('Schedule');
    expect(screen.root.querySelector('.lu-calendar__header')).toBeNull();
    await click(screen, '.shortcut');
    expect(dialogOf(screen).open).toBe(true);
    expect(screen.last()?.value).toBe('2026-12-31');
    expect(day(screen, '2026-12-31').parentElement!.getAttribute('aria-selected')).toBe('true');
    await click(screen, '.go');
    expect(focused()).toBe('2030-05-05');
  });

  test('cannot be used while disabled or read-only, and goes away when removed', async () => {
    const screen = await start({ ...options, picker: calendar() });
    await open(screen);
    await screen.set({ readOnly: true });
    expect(dialogOf(screen).open).toBe(false);
    expect(find<HTMLButtonElement>(screen, '.lu-date-input__button').disabled).toBe(true);
    await screen.set({ readOnly: false, picker: calendar({ texts: { open: 'Abrir' } }) });
    expect(find(screen, '.lu-date-input__button').getAttribute('aria-label')).toBe('Abrir');
    await screen.set({ picker: wheels() });
    expect(dialogOf(screen).classList.contains('lu-wheels')).toBe(true);
    await screen.set({ picker: undefined });
    expect(screen.root.querySelector('button, dialog')).toBeNull();
  });

  test('an open calendar follows what the application changes', async () => {
    const screen = await start({ ...options, picker: calendar() });
    await open(screen);
    await screen.set({ max: '2026-12-24' });
    expect(day(screen, '2026-12-25').getAttribute('aria-disabled')).toBe('true');
  });

  test('picking only: the field opens the calendar and cannot be typed', async () => {
    const screen = await start({ ...options, picker: calendar({ typing: false }) });
    expect(screen.field.inputMode).toBe('none');
    screen.select(10);
    await keys(screen, '{Backspace}5');
    expect(screen.field.value).toBe('24/12/2026');
    screen.field.click();
    await screen.settle();
    expect(dialogOf(screen).open).toBe(true);
    dialogOf(screen).close();
    await screen.settle();
    await keys(screen, '{ArrowDown}');
    expect(dialogOf(screen).open).toBe(true);
  });

  test('with typing, Alt and the down arrow open it', async () => {
    const screen = await start({ ...options, picker: calendar() });
    screen.select(10);
    await keys(screen, '{ArrowDown}');
    screen.field.click();
    expect(dialogOf(screen).open).toBe(false);
    await keys(screen, '{Alt>}{ArrowDown}{/Alt}');
    expect(dialogOf(screen).open).toBe(true);
  });

  test('can be replaced by one of the application, under the same rules', async () => {
    const seen: PickerState[] = [];
    let parts!: PickerParts;
    const destroy = vi.fn();
    const picker: Picker = {
      type: 'list',
      attach: (given) => {
        parts = given;
        return { update: (state) => void seen.push(state), destroy };
      },
    };
    const screen = await start({ picker, max: '2026-12-31' });
    expect(seen.at(-1)!.check('2027-01-01')).toBe('after-max');
    parts.select('2026-12-01');
    await screen.settle();
    expect(screen.last()?.value).toBe('2026-12-01');
    expect(seen.at(-1)!.value).toBe('2026-12-01');
    screen.remove();
    expect(destroy).toHaveBeenCalled();
  });

  test('one picker for phones and another elsewhere', () => {
    expect(byDevice(wheels(), calendar(), '(min-width: 1px)').type).toBe('wheels');
    expect(byDevice(wheels(), calendar(), '(max-width: 1px)').type).toBe('calendar');
    expect(byDevice(wheels(), calendar()).type).toBe('calendar');
    // A server has no screen to ask about.
    vi.stubGlobal('matchMedia', undefined);
    expect(byDevice(wheels(), calendar()).type).toBe('calendar');
    vi.unstubAllGlobals();
  });
});

inReact('wheels', (start) => {
  const options = { locale: 'en-US', value: '2026-01-31' };
  const list = (screen: Screen, part: string) => find(screen, `.lu-wheels__wheel--${part}`);
  const chosen = (screen: Screen, part: string) =>
    list(screen, part).querySelector('[aria-selected="true"]')!.textContent;

  test('show the date in the order of the region and deliver only when confirmed', async () => {
    const screen = await start({ ...options, picker: wheels() });
    await open(screen);
    const names = [...screen.root.querySelectorAll('[role="listbox"]')].map(
      (item) => item.ariaLabel,
    );
    expect(names).toEqual(['Month', 'Day', 'Year']);
    expect(chosen(screen, 'M')).toBe('January');
    list(screen, 'M').focus();
    await keys(screen, '{ArrowDown}');
    expect(chosen(screen, 'M')).toBe('February');
    expect(chosen(screen, 'd')).toBe('28');
    expect(screen.changes).toEqual([]);
    await click(screen, '.lu-wheels__confirm');
    expect(screen.last()?.value).toBe('2026-02-28');
  });

  test('cancel keeps the previous value', async () => {
    const screen = await start({ ...options, picker: wheels() });
    await open(screen);
    list(screen, 'd').focus();
    await keys(screen, '{ArrowUp}{PageUp}{PageDown}{ArrowUp}a');
    await click(screen, '.lu-wheels__cancel');
    expect(screen.field.value).toBe('31/01/2026');
    expect(screen.changes).toEqual([]);
  });

  test('a touched value or a scrolled wheel is chosen', async () => {
    const screen = await start({ ...options, picker: wheels() });
    await open(screen);
    (list(screen, 'y').firstElementChild as HTMLElement).click();
    expect(chosen(screen, 'y')).toBe('1800');
    const last = list(screen, 'y').lastElementChild!.textContent;
    expect(last).toBe(String(new Date().getFullYear() + 100));
    const days = list(screen, 'd');
    days.style.cssText = 'height: 44px; overflow: auto; display: block';
    for (const item of days.children)
      (item as HTMLElement).style.cssText = 'display: block; height: 44px';
    days.scrollTop = 4 * 44;
    days.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(chosen(screen, 'd')).toBe('5');
  });

  test('values outside the limits look unavailable and cannot be confirmed', async () => {
    const screen = await start({
      ...options,
      min: '2026-01-10',
      max: '2026-12-31',
      picker: wheels(),
    });
    await open(screen);
    const days = list(screen, 'd').children;
    expect(days[0].getAttribute('aria-disabled')).toBe('true');
    (days[0] as HTMLElement).click();
    expect(find<HTMLButtonElement>(screen, '.lu-wheels__confirm').disabled).toBe(true);
    await screen.set({ min: undefined });
    expect(find<HTMLButtonElement>(screen, '.lu-wheels__confirm').disabled).toBe(false);
  });

  test('an empty input starts on today', async () => {
    const screen = await start({ locale: 'pt-BR', picker: wheels({ zone: 'local' }) });
    await open(screen);
    expect(chosen(screen, 'y')).toBe(String(new Date().getFullYear()));
    list(screen, 'd').dispatchEvent(new Event('scroll'));
    screen.remove();
  });
});

inReact('the calendar, its focus and its views', (start) => {
  const options = { locale: 'en-US', value: '2026-12-24' };

  test('the latest onOpen and onClose are called', async () => {
    const screen = await start({ ...options, picker: calendar(), onOpen: () => {} });
    let calls = 0;
    await screen.set({ onOpen: () => calls++, onClose: () => calls++ });
    await open(screen);
    find<HTMLDialogElement>(screen, 'dialog').close();
    await screen.settle();
    expect(calls).toBe(2);
  });

  test('the arrows move from the day that has the focus', async () => {
    const screen = await start({ ...options, max: '2026-12-28', picker: calendar() });
    await open(screen);
    // A day that cannot be chosen takes the focus when clicked, and stays open.
    const refused = find(screen, '[data-date="2026-12-30"]');
    refused.focus();
    await screen.settle();
    expect(focused()).toBe('2026-12-30');
    await keys(screen, '{ArrowLeft}');
    expect(focused()).toBe('2026-12-29');
  });

  test('in a right-to-left page, the left arrow goes to the day on the left', async () => {
    const screen = await start({ ...options, value: '2026-12-23', picker: calendar() });
    screen.form.dir = 'rtl';
    await open(screen);
    const from = (document.activeElement as HTMLElement).getBoundingClientRect().left;
    await keys(screen, '{ArrowLeft}');
    const to = (document.activeElement as HTMLElement).getBoundingClientRect().left;
    expect(to).toBeLessThan(from);
  });

  test('a longer month does not leave the calendar below the window', async () => {
    // April 2027 has five weeks and May six.
    const screen = await start({ ...options, value: '2027-04-15', picker: calendar() });
    await open(screen);
    const box = find<HTMLDialogElement>(screen, 'dialog');
    const height = box.offsetHeight;
    box.close();
    await screen.settle();
    // The calendar just fits below the field.
    screen.form.style.cssText = `position:fixed;left:0;margin:0;top:${
      innerHeight - height - screen.field.offsetHeight - 10
    }px`;
    await open(screen);
    expect(box.getBoundingClientRect().bottom).toBeLessThanOrEqual(innerHeight);
    await click(screen, '.lu-calendar__next');
    expect(box.getBoundingClientRect().bottom).toBeLessThanOrEqual(innerHeight);
  });

  test('choosing a day of the second month keeps the months on screen', async () => {
    const screen = await start({
      ...options,
      picker: calendar({ months: 2, closeOnSelect: false }),
    });
    await open(screen);
    const title = () => find(screen, '.lu-calendar__grid caption').textContent;
    expect(title()).toBe('December 2026');
    await click(screen, '[data-date="2027-01-05"]');
    expect(title()).toBe('December 2026');
  });

  test('an empty field opens on a month with days that can be chosen', async () => {
    const title = async (limits: Record<string, string>) => {
      const screen = await start({ locale: 'en-US', picker: calendar(), ...limits });
      await open(screen);
      const text = find(screen, '.lu-calendar__grid caption').textContent;
      screen.remove();
      screen.form.remove();
      return text;
    };
    expect(await title({ min: '2099-03-10' })).toBe('March 2099');
    expect(await title({ max: '2001-05-20' })).toBe('May 2001');
  });

  test('with two months, the view moves only when the day leaves it', async () => {
    let show: (date: string) => void;
    let first = '';
    const screen = await start({
      ...options,
      picker: calendar({
        months: 2,
        renderFooter: (actions) => {
          show = actions.show;
          first = actions.shown;
          return document.createElement('div');
        },
      }),
    });
    await open(screen);
    const titles = () =>
      [...screen.root.querySelectorAll('.lu-calendar__grid caption')].map((it) => it.textContent);
    const both = ['December 2026', 'January 2027'];
    // Into the second month and back, then before the first one.
    await keys(screen, '{PageDown}');
    expect(titles()).toEqual(both);
    expect(first.slice(0, 7)).toBe('2026-12');
    expect(find<HTMLSelectElement>(screen, '.lu-calendar__month').value).toBe('12');
    await keys(screen, '{PageDown}');
    expect(titles()).toEqual(['January 2027', 'February 2027']);
    await keys(screen, '{PageUp}{PageUp}');
    expect(titles()).toEqual(both);
    await click(screen, '.lu-calendar__next');
    expect(titles()).toEqual(['January 2027', 'February 2027']);
    show!('2027-06-10');
    await screen.settle();
    expect(titles()).toEqual(['June 2027', 'July 2027']);
  });

  test('a date chosen with the same two digits of another century is taken', async () => {
    const screen = await start({
      format: 'dd/MM/yy',
      resolveYear: (year: number) => 2000 + year,
      value: '1920-05-01',
      name: 'day',
      picker: calendar({
        renderFooter: ({ select }) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'choose';
          button.addEventListener('click', () => select('2020-05-01'));
          return button;
        },
      }),
    });
    await open(screen);
    await click(screen, '.choose');
    expect(new FormData(screen.form).get('day')).toBe('2020-05-01');
  });
});
