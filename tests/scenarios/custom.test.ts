// What the application replaces: texts, names, styles of each part and what its formats receive.
import axe from 'axe-core';
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { clearButton, partStyles } from '../../src/addons/index';
import { patternDateTime } from '../../src/formats/index';
import { calendar, timeSlots, wheels } from '../../src/pickers/index';
import '../../src/styles/theme.css';
import '../../src/styles/date-input.css';
import '../../src/styles/date-range.css';
import '../../src/styles/picker.css';
import '../../src/styles/calendar.css';
import '../../src/styles/wheels.css';
import '../../src/styles/time-slots.css';
import { inEveryTarget, type Screen } from './run';

const part = (screen: Screen, name: string) => screen.form.querySelector<HTMLElement>(`.${name}`)!;
const all = (screen: Screen, name: string) => [
  ...screen.form.querySelectorAll<HTMLElement>(`.${name}`),
];
const open = async (screen: Screen, which = 0) => {
  await userEvent.click(all(screen, 'lu-date-input__button')[which]);
  await screen.settle();
};
const click = async (screen: Screen, element: HTMLElement) => {
  await userEvent.click(element);
  await screen.settle();
};
const day = (screen: Screen, date: string) =>
  screen.form.querySelector<HTMLElement>(`dialog[open] [data-date="${date}"]`)!;
const type = async (screen: Screen, keys: string) => {
  screen.field.focus();
  screen.field.select();
  await userEvent.keyboard(keys);
  await screen.settle();
};

const months = 'Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' ').map((it) => `${it}!`);
const weekdays = 'Do Se Te Qa Qi Sx Sa'.split(' ');

inEveryTarget('parts of an input', (start) => {
  const options = { value: '2026-12-24', locale: 'en-US' };

  test('receive classes and declarations, also those drawn later', async () => {
    const screen = await start({
      ...options,
      picker: calendar(),
      addons: [
        clearButton(),
        partStyles({
          'lu-date-input': { class: 'own-root' },
          'lu-date-input__button': { class: 'own round', style: { borderRadius: 7 } },
          'lu-date-input__clear': { style: '--own: ";x"; color: rgb(1, 2, 3) !important' },
          'lu-calendar__day': { class: 'own-day', style: { '--own-day': 'yes' } },
          'lu-calendar__footer': { class: '  ' },
        }),
      ],
    });
    const button = part(screen, 'lu-date-input__button');
    expect(screen.root.classList.contains('own-root')).toBe(true);
    expect([...button.classList]).toEqual(['lu-date-input__button', 'own', 'round']);
    expect(button.style.borderRadius).toBe('7px');
    const clear = part(screen, 'lu-date-input__clear');
    expect(clear.style.color).toBe('rgb(1, 2, 3)');
    expect(clear.style.getPropertyPriority('color')).toBe('important');
    expect(clear.style.getPropertyValue('--own')).toBe('";x"');
    await open(screen);
    expect(day(screen, '2026-12-01').classList.contains('own-day')).toBe(true);
    await userEvent.keyboard('{PageDown}');
    await screen.settle();
    expect(day(screen, '2027-01-05').classList.contains('own-day')).toBe(true);
    expect(day(screen, '2027-01-05').style.getPropertyValue('--own-day')).toBe('yes');
  });

  test('lose them when the application takes them back', async () => {
    const screen = await start({
      ...options,
      picker: calendar(),
      addons: [partStyles({ 'lu-date-input__button': { class: 'own', style: 'color: red' } })],
    });
    const button = part(screen, 'lu-date-input__button');
    await screen.set({
      addons: [partStyles({ 'lu-date-input__button': { class: 'other' } })],
    });
    expect([...button.classList]).toEqual(['lu-date-input__button', 'other']);
    expect(button.style.color).toBe('');
    await screen.set({
      addons: [partStyles({ 'lu-date-input__button': { style: { color: 'blue' } } })],
    });
    await screen.set({ addons: [] });
    expect([...button.classList]).toEqual(['lu-date-input__button']);
    expect(button.style.color).toBe('');
  });

  test('take the names of the application in the calendar and in the wheels', async () => {
    const texts = { months, weekdays };
    const screen = await start({ ...options, picker: calendar({ texts, firstDay: 1 }) });
    await open(screen);
    const month = part(screen, 'lu-calendar__month') as HTMLSelectElement;
    expect(month.selectedOptions[0].textContent).toBe('Dez!');
    const header = screen.form.querySelector('th')!;
    expect([header.textContent, header.getAttribute('abbr')]).toEqual(['Se', 'Se']);
    expect(screen.form.querySelector('caption')!.textContent).toBe('Dez! 2026');
    expect(day(screen, '2026-12-24').getAttribute('aria-label')).toBe('Qi, Dez! 24, 2026');
    expect((await axe.run(screen.form)).violations).toEqual([]);
    await userEvent.keyboard('{Escape}');
    await screen.set({ picker: undefined });
    await screen.set({ picker: wheels({ texts }) });
    await open(screen);
    expect(part(screen, 'lu-wheels__wheel--M').textContent).toContain('Dez!');
  });

  test('a header of the application takes the place of the lists and arrows', async () => {
    const shown: string[] = [];
    const screen = await start({
      ...options,
      picker: calendar({
        renderHeader: (actions) => {
          shown.push(actions.shown);
          const next = document.createElement('button');
          next.type = 'button';
          next.className = 'own-next';
          next.textContent = 'Next';
          next.onclick = () => actions.show('2027-02-10');
          return next;
        },
      }),
    });
    await open(screen);
    expect(part(screen, 'lu-calendar__header')).toBeNull();
    await click(screen, part(screen, 'own-next'));
    expect(shown.at(-1)).toBe('2027-02-10');
    expect((document.activeElement as HTMLElement).dataset.date).toBe('2027-02-10');
  });

  test('tells the formats of the application which settings are in use', async () => {
    const write = vi.fn((date: object) => date);
    const read = vi.fn((value: unknown) => value as never);
    const display = vi.fn(() => 'shown');
    const screen = await start({
      valueFormat: { read, write },
      outputFormat: { read, write },
      value: { year: 2026, month: 12, day: 24 },
      displayFormat: display,
    });
    const settings = { format: 'dd/MM/yyyy' };
    expect(read.mock.calls[0]).toMatchObject([expect.anything(), 'UTC', settings]);
    await type(screen, '25122026');
    const parts = { year: 2026, month: 12, day: 25 };
    expect(write.mock.calls.at(-1)).toMatchObject([parts, 'UTC', { ...settings, parts }]);
    await screen.leave();
    expect(display.mock.calls.at(-1)).toMatchObject([parts, undefined, settings]);
  });
});

inEveryTarget(
  'formats of a date with a time',
  (start) => {
    const options = { format: 'dd/MM/yyyy HH:mm', displayZone: 'UTC' };
    const moment = Date.parse('2026-12-24T14:30:00Z');

    test('receive the parts, the moment and the settings', async () => {
      const writeMoment = vi.fn((value: number) => value);
      const readMoment = vi.fn((value: unknown) => value as number);
      const display = vi.fn(() => 'shown');
      const format = { readMoment, writeMoment };
      const screen = await start({
        ...options,
        valueFormat: format,
        outputFormat: format,
        value: moment,
        displayFormat: display,
      } as never);
      const settings = { format: options.format, displayZone: 'UTC' };
      expect(readMoment.mock.calls[0]).toMatchObject([moment, 'UTC', settings]);
      expect(display.mock.calls.at(-1)).toMatchObject([
        { hour: 14 },
        undefined,
        { ...settings, moment },
      ]);
      await type(screen, '241220261430');
      expect(writeMoment.mock.calls.at(-1)).toMatchObject([
        moment,
        'UTC',
        { ...settings, moment, parts: { day: 24, hour: 14, minute: 30 } },
      ]);
    });

    test('can be a pattern, to receive and to deliver', async () => {
      const format = patternDateTime('yyyy.MM.dd HH.mm');
      const screen = await start({
        ...options,
        valueFormat: format,
        outputFormat: format,
        value: '2026.12.24 14.30',
      } as never);
      expect(screen.field.value).toBe('24/12/2026 14:30');
      await type(screen, '251220260800');
      expect(screen.last()?.value).toBe('2026.12.25 08.00');
    });

    test('a list left open after a time keeps the choice, and can change it', async () => {
      const onChange = vi.fn();
      const screen = await start({
        ...options,
        onChange,
        value: '2026-12-24T09:00:00Z',
        picker: calendar({
          closeOnSelect: false,
          time: timeSlots({ times: ['09:00', '10:00', '11:00'], texts: { label: 'Vaga' } }),
        }),
      } as never);
      await open(screen);
      const list = part(screen, 'lu-slots');
      expect(list.getAttribute('aria-label')).toBe('Vaga');
      await click(screen, all(screen, 'lu-slots__item')[1]);
      await click(screen, all(screen, 'lu-slots__item')[2]);
      expect(part(screen, 'lu-picker').hasAttribute('open')).toBe(true);
      expect(screen.field.value).toBe('24/12/2026 11:00');
      expect(all(screen, 'lu-slots__item')[2].getAttribute('aria-selected')).toBe('true');
      expect(onChange).not.toHaveBeenCalled();
      await userEvent.keyboard('{Escape}');
      await screen.settle();
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  },
  'DateTimeInput',
);

inEveryTarget(
  'parts and formats of a period',
  (start) => {
    test('name each side of the wheels as the fields are named', async () => {
      const screen = await start({
        format: 'dd/MM/yyyy',
        startLabel: 'Entrada',
        picker: wheels({ texts: { hour: 'Hora' } }),
      } as never);
      await open(screen);
      expect(part(screen, 'lu-wheels__title').textContent).toBe('Entrada');
    });

    test('style what is between the sides', async () => {
      const screen = await start({
        format: 'dd/MM/yyyy',
        addons: [
          partStyles({
            'lu-date-range__separator': { class: 'own' },
            'lu-date-range__side--end': { style: { opacity: 0.5 } },
          }),
        ],
      });
      expect(part(screen, 'lu-date-range__separator').classList.contains('own')).toBe(true);
      expect(part(screen, 'lu-date-range__side--end').style.opacity).toBe('0.5');
      await screen.set({ addons: [] });
      expect(part(screen, 'lu-date-range__separator').classList.contains('own')).toBe(false);
    });

    test('tells the formats of each side the settings and the moment', async () => {
      const writeMoment = vi.fn((value: number) => value);
      const display = vi.fn(() => 'shown');
      await start({
        format: 'dd/MM/yyyy HH:mm',
        displayZone: 'UTC',
        withTime: true,
        displayFormat: display,
        outputFormat: { readMoment: vi.fn(), writeMoment },
        value: { start: '2026-12-24T09:00:00Z', end: '2026-12-25T09:00:00Z' },
      } as never);
      const moment = Date.parse('2026-12-24T09:00:00Z');
      const settings = { format: 'dd/MM/yyyy HH:mm', displayZone: 'UTC' };
      expect(display.mock.calls).toContainEqual([
        expect.objectContaining({ day: 24 }),
        undefined,
        expect.objectContaining({ ...settings, moment }),
      ]);
      expect(writeMoment.mock.calls[0]).toMatchObject([moment, 'UTC', { ...settings, moment }]);
    });
  },
  'DateRangeInput',
);
