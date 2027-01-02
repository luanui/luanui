// The Schedule, which is drawn by its controller, handled as a person would.
import axe from 'axe-core';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { frameworks } from '../hosts/every';
import type { Options } from '../hosts/host';
import '../../src/styles/theme.css';
import '../../src/styles/schedule.css';
import {
  mountSchedule,
  unmountSchedule,
  updateSchedule,
  type ScheduleConfig,
  type ScheduleLink,
} from '../../src/schedule/schedule-view';
import type { Appointment, Move, Period } from '../../src/schedule/types';
import { settle } from './entry-run';
import { start as webcomponent } from '../hosts/webcomponent';

// 5 January 2027 is a Tuesday.
const at = (time: string, day = '05') => `2027-01-${day}T${time}:00Z`;
const resources = [
  { id: 'ana', name: 'Dr. Ana' },
  { id: 'bruno', name: 'Dr. Bruno' },
];
const appointment = (
  id: string,
  start: string,
  end: string,
  more: Partial<Appointment> = {},
): Appointment => ({ id, title: id, start: at(start), end: at(end), resource: 'ana', ...more });

const links: ScheduleLink[] = [];

function open(options: ScheduleConfig = {}, width = 900) {
  const root = document.body.appendChild(document.createElement('div'));
  root.className = 'lu-schedule';
  root.dataset.size = options.size || 'medium';
  root.style.width = `${width}px`;
  const link: ScheduleLink = {};
  links.push(link);
  mountSchedule(link, root);
  let config: ScheduleConfig = {
    locale: 'en-US',
    displayZone: 'UTC',
    date: '2027-01-05',
    ...options,
  };
  updateSchedule(link, config);
  const all = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
  const find = <Type extends HTMLElement = HTMLElement>(selector: string) =>
    root.querySelector<Type>(selector)!;
  const label = (node: Element) => node.getAttribute('aria-label')!;
  return {
    root,
    link,
    all,
    find,
    set(next: ScheduleConfig) {
      config = { ...config, ...next };
      updateSchedule(link, config);
    },
    /** The button of a free time, by its time and column. */
    slot: (minute: number, column = 0) =>
      all('.lu-schedule__column')[column].querySelector<HTMLElement>(`[data-key="s${minute}"]`)!,
    item: (id: string) => find(`[data-key="a${id}"]`),
    handle: (id: string) => find(`[data-key="m${id}"]`),
    box: (id: string) => find(`[data-key="a${id}"]`).parentElement!,
    /** Column of an appointment, from 0. */
    columnOf: (id: string) =>
      all('.lu-schedule__column').findIndex((column) =>
        column.querySelector(`[data-key="a${id}"]`),
      ),
    labels: (selector: string) => all(selector).map(label),
    label: (node: Element) => label(node),
    focused: () => label(document.activeElement!),
    live: () => find('.lu-schedule__live').textContent,
  };
}

type Screen = ReturnType<typeof open>;

/** Where an element is, in the units of the screen: minutes from the top and its length. */
const placed = (node: HTMLElement) => [
  +node.style.getPropertyValue('--at') * 30,
  +node.style.getPropertyValue('--long') * 30,
];

function pointer(target: EventTarget, type: string, x: number, y: number, more: object = {}) {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      pointerId: 7,
      pointerType: 'touch',
      clientX: x,
      clientY: y,
      ...more,
    }),
  );
}

/** The middle of the width of a time of a column, at its top. */
function topOf(node: Element) {
  const box = node.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + 2 };
}

const dragTo = (source: HTMLElement, target: HTMLElement) =>
  userEvent.dragAndDrop(source, target, {
    sourcePosition: { x: 8, y: 4 },
    targetPosition: { x: 8, y: 4 },
  });

async function noViolations() {
  const rules = { rules: { region: { enabled: false } } };
  expect((await axe.run(document.body, rules)).violations).toEqual([]);
}

beforeAll(() => page.viewport(1000, 900));

afterEach(() => {
  links.splice(0).forEach(unmountSchedule);
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('the appointments of a day', () => {
  const appointments = [
    appointment('Maria', '09:00', '10:00'),
    appointment('Joao', '09:30', '10:30'),
    appointment('Rita', '10:00', '10:30'),
    appointment('Quick', '12:00', '12:05'),
    appointment('Early', '07:00', '08:30', { resource: 'bruno' }),
    appointment('Dawn', '05:00', '06:00', { resource: 'bruno' }),
    appointment('Late', '17:30', '19:00', { resource: 'bruno' }),
    appointment('Night', '23:00', '23:30', { resource: 'bruno' }),
    appointment('Over', '10:00', '11:00', { resource: 'bruno', start: at('23:00', '04') }),
    appointment('Other', '10:00', '11:00', { resource: 'carla' }),
    appointment('Before', '10:00', '11:00', { start: at('10:00', '04'), end: at('11:00', '04') }),
  ];

  test('are placed by their time and length, one column for each resource', async () => {
    const screen = open({ resources, appointments });
    expect(screen.labels('.lu-schedule__column')).toEqual(['Dr. Ana', 'Dr. Bruno']);
    expect(screen.find('.lu-schedule__title').textContent).toBe('Tuesday, January 5, 2027');
    expect(screen.all('.lu-schedule__column:first-of-type .lu-schedule__slot')).toBeDefined();
    expect(placed(screen.box('Maria'))).toEqual([60, 60]);
    // At the same time they share the width, and a later one takes the free lane.
    const lane = (id: string) =>
      ['--lane', '--lanes'].map((name) => +screen.box(id).style.getPropertyValue(name));
    expect([lane('Maria'), lane('Joao'), lane('Rita'), lane('Quick')]).toEqual([
      [0, 2],
      [1, 2],
      [0, 2],
      [0, 1],
    ]);
    // A few minutes are still tall enough to read and touch.
    expect(placed(screen.box('Quick'))).toEqual([240, 22.5]);
    expect(screen.box('Quick').getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
    // What goes beyond the visible hours is shown as continuing, and nothing is lost.
    const marks = (id: string) =>
      ['data-before', 'data-after'].map((name) => screen.box(id).hasAttribute(name));
    expect(marks('Early')).toEqual([true, false]);
    expect(marks('Late')).toEqual([false, true]);
    expect(placed(screen.box('Dawn'))).toEqual([0, 22.5]);
    expect(placed(screen.box('Night'))).toEqual([577.5, 22.5]);
    expect(marks('Over')).toEqual([true, false]);
    expect(screen.label(screen.item('Over'))).toBe(
      'Over, January 4 at 11:00 PM to January 5 at 11:00 AM, Dr. Bruno, Tuesday, January 5, starts earlier',
    );
    expect(screen.label(screen.item('Late'))).toBe(
      'Late, 5:30 PM to 7:00 PM, Dr. Bruno, Tuesday, January 5, ends later',
    );
    expect(screen.columnOf('Other')).toBe(-1);
    expect(screen.columnOf('Before')).toBe(-1);
    expect(screen.label(screen.slot(480))).toBe(
      '8:00 AM to 8:30 AM, Dr. Ana, Tuesday, January 5, free',
    );
    expect(screen.label(screen.slot(540))).toContain('booked');
    expect(screen.all('[tabindex="0"]')).toHaveLength(1);
    await noViolations();
    // The visible hours and the interval are of the application.
    screen.set({ startHour: 7, endHour: 9, interval: 45 });
    expect(screen.all('.lu-schedule__column:last-of-type .lu-schedule__slot')).toHaveLength(3);
    expect(screen.label(screen.slot(510))).toContain('8:30 AM to 9:00 AM');
    screen.set({ resources: [], appointments: undefined, date: 'nonsense' });
    expect(screen.labels('.lu-schedule__column')).toEqual(['Tuesday, January 5']);
    expect(screen.find('.lu-schedule__pager').hidden).toBe(true);
  });

  test('mark what is not worked, in the language and zone asked for', async () => {
    const screen = open({
      appointments: [appointment('Consulta', '12:00', '13:00', { resource: undefined })],
      locale: 'pt-BR',
      displayZone: 'America/Sao_Paulo',
      showZone: true,
      workingHours: {
        2: { start: '09:00', end: '17:00', breaks: [{ start: '12:00', end: '13:00' }] },
      },
      rootStyle: { '--lu-schedule-slot-height': '3rem' },
      size: 'large',
    });
    expect(screen.find('.lu-schedule__zone').textContent).toBe('America/Sao_Paulo');
    expect(screen.label(screen.slot(510))).toContain('indisponível');
    expect(screen.slot(540).hasAttribute('data-unavailable')).toBe(false);
    expect(screen.slot(720).hasAttribute('data-unavailable')).toBe(true);
    // Stored in UTC, shown in the zone of the clinic.
    expect(screen.label(screen.item('Consulta'))).toContain('9:00 às 10:00');
    expect(screen.find('.lu-schedule__today').textContent).toBe('Hoje');
    // A day that is not listed is not worked.
    screen.set({ date: '2027-01-06', locale: 'es-ES', texts: { today: 'Ahora' } });
    expect(screen.all('.lu-schedule__slot:not([data-unavailable])')).toHaveLength(0);
    expect(screen.find('.lu-schedule__today').textContent).toBe('Ahora');
    await noViolations();
  });

  test('put times where the clock puts them when the clocks change', () => {
    const slots: unknown[] = [];
    const screen = open({
      displayZone: 'America/New_York',
      outputZone: 'America/New_York',
      date: '2027-03-14',
      startHour: 0,
      endHour: 4,
      appointments: [
        appointment('Across', '00:00', '00:00', {
          start: '2027-03-14T01:30:00',
          end: '2027-03-14T03:30:00',
        }),
      ],
      valueZone: 'America/New_York',
      onSlot: (slot) => slots.push(slot),
    });
    expect(placed(screen.box('Across'))).toEqual([90, 120]);
    expect(screen.label(screen.slot(120))).toContain('does not exist');
    expect(screen.slot(120).getAttribute('aria-disabled')).toBe('true');
    screen.slot(120).click();
    screen.slot(90).click();
    expect(slots).toEqual([
      {
        start: '2027-03-14T01:30:00-05:00',
        end: '2027-03-14T03:00:00-04:00',
        zone: 'America/New_York',
      },
    ]);
    // The hour that repeats: both readings are there, and none disappears.
    screen.set({
      date: '2027-11-07',
      appointments: [
        appointment('First', '00:00', '00:00', {
          start: '2027-11-07T05:30:00Z',
          end: '2027-11-07T06:00:00Z',
        }),
        appointment('Again', '00:00', '00:00', {
          start: '2027-11-07T06:30:00Z',
          end: '2027-11-07T07:00:00Z',
        }),
        appointment('Back', '00:00', '00:00', {
          start: '2027-11-07T05:30:00Z',
          end: '2027-11-07T06:15:00Z',
        }),
      ],
    });
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(3);
    expect(placed(screen.box('First'))).toEqual([90, 30]);
    expect(placed(screen.box('Again'))).toEqual([90, 30]);
    // It shows 1:30 to 2:00 and then 1:00 to 1:15, so it covers the whole hour.
    expect(placed(screen.box('Back'))).toEqual([60, 60]);
    screen.slot(60).click();
    screen.set({ repeatedTime: 'second' });
    screen.slot(60).click();
    expect((slots.slice(-2) as Period[]).map((slot) => slot.start)).toEqual([
      '2027-11-07T01:00:00-04:00',
      '2027-11-07T01:00:00-05:00',
    ]);
  });

  test('report what cannot be read, once', async () => {
    const onError = vi.fn();
    const screen = open({
      appointments: [
        appointment('Bad', '09:00', '10:00', { start: 'yesterday' }),
        appointment('Worse', '10:00', '09:00'),
        appointment('Odd', '09:00', '10:00', { end: '' }),
        appointment('Point', '09:00', '09:00'),
      ],
      onError,
    });
    screen.set({ locale: 'en-GB' });
    await settle();
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(1);
    expect(onError.mock.calls.map(([error]) => (error as Error).message)).toEqual([
      'luanui: invalid appointment "Bad"',
      'luanui: invalid appointment "Worse"',
      'luanui: invalid appointment "Odd"',
    ]);
  });

  test('take the content of the application, and keep it while nothing changes', async () => {
    const onOpen = vi.fn();
    const pressed = vi.fn();
    const render = vi.fn((given: Appointment) => {
      const node = document.createElement('span');
      node.textContent = `<b>${given.title}</b> paid `;
      const more = document.createElement('button');
      more.textContent = 'More';
      more.addEventListener('click', pressed);
      node.append(more);
      return node;
    });
    const list = [appointment('Maria', '09:00', '10:00')];
    const screen = open({
      resources,
      appointments: list,
      renderAppointment: render,
      renderResource: (resource) => `★ ${resource.name}`,
      onOpen,
    });
    expect(screen.all('.lu-schedule__heading').map((node) => node.textContent)).toEqual([
      '',
      '★ Dr. Ana',
      '★ Dr. Bruno',
    ]);
    const content = screen.find('.lu-schedule__content > span');
    expect(content.textContent).toBe('<b>Maria</b> paid More');
    expect(screen.item('Maria').getAttribute('aria-describedby')).toBe(content.parentElement!.id);
    screen.item('Maria').focus();
    // A framework gives equal lists and functions again: nothing is drawn, so the focus stays.
    const node = screen.item('Maria');
    screen.set({ appointments: [...list], resources: [...resources], onOpen });
    expect(screen.item('Maria')).toBe(node);
    expect(render).toHaveBeenCalledTimes(1);
    // Something else changes: the content is moved, not made again, and the focus comes back.
    screen.set({ appointments: [...list, appointment('Joao', '11:00', '12:00')] });
    expect(screen.find('.lu-schedule__content > span')).toBe(content);
    expect(document.activeElement).toBe(screen.item('Maria'));
    expect(render).toHaveBeenCalledTimes(2);
    screen.set({ appointments: [{ ...list[0], title: 'Maria Silva' }] });
    expect(render).toHaveBeenCalledTimes(3);
    // Another function draws again, also one with the same source.
    const suffixed = (suffix: string) => (given: Appointment) => `${given.title} ${suffix}`;
    screen.set({ renderAppointment: suffixed('unpaid') });
    screen.set({ renderAppointment: suffixed('paid') });
    expect(screen.find('.lu-schedule__content').textContent).toBe('Maria Silva paid');
    screen.set({ renderAppointment: render });
    // The keys of what is inside it are left alone.
    const inner = screen.find('.lu-schedule__content button');
    inner.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(inner);
    // Its own buttons do not open the appointment; the rest of it does, with what was given.
    await userEvent.click(screen.find('.lu-schedule__content button'));
    expect(pressed).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
    await userEvent.click(screen.item('Maria'));
    expect(onOpen.mock.calls[0][0].title).toBe('Maria Silva');
    await noViolations();
  });
});

describe('periods', () => {
  interface Asked {
    period: Period;
    signal: AbortSignal;
    answer(list?: Appointment[]): void;
    fail(error: unknown): void;
  }

  function server() {
    const asked: Asked[] = [];
    const load = (period: Period, { signal }: { signal: AbortSignal }) =>
      new Promise<Appointment[]>((answer, fail) =>
        asked.push({ period, signal, answer: answer as Asked['answer'], fail }),
      );
    return { asked, load };
  }

  test('are asked for one at a time, with a state of loading, and a late answer is ignored', async () => {
    const { asked, load } = server();
    const onDateChange = vi.fn();
    const onViewChange = vi.fn();
    const screen = open({ load, onDateChange, onViewChange });
    expect(asked[0].period).toEqual({ start: at('00:00'), end: at('00:00', '06') });
    expect(screen.find('.lu-schedule__loading').textContent).toBe('Loading appointments…');
    expect(screen.find('.lu-schedule__grid').getAttribute('aria-busy')).toBe('true');
    // The same period is not asked again, also with another function.
    screen.set({ load: (...given) => load(...given) });
    expect(asked).toHaveLength(1);
    asked[0].answer([appointment('Maria', '09:00', '10:00')]);
    await settle();
    expect(screen.find('.lu-schedule__loading').textContent).toBe('');
    expect(screen.item('Maria')).not.toBeNull();

    await userEvent.click(screen.find('.lu-schedule__view:last-child'));
    expect(onViewChange).toHaveBeenCalledWith('week');
    expect(asked[1].period).toEqual({ start: at('00:00', '03'), end: at('00:00', '10') });
    expect(screen.all('.lu-schedule__column')).toHaveLength(7);
    expect(screen.find('.lu-schedule__title').textContent).toBe('Jan 3, 2027 – Jan 9, 2027');
    await userEvent.click(screen.find('.lu-schedule__next'));
    expect(onDateChange).toHaveBeenLastCalledWith('2027-01-12');
    expect(asked[1].signal.aborted).toBe(true);
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(0);
    asked[1].answer([appointment('Late', '09:00', '10:00')]);
    asked[1].fail(new Error('late'));
    asked[2].answer([
      appointment('Rita', '00:00', '00:00', { start: at('09:00', '12'), end: at('10:00', '12') }),
    ]);
    await settle();
    expect(screen.columnOf('Rita')).toBe(2);
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(1);

    // The same period again, after something was saved: what is shown stays until the answer.
    screen.set({ dependsOn: 1 });
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(1);
    expect(screen.find('.lu-schedule__loading').textContent).toBe('');
    asked[3].answer(undefined);
    await settle();
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(0);

    await userEvent.click(screen.find('.lu-schedule__previous'));
    expect(onDateChange).toHaveBeenLastCalledWith('2027-01-05');
    await userEvent.click(screen.find('.lu-schedule__view:first-child'));
    expect(screen.all('.lu-schedule__column')).toHaveLength(1);
    await userEvent.click(screen.find('.lu-schedule__previous'));
    expect(onDateChange).toHaveBeenLastCalledWith('2027-01-04');
    await userEvent.click(screen.find('.lu-schedule__next'));
    await userEvent.click(screen.find('.lu-schedule__view:first-child'));
    await userEvent.click(screen.find('.lu-schedule__next'));
    expect(onDateChange).toHaveBeenLastCalledWith('2027-01-06');
    // The application may set them too, and then it is not told.
    onDateChange.mockClear();
    screen.set({ date: '2027-02-01', view: 'week', firstDay: 1 });
    expect(screen.find('.lu-schedule__title').textContent).toBe('Feb 1, 2027 – Feb 7, 2027');
    expect(onDateChange).not.toHaveBeenCalled();
    screen.set({ view: undefined });
    expect(screen.all('.lu-schedule__column')).toHaveLength(7);
    screen.set({ load: undefined });
    expect(asked.at(-1)!.signal.aborted).toBe(true);
    asked.at(-1)!.fail('too late');
    await settle();
    expect(screen.find('.lu-schedule__loading').textContent).toBe('');
    expect(screen.find('.lu-schedule__error').textContent).toBe('');
    screen.set({ load });
    const last = asked.at(-1)!;
    unmountSchedule(screen.link);
    expect(last.signal.aborted).toBe(true);
    last.answer([]);
  });

  test('show a failure with a way to try again', async () => {
    const { asked, load } = server();
    const onError = vi.fn();
    const screen = open({ load, onError });
    asked[0].fail('offline');
    await settle();
    expect(screen.find('.lu-schedule__error').textContent).toBe(
      'The appointments could not be loaded.Try again',
    );
    expect(onError).toHaveBeenCalledWith('offline');
    screen.set({ locale: 'en-GB' });
    await noViolations();
    await userEvent.click(screen.find('.lu-schedule__retry'));
    expect(screen.find('.lu-schedule__error').textContent).toBe('');
    expect(document.activeElement!.getAttribute('data-key')).toBe('s480');
    asked[1].answer([]);
    await settle();
    expect(screen.find('.lu-schedule__loading').textContent).toBe('');
    // A function that answers at once, or that throws.
    screen.set({ load: () => [appointment('Maria', '09:00', '10:00')], dependsOn: 'now' });
    expect(screen.item('Maria')).not.toBeNull();
    screen.set({
      load: () => {
        throw 'broken';
      },
      dependsOn: 'then',
    });
    expect(onError).toHaveBeenLastCalledWith('broken');
    expect(screen.find('.lu-schedule__retry')).not.toBeNull();
  });

  test('start today, on the first day of the region, also without the midnight of a day', () => {
    const asked: Period[] = [];
    const load = (period: Period) => {
      asked.push(period);
      return [];
    };
    const screen = open({ date: undefined, view: 'week', load, locale: 'en-GB' });
    const today = new Date().toISOString().slice(0, 10);
    expect(screen.find('[aria-current="date"]')).not.toBeNull();
    expect(screen.find('[data-current] .lu-schedule__heading').getAttribute('aria-current')).toBe(
      'date',
    );
    expect(Date.parse(asked[0].start)).toBeLessThanOrEqual(Date.parse(today));
    // On a phone another day of the week may be on screen, and Today comes back.
    const column = () => screen.find('.lu-schedule__column[data-current]').ariaLabel;
    const shown = column();
    const turn = screen.find('.lu-schedule__forward');
    const way = turn.getAttribute('aria-disabled') === 'true' ? '.lu-schedule__back' : turn;
    (typeof way === 'string' ? screen.find(way) : way).click();
    expect(column()).not.toBe(shown);
    screen.find('.lu-schedule__today').click();
    expect(column()).toBe(shown);
    screen.set({ date: '2027-01-05' });
    screen.find('.lu-schedule__today').click();
    expect(asked).toHaveLength(3);
    screen.find('.lu-schedule__today').click();
    expect(asked).toHaveLength(3);
    // In the day view, Today on today changes nothing.
    screen.set({ view: 'day' });
    screen.set({ date: today });
    const periods = asked.length;
    screen.find('.lu-schedule__today').click();
    expect(asked).toHaveLength(periods);
    // In Brazil the clock of 4 November 2018 started at one in the morning.
    screen.set({ view: 'day', date: '2018-11-04', displayZone: 'America/Sao_Paulo' });
    expect(asked.at(-1)!.start).toBe('2018-11-04T03:00:00Z');
  });

  test('open a week with 500 appointments in under a second', () => {
    const appointments = Array.from({ length: 500 }, (_, index) => {
      const day = String(3 + (index % 7)).padStart(2, '0');
      const minute = 480 + ((index * 25) % 540);
      const time = (value: number) =>
        `2027-01-${day}T${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}:00Z`;
      return { id: index, title: `Patient ${index}`, start: time(minute), end: time(minute + 30) };
    });
    const started = performance.now();
    const screen = open({ view: 'week', appointments, displayZone: 'America/Sao_Paulo' });
    screen.root.getBoundingClientRect();
    const took = performance.now() - started;
    console.log(`500 appointments: ${Math.round(took)} ms`);
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(500);
    expect(took).toBeLessThan(1000);
  });
});

describe('booking and opening', () => {
  const appointments = [
    appointment('Maria', '09:00', '10:00'),
    appointment('Joao', '09:30', '10:00', { resource: 'bruno' }),
  ];

  test('with the keyboard alone', async () => {
    const onSlot = vi.fn();
    const onOpen = vi.fn();
    const screen = open({ resources, appointments, onSlot, onOpen, endHour: 11 });
    screen.slot(480).focus();
    await userEvent.keyboard('{Control>}{ArrowDown}{/Control}{ArrowUp}{ArrowDown}{ArrowDown}');
    expect(screen.focused()).toContain('9:00 AM to 9:30 AM');
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.focused()).toContain('Maria, 9:00 AM');
    await userEvent.keyboard('{Enter}');
    expect(onOpen).toHaveBeenCalledWith(appointments[0]);
    // To the column beside, at the nearest time.
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.focused()).toContain('9:00 AM to 9:30 AM, Dr. Bruno');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.focused()).toContain('Joao');
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.focused()).toContain('9:30 AM to 10:00 AM, Dr. Ana');
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(screen.focused()).toContain('9:00 AM to 9:30 AM, Dr. Ana');
    await userEvent.keyboard('{ArrowLeft}{Home}{Enter}');
    expect(onSlot).toHaveBeenCalledWith({
      start: at('08:00'),
      end: at('08:30'),
      resource: 'ana',
      zone: 'UTC',
    });
    await userEvent.keyboard('{End}{ArrowDown}');
    expect(screen.focused()).toContain('10:30 AM to 11:00 AM');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}x{Escape}');
    expect(screen.focused()).toContain('10:30 AM to 11:00 AM, Dr. Bruno');
    // One stop for the Tab key: the next one leaves the grid.
    expect(screen.all('.lu-schedule__grid [tabindex="0"]')).toEqual([document.activeElement]);
    await userEvent.tab({ shift: true });
    expect(screen.find('.lu-schedule__grid').contains(document.activeElement)).toBe(false);
  });

  test('with the pointer alone, in one column of a week', async () => {
    const onSlot = vi.fn();
    const onOpen = vi.fn();
    const screen = open({ view: 'week', resources: [resources[0]], appointments, onSlot, onOpen });
    await userEvent.click(screen.slot(600, 3));
    expect(onSlot).toHaveBeenCalledWith({
      start: at('10:00', '06'),
      end: at('10:30', '06'),
      resource: 'ana',
      zone: 'UTC',
    });
    await userEvent.click(screen.item('Maria'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(1);
    screen.set({ resources });
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(2);
    await userEvent.click(screen.slot(600, 3));
    expect(onSlot.mock.calls[1][0].resource).toBeUndefined();
    // Nothing moves unless the application asks for it.
    expect(screen.all('.lu-schedule__move')).toHaveLength(0);
    screen.item('Maria').focus();
    screen.set({ view: 'day', resources: [], onOpen: undefined, onSlot: undefined });
    screen.item('Maria').click();
    screen.slot(600).click();
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe('the zone of the screen', () => {
  test('is named with a booking and a move, also when it is the one of the device', () => {
    const onSlot = vi.fn();
    const beforeMove = vi.fn();
    const onMove = vi.fn();
    const screen = open({
      appointments: [appointment('Maria', '12:00', '13:00', { resource: undefined })],
      displayZone: 'America/Sao_Paulo',
      movable: true,
      onSlot,
      beforeMove,
      onMove,
    });
    const named = () => [onSlot, beforeMove, onMove].map((told) => told.mock.lastCall![0].zone);
    const act = (minute: number) => {
      screen.slot(minute).click();
      screen.handle('Maria').click();
      screen.slot(minute).click();
    };
    act(600);
    expect(named()).toEqual(Array(3).fill('America/Sao_Paulo'));
    // The moments are still written in the output zone.
    expect(onSlot.mock.lastCall![0].start).toBe(at('13:00'));
    screen.set({ displayZone: undefined });
    act(660);
    expect(named()).toEqual(Array(3).fill(new Intl.DateTimeFormat().resolvedOptions().timeZone));
  });
});

describe('whose appointment it is, in a week', () => {
  const appointments = [
    appointment('Maria', '09:00', '10:00'),
    appointment('Joao', '09:00', '09:05', { resource: 'bruno' }),
  ];
  const week = (options: ScheduleConfig = {}) =>
    open({ view: 'week', resources, appointments, ...options });
  const nameOn = (screen: Screen, id: string) =>
    screen.box(id).querySelector<HTMLElement>('.lu-schedule__resource');
  /** How many times a text is in what a screen reader reads of a button and its description. */
  const read = (screen: Screen, id: string, text: string) => {
    const button = screen.item(id);
    const content = document.getElementById(button.getAttribute('aria-describedby')!);
    const description = content?.cloneNode(true) as HTMLElement | undefined;
    description?.querySelectorAll('[aria-hidden="true"]').forEach((node) => node.remove());
    return `${screen.label(button)} ${description?.textContent || ''}`.split(text).length - 1;
  };

  test('is written on each card, and read once', async () => {
    const screen = week({ movable: true });
    expect(nameOn(screen, 'Maria')!.textContent).toBe('Dr. Ana');
    expect(nameOn(screen, 'Joao')!.textContent).toBe('Dr. Bruno');
    expect(nameOn(screen, 'Maria')!.getAttribute('aria-hidden')).toBe('true');
    expect(read(screen, 'Maria', 'Dr. Ana')).toBe(1);
    await noViolations();
    screen.set({ resources: [resources[0], { id: 'bruno', name: 'Room 2' }] });
    expect(nameOn(screen, 'Joao')!.textContent).toBe('Room 2');
    // The column or the only resource already says it.
    screen.set({ resources: [resources[0]] });
    expect(nameOn(screen, 'Maria')).toBeNull();
    screen.set({ resources: [] });
    expect(nameOn(screen, 'Maria')).toBeNull();
    screen.set({ resources, view: 'day' });
    expect(nameOn(screen, 'Maria')).toBeNull();
  });

  test('comes after the content of the application', () => {
    const screen = week({ renderAppointment: (given) => `${given.title} paid` });
    expect(screen.box('Maria').textContent).toBe('Maria paidDr. Ana');
    expect(read(screen, 'Maria', 'Dr. Ana')).toBe(1);
    // The content that is kept is not given a second name.
    screen.set({ resources: [{ id: 'ana', name: 'Ana Melo' }, resources[1]] });
    expect(screen.box('Maria').textContent).toBe('Maria paidAna Melo');
  });

  const long = 'Maria Aparecida de Souza Albuquerque';
  const rooms = [
    { id: 'ana', name: 'Dr. Ana' },
    { id: 'bruno', name: 'Dr. Bruno Vasconcelos de Albuquerque' },
  ];
  /** An appointment of so many minutes, from 9:00. */
  const lasting = (id: string, minutes: number, title = long, hour = '09') =>
    appointment(id, `${hour}:00`, `${hour}:${minutes}`, { resource: 'bruno', title });
  const parts = (screen: Screen, id: string) => {
    const box = (part: string) =>
      screen.box(id).querySelector(`.lu-schedule__${part}`)!.getBoundingClientRect();
    return {
      card: screen.box(id).getBoundingClientRect(),
      title: box('name'),
      resource: box('resource'),
      time: box('time'),
      handle: screen.handle(id).getBoundingClientRect(),
    };
  };
  const isCut = (screen: Screen, id: string, part: string) => {
    const node = screen.box(id).querySelector<HTMLElement>(`.lu-schedule__${part}`)!;
    return (
      node.scrollWidth > node.clientWidth && getComputedStyle(node).textOverflow === 'ellipsis'
    );
  };

  test.each(['small', 'medium', 'large'] as const)(
    'shares the line of a short card with the title, which keeps most of it (%s)',
    (size) => {
      for (const minutes of [15, 20]) {
        const screen = week({
          size,
          movable: true,
          resources: rooms,
          appointments: [lasting('both', minutes), lasting('short', minutes, 'Rui', '11')],
        });
        for (const id of ['both', 'short']) {
          const { card, title, resource, time, handle } = parts(screen, id);
          // The title is there, whole in height, and the name is beside it.
          expect(title.width).toBeGreaterThan(0);
          expect(title.top).toBeGreaterThanOrEqual(card.top);
          expect(title.bottom).toBeLessThanOrEqual(card.bottom);
          expect(resource.top).toBeLessThan(title.bottom);
          expect(resource.left).toBeGreaterThanOrEqual(title.right);
          expect(resource.right).toBeLessThanOrEqual(handle.left + 1);
          // The position already shows the time, and a time cut in half could be misread.
          expect(time.width).toBe(0);
        }
        expect(parts(screen, 'both').title.width).toBeGreaterThan(
          parts(screen, 'both').resource.width * 1.5,
        );
        expect([isCut(screen, 'both', 'name'), isCut(screen, 'both', 'resource')]).toEqual([
          true,
          true,
        ]);
        // A short title leaves its space to the name.
        expect(isCut(screen, 'short', 'name')).toBe(false);
        expect(parts(screen, 'short').resource.width).toBeGreaterThan(
          parts(screen, 'short').title.width,
        );
        unmountSchedule(links.pop()!);
        document.body.replaceChildren();
      }
    },
  );

  test('goes right after the title on a card with room', () => {
    const screen = week({
      movable: true,
      appointments: [appointment('Maria', '09:00', '10:00')],
    });
    const { card, title, resource, time } = parts(screen, 'Maria');
    expect(resource.top).toBeGreaterThanOrEqual(title.bottom - 1);
    expect(time.top).toBeGreaterThanOrEqual(resource.bottom - 1);
    expect(time.bottom).toBeLessThanOrEqual(card.bottom);
  });

  /** What is seen of a part of a card. Half a time could be misread. */
  const seen = (screen: Screen, id: string, part: string) => {
    const card = screen.box(id).getBoundingClientRect();
    const box = screen.box(id).querySelector(`.lu-schedule__${part}`)!.getBoundingClientRect();
    if (box.left >= card.right || box.top >= card.bottom) return 'none';
    return box.right <= card.right && box.bottom <= card.bottom ? 'whole' : 'cut';
  };
  const crowded = [
    appointment('a', '09:00', '10:00', { title: 'Maria Souza' }),
    appointment('b', '09:30', '10:00', { title: 'João Lima', resource: 'bruno' }),
    appointment('c', '10:00', '11:30', { title: 'Ultrasound, Ana Reis', resource: 'bruno' }),
    appointment('d', '11:00', '12:00', { title: 'Team meeting' }),
  ];

  test.each(['small', 'medium', 'large'] as const)(
    'stays on cards that share a time, and no time is cut in half (%s)',
    (size) => {
      const screen = week({ size, movable: true, appointments: crowded });
      for (const { id } of crowded as { id: string }[]) {
        expect([id, seen(screen, id, 'name'), seen(screen, id, 'resource')]).toEqual([
          id,
          'whole',
          'whole',
        ]);
        expect([id, seen(screen, id, 'time')]).not.toEqual([id, 'cut']);
      }
      // A long card still has room for it.
      expect(seen(screen, 'c', 'time')).toBe('whole');
    },
  );

  test.each(['small', 'medium', 'large'] as const)(
    'leaves no time cut in half on the narrow cards of a day (%s)',
    (size) => {
      const appointments = [15, 30, 60].map((minutes, index) =>
        appointment(`n${index}`, '09:00', minutes === 60 ? '10:00' : `09:${minutes}`, {
          title: 'Maria Aparecida de Souza',
        }),
      );
      const screen = open({ size, movable: true, appointments });
      screen.root.style.width = '400px';
      // Three share the time, so each is narrow.
      expect(screen.box('n0').getBoundingClientRect().width).toBeLessThan(150);
      for (const id of ['n0', 'n1', 'n2']) {
        expect([id, seen(screen, id, 'time')]).not.toEqual([id, 'cut']);
      }
      expect(seen(screen, 'n0', 'time')).toBe('none');
    },
  );

  test.each(['small', 'medium', 'large'] as const)(
    'keeps the time on a half hour of a narrow column (%s)',
    (size) => {
      // The first one started before the hours shown, so its position does not tell when.
      const appointments = [
        appointment('Rui', '07:30', '08:30'),
        appointment('Ana', '09:00', '09:30'),
      ];
      const screen = open({ size, movable: true, appointments });
      screen.root.style.width = '270px';
      expect([seen(screen, 'Rui', 'time'), seen(screen, 'Ana', 'time')]).toEqual([
        'whole',
        'whole',
      ]);
    },
  );

  test('leaves the time beside the title on a wide card', () => {
    const screen = open({ appointments: [appointment('Maria', '09:00', '09:30')] });
    const box = (part: string) =>
      screen.box('Maria').querySelector(`.lu-schedule__${part}`)!.getBoundingClientRect();
    expect(box('time').top).toBeLessThan(box('name').bottom);
    expect(seen(screen, 'Maria', 'time')).toBe('whole');
    // A long title moves it to the next line whole.
    for (let letters = 30; letters < 60; letters++) {
      screen.set({
        appointments: [appointment('Maria', '09:00', '09:30', { title: 'Ana '.repeat(letters) })],
      });
      const time = screen.box('Maria').querySelector('.lu-schedule__time')!;
      expect(time.getClientRects()).toHaveLength(1);
    }
  });

  test('is never cut in half under a long title on a short wide card', () => {
    const screen = open({ appointments: [] }, 500);
    for (let words = 1; words <= 30; words++) {
      const title = 'exam '.repeat(words).trim();
      screen.set({ appointments: [appointment('a', '09:00', '09:15', { title })] });
      expect([words, seen(screen, 'a', 'time')]).not.toEqual([words, 'cut']);
    }
  });

  test('is what a very short card cuts, under the content of the application', () => {
    const screen = week({
      appointments: [lasting('both', 15)],
      renderAppointment: (given) => {
        const node = document.createElement('div');
        node.textContent = given.id as string;
        return node;
      },
    });
    const card = screen.box('both').getBoundingClientRect();
    const content = screen.box('both').querySelector('.lu-schedule__content > div')!;
    const name = nameOn(screen, 'both')!;
    expect(content.getBoundingClientRect().bottom).toBeLessThanOrEqual(card.bottom);
    expect(name.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      content.getBoundingClientRect().bottom,
    );
    expect(name.getBoundingClientRect().bottom).toBeGreaterThan(card.bottom);
  });
});
describe('around a clock change', () => {
  // New York. The clock goes from 2:00 back to 1:00 on 7 November, and from 2:00 to 3:00 on 14 March.
  const autumn = {
    date: '2027-11-07',
    change: Date.parse('2027-11-07T06:00:00Z'),
    ahead: [-4, -5],
  };
  const spring = {
    date: '2027-03-14',
    change: Date.parse('2027-03-14T07:00:00Z'),
    ahead: [-5, -4],
  };
  const from = (start: number, end: number, id = 'Maria') =>
    appointment(id, '00:00', '00:00', {
      start: new Date(start).toISOString(),
      end: new Date(end).toISOString(),
      resource: undefined,
    });
  const night = (options: ScheduleConfig) =>
    open({ displayZone: 'America/New_York', startHour: 0, endHour: 4, ...options });

  test.each([autumn, spring])(
    'shows no booked time as free on $date',
    ({ date, change, ahead }) => {
      const screen = night({ date });
      const minute = 60_000;
      const midnight = Date.parse(date);
      const spans: [number, number][] = [
        // Long ones, which reach the change by their end or their start.
        [change - 600 * minute, change + 15 * minute],
        [change - 15 * minute, change + 600 * minute],
      ];
      for (let start = -90; start <= 60; start += 15) {
        for (const long of [15, 30, 45, 60, 90, 120]) {
          spans.push([change + start * minute, change + (start + long) * minute]);
        }
      }
      for (const repeatedTime of ['first', 'second'] as const) {
        for (const [start, end] of spans) {
          screen.set({ repeatedTime, appointments: [from(start, end)] });
          const wrong = new Set<number>();
          for (let moment = start; moment < end; moment += 15 * minute) {
            const hours = ahead[moment < change ? 0 : 1];
            const reading = (moment - midnight) / minute + hours * 60;
            const slot = Math.floor(reading / 30) * 30;
            if (slot < 0 || slot >= 240) continue;
            if (!screen.label(screen.slot(slot)).includes('booked')) wrong.add(slot);
          }
          expect([(start - change) / minute, (end - change) / minute, ...wrong]).toEqual([
            (start - change) / minute,
            (end - change) / minute,
          ]);
        }
      }
    },
  );

  test.each([
    // 1:30 and 45 minutes reaches the second 1:00, and in spring it reaches 3:00.
    { ...autumn, booked: autumn.change },
    { ...spring, booked: spring.change },
  ])('books nothing over an appointment drawn elsewhere on $date', ({ date, booked }) => {
    const onSlot = vi.fn();
    const onMove = vi.fn();
    const screen = night({ date, interval: 45, onSlot, onMove, movable: true });
    screen.slot(90).click();
    expect(onSlot).toHaveBeenCalledTimes(1);
    screen.set({ appointments: [from(booked, booked + 900_000)] });
    expect(screen.label(screen.slot(90))).toContain('booked');
    expect(screen.slot(90).getAttribute('aria-disabled')).toBe('true');
    expect(screen.slot(90).hasAttribute('data-taken')).toBe(true);
    screen.slot(90).click();
    expect(onSlot).toHaveBeenCalledTimes(1);
    expect(screen.live()).toBe('booked');
    // A move has its own length, and the application decides about it as on any booked time.
    screen.handle('Maria').click();
    expect(screen.slot(90).hasAttribute('aria-disabled')).toBe(false);
    screen.slot(90).click();
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  test('says the times the clock reads, and which one where it reads them twice', () => {
    const at = (time: string, day = '07') => Date.parse(`2027-11-${day}T${time}:00Z`);
    const screen = night({ date: autumn.date });
    const said = (start: number, end: number) => {
      screen.set({ appointments: [from(start, end)] });
      const label = screen.label(screen.item('Maria'));
      // The tooltip of the pointer is no second reading of the name, as a description would be.
      expect(screen.item('Maria').title).toBe('');
      expect(screen.item('Maria').querySelector('span')!.title).toBe(label);
      return label.split(', ')[1];
    };
    expect(said(at('05:30'), at('06:15'))).toBe('1:30 AM GMT-4 to 1:15 AM GMT-5');
    // The card says the same.
    expect(screen.find('.lu-schedule__time').textContent).toBe('1:30 AM GMT-4 – 1:15 AM GMT-5');
    // Wholly in the second reading, and only one end of it in the hour that repeats.
    expect(said(at('06:15'), at('06:45'))).toBe('1:15 AM GMT-5 to 1:45 AM GMT-5');
    expect(said(at('04:30'), at('05:30'))).toBe('12:30 AM to 1:30 AM GMT-4');
    // Across the change, but with times the clock reads once.
    expect(said(at('04:00'), at('08:00'))).toBe('12:00 AM to 3:00 AM');
    expect(said(at('12:00', '06'), at('06:15'))).toMatch(
      /^November 6 at 8:00 AM to November 7 at 1:15 AM GMT-5$/,
    );
  });
  test('keeps the length of an appointment that is dragged', () => {
    const screen = night({
      date: autumn.date,
      movable: true,
      // From 1:00 to the second 1:30, which is an hour and a half.
      appointments: [from(autumn.change - 3_600_000, autumn.change + 1_800_000)],
    });
    const held = topOf(screen.handle('Maria'));
    const target = topOf(screen.slot(0));
    pointer(screen.handle('Maria'), 'pointerdown', held.x, held.y);
    pointer(document.body, 'pointermove', target.x, target.y);
    expect(placed(screen.find('.lu-schedule__ghost'))[1]).toBe(90);
    pointer(document.body, 'pointercancel', target.x, target.y);
  });
});

test('writes the column selector large enough for iOS not to zoom', () => {
  const screen = open();
  expect(getComputedStyle(screen.find('.lu-schedule__select')).fontSize).toBe('16px');
});

describe('the short name of a resource', () => {
  const full = 'Dr. Ana Beatriz Vasconcelos de Albuquerque';
  const team = [
    { id: 'ana', name: full, shortName: 'Ana' },
    { id: 'bruno', name: 'Dr. Bo', shortName: 'B.' },
  ];
  const week = (options: ScheduleConfig = {}) =>
    open({
      view: 'week',
      resources: team,
      movable: true,
      appointments: [
        appointment('Maria', '09:00', '10:00'),
        appointment('Joao', '11:00', '11:15'),
        appointment('Rui', '13:00', '14:00', { resource: 'bruno' }),
      ],
      ...options,
    });
  const written = (screen: Screen, id: string) =>
    screen.box(id).querySelector('.lu-schedule__resource')!.textContent;

  test.each([undefined, (given: Appointment) => `${given.title} paid`])(
    'is written on a card only where the full name does not fit',
    async (renderAppointment) => {
      const screen = week({ renderAppointment });
      await expect.poll(() => written(screen, 'Maria'), { timeout: 10_000 }).toBe('Ana');
      // Also on a card with one line, and not where the full one fits.
      await expect.poll(() => written(screen, 'Joao'), { timeout: 10_000 }).toBe('Ana');
      expect(written(screen, 'Rui')).toBe('Dr. Bo');
      // Read and shown by the pointer in full.
      expect(screen.label(screen.item('Maria'))).toContain(full);
      expect(screen.item('Maria').querySelector('span')!.title).toContain(full);
      // It follows the width.
      screen.root.style.width = '3000px';
      await expect.poll(() => written(screen, 'Maria'), { timeout: 10_000 }).toBe(full);
      screen.root.style.width = '900px';
      await expect.poll(() => written(screen, 'Maria'), { timeout: 10_000 }).toBe('Ana');
      // Without one, the full name stays, cut.
      screen.set({ resources: [{ id: 'ana', name: full }, team[1]] });
      await settle();
      expect(written(screen, 'Maria')).toBe(full);
    },
  );

  test('is not used for a column or the list of columns', () => {
    const screen = week({ view: 'day' });
    expect(screen.labels('.lu-schedule__column')).toEqual([full, 'Dr. Bo']);
    expect(screen.all('.lu-schedule__heading')[1].textContent).toBe(full);
    expect(screen.find<HTMLSelectElement>('.lu-schedule__select').options[0].text).toBe(full);
  });
});

describe('moving', () => {
  const start = () => [
    appointment('Maria', '09:00', '10:00'),
    appointment('Fixed', '11:00', '12:00', { fixed: true }),
  ];
  const day = (options: ScheduleConfig) =>
    open({ resources, appointments: start(), movable: true, ...options });
  const times = (screen: Screen, id: string) => [screen.columnOf(id), placed(screen.box(id))[0]];

  test('without dragging, with the keyboard alone', async () => {
    const moves: Move[] = [];
    const onMove = vi.fn((move: Move) => void moves.push(move));
    const screen = day({ onMove });
    expect(screen.all('.lu-schedule__move')).toHaveLength(1);
    expect(screen.label(screen.item('Fixed'))).toContain('cannot be moved');
    screen.item('Maria').focus();
    await userEvent.tab();
    expect(screen.focused()).toContain('Move: Maria');
    await noViolations();
    await userEvent.keyboard('{Enter}');
    expect(screen.focused()).toContain('9:00 AM to 9:30 AM, Dr. Ana');
    expect(screen.find('.lu-schedule__moving').textContent).toContain('Moving Maria.');
    expect(screen.live()).toContain('Moving Maria.');
    await noViolations();
    // Only the free times are walked through.
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}');
    expect(screen.focused()).toContain('10:00 AM to 10:30 AM, Dr. Bruno');
    await userEvent.keyboard('{Enter}');
    expect(moves[0]).toMatchObject({
      appointment: start()[0],
      start: at('10:00'),
      end: at('11:00'),
      resource: 'bruno',
    });
    expect(times(screen, 'Maria')).toEqual([1, 120]);
    expect(screen.focused()).toContain('Maria, 10:00 AM to 11:00 AM, Dr. Bruno');
    expect(screen.live()).toBe('Maria was moved.');
    // Until the application gives its data, the new place stays.
    screen.set({ appointments: start() });
    expect(times(screen, 'Maria')).toEqual([1, 120]);
    screen.set({ appointments: [{ ...start()[0], title: 'New name' }, start()[1]] });
    expect(times(screen, 'Maria')).toEqual([1, 120]);
    screen.set({ appointments: [appointment('Maria', '14:00', '15:00'), start()[1]] });
    expect(times(screen, 'Maria')).toEqual([0, 360]);
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  test('can be given up, and the same time is no move', async () => {
    const onMove = vi.fn();
    const screen = day({ onMove });
    await userEvent.click(screen.handle('Maria'));
    await userEvent.keyboard('{Escape}{Escape}');
    expect(screen.focused()).toContain('Maria, 9:00 AM');
    expect(screen.find('.lu-schedule__moving').hidden).toBe(true);
    await userEvent.click(screen.handle('Maria'));
    await userEvent.click(screen.find('.lu-schedule__cancel'));
    await userEvent.click(screen.handle('Maria'));
    screen.handle('Maria').click();
    expect(screen.root.hasAttribute('data-moving')).toBe(false);
    await userEvent.click(screen.handle('Maria'));
    await userEvent.click(screen.slot(540));
    expect(screen.root.hasAttribute('data-moving')).toBe(false);
    expect(onMove).not.toHaveBeenCalled();
    // Turned off in the middle of a move.
    await userEvent.click(screen.handle('Maria'));
    screen.set({ movable: false });
    expect(screen.find('.lu-schedule__moving').hidden).toBe(true);
    expect(screen.all('.lu-schedule__move')).toHaveLength(0);
  });

  test('to another week, and to a time that does not exist', async () => {
    const onMove = vi.fn((move: Move) => void move);
    const screen = day({ onMove, view: 'week', resources: [] });
    await userEvent.click(screen.handle('Maria'));
    await userEvent.click(screen.find('.lu-schedule__next'));
    await userEvent.click(screen.slot(600, 0));
    expect(onMove.mock.calls[0][0]).toMatchObject({ start: at('10:00', '10'), resource: 'ana' });
    screen.set({
      displayZone: 'America/New_York',
      date: '2027-03-14',
      startHour: 1,
      appointments: [
        appointment('Skip', '00:00', '00:00', {
          start: '2027-03-14T12:00:00Z',
          end: '2027-03-14T13:00:00Z',
        }),
      ],
    });
    // Dropped on the hour the clock skipped.
    const target = topOf(screen.slot(120, 0));
    const from = topOf(screen.handle('Skip'));
    pointer(screen.handle('Skip'), 'pointerdown', from.x, from.y);
    pointer(document.body, 'pointermove', target.x, target.y);
    pointer(document.body, 'pointerup', target.x, target.y);
    expect(screen.live()).toBe('This time does not exist on this day.');
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  test('waits for the application, which may refuse or fail', async () => {
    let answer!: (value: boolean) => void;
    let fail!: (error: unknown) => void;
    const onError = vi.fn();
    const onMove = vi.fn();
    const beforeMove = vi.fn(
      () =>
        new Promise<boolean>((resolve, reject) => {
          answer = resolve;
          fail = reject;
        }),
    );
    const screen = day({ beforeMove, onMove, onError });
    const move = async (slot: number) => {
      screen.handle('Maria').click();
      screen.slot(slot, 1).click();
      await settle();
    };
    await move(600);
    expect(screen.box('Maria').hasAttribute('data-pending')).toBe(true);
    expect(screen.label(screen.item('Maria'))).toContain('saving');
    // While it waits, it cannot be moved again.
    screen.handle('Maria').click();
    expect(screen.root.hasAttribute('data-moving')).toBe(false);
    const handle = topOf(screen.handle('Maria'));
    pointer(screen.handle('Maria'), 'pointerdown', handle.x, handle.y);
    pointer(document.body, 'pointermove', handle.x, handle.y + 90);
    expect(screen.all('.lu-schedule__ghost')).toHaveLength(0);
    answer(false);
    await settle();
    expect(times(screen, 'Maria')).toEqual([0, 60]);
    expect(screen.live()).toBe('Maria was not moved.');
    expect(onMove).not.toHaveBeenCalled();

    await move(600);
    answer(true);
    await settle();
    expect(times(screen, 'Maria')).toEqual([1, 120]);
    expect(onMove).toHaveBeenCalledExactlyOnceWith({
      appointment: start()[0],
      start: at('10:00'),
      end: at('11:00'),
      resource: 'bruno',
      zone: 'UTC',
    });
    expect(beforeMove).toHaveBeenLastCalledWith(onMove.mock.lastCall![0]);
    // Refused after one that was accepted: it goes back to that one.
    await move(660);
    fail('offline');
    await settle();
    expect(times(screen, 'Maria')).toEqual([1, 120]);
    expect(onError).toHaveBeenCalledWith('offline');

    // The data of the application changes while it waits.
    await move(720);
    screen.set({ appointments: [appointment('Maria', '15:00', '16:00')] });
    answer(false);
    await settle();
    expect(times(screen, 'Maria')).toEqual([0, 420]);

    screen.set({ beforeMove: () => false });
    await move(600);
    expect(times(screen, 'Maria')).toEqual([0, 420]);
    screen.set({
      beforeMove: () => {
        throw 'broken';
      },
    });
    await move(600);
    expect(times(screen, 'Maria')).toEqual([0, 420]);
    expect(onError).toHaveBeenLastCalledWith('broken');
    screen.set({ beforeMove: undefined, onMove: undefined });
    await move(600);
    expect(times(screen, 'Maria')).toEqual([1, 120]);
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  test('keeps the new place until the application loads again', async () => {
    const list = start();
    const load = vi.fn(async () => list);
    let answer!: (value: boolean) => void;
    const screen = day({
      load,
      appointments: undefined,
      beforeMove: () => new Promise<boolean>((resolve) => (answer = resolve)),
    });
    await settle();
    screen.handle('Maria').click();
    screen.slot(600, 1).click();
    answer(true);
    await settle();
    expect(load).toHaveBeenCalledTimes(1);
    expect(times(screen, 'Maria')).toEqual([1, 120]);
    // What the server says is what is shown, even when it did not save the move.
    screen.set({ dependsOn: 'saved' });
    await settle();
    expect(times(screen, 'Maria')).toEqual([0, 60]);
    // A move still waiting stays while the period loads again.
    screen.handle('Maria').click();
    screen.slot(660, 0).click();
    screen.set({ dependsOn: 'again' });
    await settle();
    expect(times(screen, 'Maria')).toEqual([0, 180]);
    // An answer after the component left changes nothing.
    const onMove = vi.fn();
    screen.set({ onMove });
    unmountSchedule(screen.link);
    answer(true);
    await settle();
    expect(onMove).not.toHaveBeenCalled();
  });

  test('a refused move does not bring an earlier one back over a later answer', async () => {
    let answer!: (value: boolean) => void;
    const screen = day({
      load: () => start(),
      appointments: undefined,
      beforeMove: () => new Promise<boolean>((resolve) => (answer = resolve)),
    });
    await settle();
    const move = async (minute: number, accepted: boolean, dependsOn?: string) => {
      screen.handle('Maria').click();
      screen.slot(minute, 0).click();
      if (dependsOn) screen.set({ dependsOn });
      await settle();
      answer(accepted);
      await settle();
    };
    await move(660, true);
    // The server, asked after that, says the appointment is where it was.
    await move(780, false, 'saved');
    expect(times(screen, 'Maria')).toEqual([0, 60]);
    // Without another answer, the accepted move is what a refusal gives back.
    await move(660, true);
    await move(780, false);
    expect(times(screen, 'Maria')).toEqual([0, 180]);
  });

  test('shows a move to another day while it is saved, on the period that load answers', async () => {
    const maria = appointment('Maria', '09:00', '10:00');
    const load = ({ start }: Period) => (start.startsWith('2027-01-05') ? [maria] : []);
    let answer!: (value: boolean) => void;
    const screen = day({
      load,
      appointments: undefined,
      beforeMove: () => new Promise<boolean>((resolve) => (answer = resolve)),
    });
    screen.handle('Maria').click();
    screen.find('.lu-schedule__next').click();
    screen.slot(660, 0).click();
    expect(screen.columnOf('Maria')).toBe(0);
    expect(screen.label(screen.slot(660, 0))).toContain('booked');
    // Refused, it is where it was.
    answer(false);
    await settle();
    expect(screen.item('Maria')).toBeNull();
    screen.find('.lu-schedule__previous').click();
    expect(screen.columnOf('Maria')).toBe(0);
  });

  test('by dragging with the mouse', async () => {
    const onMove = vi.fn((move: Move) => void move);
    const onOpen = vi.fn();
    const screen = day({ onMove, onOpen });
    await dragTo(screen.item('Maria'), screen.slot(780, 1));
    expect(onMove.mock.calls[0][0]).toMatchObject({
      start: at('13:00'),
      end: at('14:00'),
      resource: 'bruno',
    });
    expect(times(screen, 'Maria')).toEqual([1, 300]);
    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.all('.lu-schedule__ghost')).toHaveLength(0);
    // Without moving, it is a click.
    await userEvent.click(screen.item('Maria'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    // A fixed one has no handle and does not move.
    await dragTo(screen.item('Fixed'), screen.slot(840, 1));
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  test('by dragging with a finger, by the handle', async () => {
    const onMove = vi.fn((move: Move) => void move);
    const screen = day({ onMove });
    const press = (target = screen.handle('Maria'), more: object = {}) => {
      const from = topOf(target);
      pointer(target, 'pointerdown', from.x, from.y, more);
      return from;
    };
    const drag = (type: string, node: Element, more: object = {}) => {
      const to = topOf(node);
      pointer(document.body, type, to.x, to.y, more);
    };
    // A finger on the rest of the appointment scrolls the page, and another button does nothing.
    press(screen.item('Maria'));
    drag('pointermove', screen.slot(780, 1));
    press(screen.handle('Maria'), { button: 2 });
    drag('pointermove', screen.slot(780, 1));
    expect(screen.all('.lu-schedule__ghost')).toHaveLength(0);

    const from = press();
    drag('pointermove', screen.slot(780, 1), { pointerId: 8 });
    pointer(document.body, 'pointermove', from.x + 2, from.y);
    drag('pointerup', screen.slot(780, 1), { pointerId: 8 });
    expect(screen.all('.lu-schedule__ghost')).toHaveLength(0);
    drag('pointermove', screen.slot(780, 1));
    drag('pointermove', screen.slot(810, 1));
    expect(screen.all('.lu-schedule__ghost')).toHaveLength(1);
    expect(screen.find('.lu-schedule__ghost').textContent).toBe('1:30 PM');
    expect(screen.box('Maria').hasAttribute('data-dragging')).toBe(true);
    // Outside the columns there is nowhere to drop.
    pointer(document.body, 'pointermove', 0, 0);
    expect(screen.all('.lu-schedule__ghost')).toHaveLength(0);
    pointer(document.body, 'pointerup', 0, 0);
    expect(screen.box('Maria').hasAttribute('data-dragging')).toBe(false);

    // Given up: by the system, or with Escape.
    press();
    drag('pointermove', screen.slot(780, 1));
    drag('pointercancel', screen.slot(780, 1));
    drag('pointerup', screen.slot(780, 1));
    press();
    drag('pointermove', screen.slot(780, 1));
    await userEvent.keyboard('a{Escape}');
    expect(screen.all('.lu-schedule__ghost')).toHaveLength(0);
    drag('pointerup', screen.slot(780, 1));
    // Back where it was, or let go without moving.
    press();
    drag('pointermove', screen.slot(780, 1));
    drag('pointerup', screen.slot(540, 0));
    press();
    drag('pointerup', screen.slot(540, 0));
    expect(onMove).not.toHaveBeenCalled();

    press();
    drag('pointermove', screen.slot(780, 0));
    drag('pointerup', screen.slot(780, 0));
    expect(onMove.mock.calls[0][0]).toMatchObject({ start: at('13:00'), resource: 'ana' });
    // The click that may follow a drag is not one.
    screen.handle('Maria').dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    screen.item('Maria').dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    expect(screen.root.hasAttribute('data-moving')).toBe(false);
  });

  test('by days of a week, also what crosses midnight', async () => {
    const onMove = vi.fn((move: Move) => void move);
    const night = appointment('Night', '00:00', '00:00', {
      start: at('22:00'),
      end: at('02:00', '06'),
    });
    const screen = day({
      onMove,
      view: 'week',
      firstDay: 0,
      appointments: [night],
      startHour: 0,
      endHour: 24,
    });
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(2);
    // By the part of the second day, one hour down and one day ahead.
    const part = screen.all('.lu-schedule__move')[1];
    const from = topOf(part);
    pointer(part, 'pointerdown', from.x, from.y);
    const step =
      screen.slot(60, 0).getBoundingClientRect().top -
      screen.slot(0, 0).getBoundingClientRect().top;
    const width = screen.all('.lu-schedule__column')[0].getBoundingClientRect().width;
    pointer(document.body, 'pointermove', from.x + width, from.y + step);
    // The page changes while dragging.
    screen.set({ dependsOn: 1, locale: 'en-GB' });
    pointer(document.body, 'pointerup', from.x + width, from.y + step);
    expect(onMove.mock.calls[0][0]).toMatchObject({
      start: at('23:00', '06'),
      end: at('03:00', '07'),
    });
  });
});

describe('what must not go wrong', () => {
  const maria = () => appointment('Maria', '09:00', '10:00');
  const day = (options: ScheduleConfig) =>
    open({ resources, appointments: [maria()], movable: true, ...options });
  const click = (node: HTMLElement, detail: number) =>
    node.dispatchEvent(new MouseEvent('click', { detail, bubbles: true }));
  const mouse = { pointerType: 'mouse', buttons: 1 };
  /** Presses on a node and moves to the top of another, without letting go. */
  function grab(source: HTMLElement, target: Element, more: object = {}) {
    const from = topOf(source);
    const to = topOf(target);
    pointer(source, 'pointerdown', from.x, from.y, more);
    pointer(document.body, 'pointermove', to.x, to.y, more);
    return () => pointer(document.body, 'pointerup', to.x, to.y, more);
  }

  test('a free time gives what it says, and a double click gives it once', () => {
    const onSlot = vi.fn();
    const onOpen = vi.fn();
    const screen = day({ onSlot, onOpen, startHour: 7, endHour: 9, interval: 45 });
    click(screen.slot(510), 1);
    click(screen.slot(510), 2);
    expect(onSlot.mock.calls).toEqual([
      [{ start: at('08:30'), end: at('09:00'), resource: 'ana', zone: 'UTC' }],
    ]);
    screen.set({ startHour: 8, endHour: 18, interval: 30 });
    click(screen.item('Maria'), 1);
    click(screen.item('Maria'), 2);
    expect(onOpen).toHaveBeenCalledTimes(1);
    // The second click of a double click on the handle does not move to the time under it.
    screen.handle('Maria').click();
    click(screen.slot(510, 1), 2);
    expect(screen.root.hasAttribute('data-moving')).toBe(true);
    screen.set({ displayZone: 'America/New_York', date: '2027-03-14', startHour: 1 });
    screen.slot(120).click();
    expect(screen.live()).toBe('This time does not exist on this day.');
  });

  test('no time is offered as free while the appointments are not known', async () => {
    let answer!: (list: unknown) => void;
    const load = () => new Promise<Appointment[]>((resolve) => (answer = resolve as typeof answer));
    const onSlot = vi.fn();
    const onError = vi.fn();
    const screen = day({ load, onSlot, onError });
    const refused = (state: string) => {
      expect(screen.label(screen.slot(480))).not.toContain('free');
      expect(screen.label(screen.slot(480))).toContain(state);
      screen.slot(480).click();
    };
    refused('Loading');
    // Something that is not a list is a failure, not a day without appointments.
    answer({ appointments: [] });
    await settle();
    refused('could not be loaded');
    expect(onSlot).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  test('a move follows what the application gives while it is made', async () => {
    const onMove = vi.fn();
    const screen = day({ onMove });
    // Cancelled by someone else while the person chooses the new time.
    screen.handle('Maria').click();
    screen.set({ appointments: undefined });
    expect(screen.root.hasAttribute('data-moving')).toBe(false);
    expect(screen.live()).toBe('Maria was not moved.');
    // Made longer while the person chooses: the new length is moved.
    screen.set({ appointments: [maria()] });
    screen.handle('Maria').click();
    screen.set({ appointments: [appointment('Maria', '09:00', '11:00')] });
    screen.slot(720, 0).click();
    expect(onMove.mock.lastCall![0]).toMatchObject({ start: at('12:00'), end: at('14:00') });
    onMove.mockClear();

    // The same while dragging, and also when moving is turned off.
    for (const change of [
      { appointments: [] },
      { appointments: [appointment('Maria', '15:00', '16:00')] },
      { movable: false },
      { startHour: 7 },
    ]) {
      screen.set({ movable: true, startHour: 8, appointments: [maria()] });
      const release = grab(screen.handle('Maria'), screen.slot(780, 1));
      screen.set(change);
      release();
      expect(screen.all('.lu-schedule__ghost')).toHaveLength(0);
    }
    // Only pressed, so there is no move to say anything about.
    screen.set({ appointments: [maria()] });
    const said = screen.live();
    const held = topOf(screen.handle('Maria'));
    pointer(screen.handle('Maria'), 'pointerdown', held.x, held.y);
    screen.set({ appointments: [] });
    expect(screen.live()).toBe(said);
    screen.set({ movable: true, startHour: 8, appointments: [maria()] });
    // A mouse that moves with no button down lost the release, so it is not a drag.
    grab(screen.handle('Maria'), screen.slot(780, 1), { pointerType: 'mouse' })();
    // A second finger starts over.
    grab(screen.handle('Maria'), screen.slot(780, 1));
    const from = topOf(screen.handle('Maria'));
    pointer(screen.handle('Maria'), 'pointerdown', from.x, from.y, { pointerId: 9 });
    expect(screen.all('.lu-schedule__ghost, [data-dragging]')).toHaveLength(0);
    pointer(document.body, 'pointerup', from.x, from.y, { pointerId: 9 });
    expect(onMove).not.toHaveBeenCalled();
    // The mouse after a drag still opens what cannot be moved.
    const onOpen = vi.fn();
    screen.set({
      onOpen,
      appointments: [
        maria(),
        appointment('F', '11:00', '12:00', {
          fixed: true,
        }),
      ],
    });
    grab(screen.handle('Maria'), screen.slot(780, 1), mouse)();
    await userEvent.click(screen.item('F'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  test('a move with loaded appointments follows what the server says', async () => {
    let list: Appointment[] | Error = [maria()];
    const load = async () => {
      if (list instanceof Error) throw list;
      return list;
    };
    const onMove = vi.fn();
    const screen = day({ appointments: undefined, load, onMove });
    const reload = async (next: typeof list, dependsOn: number) => {
      list = next;
      screen.set({ dependsOn });
      await settle();
    };
    await settle();
    const moving = () => screen.root.hasAttribute('data-moving');
    screen.handle('Maria').click();
    // Kept while it is only hidden, and on a week that says nothing about it.
    await reload([{ ...maria(), resource: 'carla' }], 1);
    expect(moving()).toBe(true);
    list = [];
    screen.find('.lu-schedule__next').click();
    await settle();
    expect(moving()).toBe(true);
    screen.find('.lu-schedule__previous').click();
    await settle();
    expect(moving()).toBe(false);
    expect(screen.live()).toBe('Maria was not moved.');

    // What is on screen after a failure may be old, so nothing is moved over it.
    await reload([maria()], 2);
    await reload(new Error('offline'), 3);
    grab(screen.handle('Maria'), screen.slot(780, 1))();
    expect(screen.live()).toBe('The appointments could not be loaded.');
    expect(onMove).not.toHaveBeenCalled();
  });

  test('a drop goes where it is seen, on the day and at the moment meant', () => {
    const onMove = vi.fn();
    const screen = open({
      view: 'week',
      appointments: [maria()],
      movable: true,
      onMove,
      rootStyle: { width: '650px' },
    });
    // Beside the schedule, where a column that is scrolled out of sight would be.
    const from = topOf(screen.handle('Maria'));
    const hidden = topOf(screen.slot(600, 6));
    expect(hidden.x).toBeGreaterThan(screen.root.getBoundingClientRect().right);
    pointer(screen.handle('Maria'), 'pointerdown', from.x, from.y);
    pointer(document.body, 'pointermove', hidden.x, hidden.y);
    pointer(document.body, 'pointerup', hidden.x, hidden.y);
    // Nor on a title, which is not a time.
    grab(screen.handle('Maria'), screen.all('.lu-schedule__heading')[1])();
    expect(onMove).not.toHaveBeenCalled();

    // Held by its end and dropped near the top: it stays on the day of that column.
    screen.set({
      rootStyle: { width: '900px' },
      view: 'day',
      startHour: 0,
      endHour: 8,
      appointments: [appointment('Long', '01:00', '05:00')],
    });
    const box = screen.box('Long').getBoundingClientRect();
    const top = topOf(screen.slot(120));
    pointer(screen.item('Long'), 'pointerdown', top.x, box.bottom - 5, mouse);
    pointer(document.body, 'pointermove', top.x, top.y, mouse);
    pointer(document.body, 'pointerup', top.x, top.y, mouse);
    expect(onMove.mock.lastCall![0]).toMatchObject({ start: at('00:00'), end: at('04:00') });

    // Pulled past the last time: it does not start on the next day.
    screen.set({
      startHour: 16,
      endHour: 24,
      interval: 60,
      appointments: [appointment('Night', '22:20', '22:50')],
    });
    const night = topOf(screen.item('Night'));
    const bottom = screen.find('.lu-schedule__column .lu-schedule__times').getBoundingClientRect();
    pointer(screen.item('Night'), 'pointerdown', night.x, night.y, mouse);
    pointer(document.body, 'pointermove', night.x, bottom.bottom - 1, mouse);
    pointer(document.body, 'pointerup', night.x, bottom.bottom - 1, mouse);
    expect(onMove.mock.lastCall![0]).toMatchObject({ start: at('23:20') });
    screen.set({ startHour: 0, endHour: 4, interval: 30 });

    // Only the column changes, in the second reading of a repeated hour: the moment stays.
    screen.set({
      resources,
      displayZone: 'America/New_York',
      date: '2027-11-07',
      appointments: [
        appointment('Again', '00:00', '00:00', {
          start: '2027-11-07T06:30:00Z',
          end: '2027-11-07T07:00:00Z',
        }),
      ],
    });
    screen.handle('Again').click();
    screen.slot(90, 1).click();
    expect(onMove.mock.lastCall![0]).toMatchObject({
      start: '2027-11-07T06:30:00Z',
      resource: 'bruno',
    });
  });

  test('a move being saved is not added to what load answers for another dependsOn', async () => {
    let list = [maria()];
    let accept!: (value: boolean) => void;
    const screen = day({
      appointments: undefined,
      load: () => list,
      beforeMove: () => new Promise<boolean>((resolve) => (accept = resolve)),
    });
    screen.handle('Maria').click();
    screen.slot(600, 1).click();
    // Such as another unit chosen in a list of the application.
    list = [];
    screen.set({ dependsOn: 'other' });
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(0);
    accept(true);
    await settle();
    expect(screen.all('.lu-schedule__appointment')).toHaveLength(0);
  });

  test('an answer asked before a move was accepted does not undo it', async () => {
    const answers: ((list: Appointment[]) => void)[] = [];
    let accept!: (value: boolean) => void;
    const screen = day({
      appointments: undefined,
      load: () => new Promise<Appointment[]>((resolve) => answers.push(resolve)),
      beforeMove: () => new Promise<boolean>((resolve) => (accept = resolve)),
    });
    answers[0]([maria()]);
    await settle();
    screen.handle('Maria').click();
    screen.slot(600, 1).click();
    screen.set({ dependsOn: 'refresh' });
    accept(true);
    await settle();
    // It was asked while the move was not saved yet.
    answers[1]([maria()]);
    await settle();
    expect(screen.columnOf('Maria')).toBe(1);
    screen.set({ dependsOn: 'after' });
    answers[2]([maria()]);
    await settle();
    expect(screen.columnOf('Maria')).toBe(0);
  });

  test('an answer to a move counts once, and a failure never leaves it saving', async () => {
    const onMove = vi.fn();
    const onError = vi.fn(() => {
      throw new Error('the log is down');
    });
    const screen = day({ onMove });
    const move = async (slot: number, beforeMove: unknown) => {
      screen.set({ beforeMove: beforeMove as ScheduleConfig['beforeMove'] });
      screen.handle('Maria').click();
      screen.slot(slot, 1).click();
      await settle();
    };
    await move(600, () => ({
      then(done: (value: boolean) => void) {
        done(true);
        done(true);
      },
    }));
    expect(onMove).toHaveBeenCalledTimes(1);
    screen.set({ onError });
    const caught = (event: PromiseRejectionEvent) => event.preventDefault();
    window.addEventListener('unhandledrejection', caught);
    // Such as an observable, which is not an answer.
    await move(660, () => ({ subscribe() {} }));
    await settle();
    window.removeEventListener('unhandledrejection', caught);
    expect(screen.box('Maria').hasAttribute('data-pending')).toBe(false);
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  test('a template that fails, or data that holds itself, does not leave old appointments', async () => {
    const onError = vi.fn();
    const data: Record<string, unknown> = { record: 12n };
    data.self = data;
    const screen = open({
      resources,
      onError,
      appointments: [
        appointment('Maria', '09:00', '10:00', { data }),
        appointment('Bad', '10:00', '10:00', { start: at('09:00', '06'), end: at('10:00', '06') }),
      ],
      renderAppointment: (given) => {
        if (given.title === 'Bad') throw 'broken template';
        return given.title;
      },
      renderResource: () => {
        throw 'broken title';
      },
    });
    expect(screen.item('Maria')).not.toBeNull();
    expect(screen.all('.lu-schedule__heading')[1].textContent).toBe('Dr. Ana');
    screen.set({ date: '2027-01-06' });
    expect(screen.columnOf('Maria')).toBe(-1);
    expect(screen.find('.lu-schedule__content').textContent).toBe('Bad 9:00 AM – 10:00 AM');
    await settle();
    expect(onError).toHaveBeenCalledWith('broken template');
    expect(onError).toHaveBeenCalledWith('broken title');

    // One record shared by appointments: changing to another shared one is still a change.
    const [ana, rui] = [{ name: 'Ana' }, { name: 'Rui' }];
    const list = (last: object) =>
      [ana, rui, last].map((patient, index) =>
        appointment(String(index), `1${index}:00`, `1${index}:30`, { data: patient }),
      );
    screen.set({
      date: '2027-01-05',
      appointments: list(ana),
      renderAppointment: (given) => (given.data as { name: string }).name,
    });
    screen.set({ appointments: list(rui) });
    expect(screen.box('2').textContent).toBe('Rui');
  });

  test('the focus and the column of a professional stay where the person left them', async () => {
    const screen = open({
      resources,
      movable: true,
      appointments: [maria()],
      renderAppointment: () => {
        const more = document.createElement('button');
        more.textContent = 'More';
        return more;
      },
    });
    const content = screen.find('.lu-schedule__content button');
    content.focus();
    screen.set({ appointments: [maria(), appointment('Joao', '11:00', '12:00')] });
    expect(document.activeElement).toBe(content);
    // Cancel leaves when moving is turned off, and the focus goes to the grid.
    screen.handle('Maria').click();
    screen.find('.lu-schedule__cancel').focus();
    screen.set({ movable: false });
    expect(screen.find('.lu-schedule__grid').contains(document.activeElement)).toBe(true);

    // On a phone, the column is told and stays, also when the application echoes the date.
    screen.set({ rootStyle: { width: '360px' } });
    const current = () => screen.find('[data-current]').getAttribute('aria-label');
    screen.find('.lu-schedule__forward').click();
    expect(screen.live()).toBe('Dr. Bruno');
    screen.find('.lu-schedule__next').click();
    screen.set({ date: '2027-01-06' });
    expect(current()).toBe('Dr. Bruno');
    screen.set({ date: '2027-01-07' });
    expect(current()).toBe('Dr. Bruno');
    screen.set({ resources: [{ id: 'carla', name: 'Dr. Carla' }, ...resources] });
    expect(current()).toBe('Dr. Bruno');

    // The Tab key still reaches the column on screen after the focus was in another.
    screen.set({ date: '2027-01-05', resources });
    screen.find('.lu-schedule__back').click();
    screen.item('Maria').focus();
    screen.find('.lu-schedule__forward').click();
    expect(screen.find('[data-current] [tabindex="0"]')).not.toBeNull();
    // A key held down does not act again.
    const held = new KeyboardEvent('keydown', {
      key: 'Enter',
      repeat: true,
      bubbles: true,
      cancelable: true,
    });
    expect(screen.slot(480, 1).dispatchEvent(held)).toBe(false);
    // Two with the same id are still two on screen.
    screen.set({ appointments: [maria(), maria()] });
    expect(screen.all('.lu-schedule__content button')).toHaveLength(2);
  });
});

describe('on a phone', () => {
  test('keeps a width in a dialog that takes the width of its content', () => {
    const dialog = document.body.appendChild(document.createElement('dialog'));
    const screen = open();
    screen.root.style.width = '';
    dialog.append(screen.root);
    dialog.showModal();
    expect(screen.root.getBoundingClientRect().width).toBeGreaterThan(100);
  });

  test('one column is shown at a time, and the person moves between them', async () => {
    await page.viewport(390, 800);
    const screen = open({ resources, appointments: [appointment('Maria', '09:00', '10:00')] }, 360);
    const shown = () =>
      screen
        .all('.lu-schedule__column')
        .filter((column) => column.offsetWidth)
        .map((column) => column.getAttribute('aria-label'));
    const select = screen.find<HTMLSelectElement>('.lu-schedule__select');
    expect(shown()).toEqual(['Dr. Ana']);
    await userEvent.click(screen.find('.lu-schedule__forward'));
    expect(shown()).toEqual(['Dr. Bruno']);
    expect(select.value).toBe('1');
    expect(screen.find('.lu-schedule__forward').getAttribute('aria-disabled')).toBe('true');
    screen.find('.lu-schedule__forward').click();
    screen.find('.lu-schedule__back').click();
    expect(shown()).toEqual(['Dr. Ana']);
    await userEvent.selectOptions(select, 'Dr. Bruno');
    expect(shown()).toEqual(['Dr. Bruno']);
    await noViolations();
    // The arrows also bring the column beside.
    screen.slot(480, 1).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(shown()).toEqual(['Dr. Ana']);
    expect(screen.focused()).toContain('Dr. Ana');
    screen.set({ view: 'week', resources: [] });
    expect(shown()).toEqual(['Tuesday, January 5']);
    screen.find('.lu-schedule__forward').click();
    screen.find('.lu-schedule__next').click();
    expect(shown()).toEqual(['Tuesday, January 12']);
    await page.viewport(1000, 900);
  });
});

test('a schedule with no options shows today, and is left clean', () => {
  const root = document.body.appendChild(document.createElement('div'));
  const link: ScheduleLink = {};
  updateSchedule(link, {});
  mountSchedule(link, root);
  updateSchedule(link, {});
  expect(root.querySelectorAll('.lu-schedule__column')).toHaveLength(1);
  updateSchedule(link, { view: 'week' });
  expect(root.querySelectorAll('.lu-schedule__column')).toHaveLength(7);
  updateSchedule(link, { view: 'day' });
  expect(root.hasAttribute('data-lu-root')).toBe(true);
  updateSchedule(link, { startHour: '' as unknown as number, endHour: '' as unknown as number });
  expect(root.querySelectorAll('.lu-schedule__slot')).toHaveLength(2);
  unmountSchedule(link);
  unmountSchedule(link);
  expect(root.childElementCount).toBe(0);
  expect(root.hasAttribute('data-lu-root')).toBe(false);
});

describe.each(frameworks)('a schedule in %s', (_name, start) => {
  test('shows the appointments, takes new ones and tells which was opened', async () => {
    const container = document.body.appendChild(document.createElement('div'));
    const onOpen = vi.fn();
    const booking = {
      id: 1,
      start: '2026-12-24T09:00:00Z',
      end: '2026-12-24T10:00:00Z',
      title: 'Exam',
    };
    const app = await start(
      container,
      {
        locale: 'en-US',
        date: '2026-12-24',
        displayZone: 'UTC',
        appointments: [booking],
        onOpen,
      } as unknown as Options,
      'Schedule',
    );
    await settle();
    const exam = () => container.querySelector<HTMLElement>('button[aria-label*="Exam"]');
    await userEvent.click(exam()!);
    expect(onOpen).toHaveBeenCalledWith(booking);
    await app.set({ appointments: [] } as unknown as Options);
    await settle();
    expect(exam()).toBeNull();
    app.remove();
    container.remove();
  });
});

describe('what stays where the person left it', () => {
  afterEach(() => window.scrollTo(0, 0));

  const appointment = (day = '05', more: Partial<Appointment> = {}): Appointment => ({
    id: 'Maria',
    title: 'Maria',
    resource: 'ana',
    start: `2027-01-${day}T09:00:00Z`,
    end: `2027-01-${day}T10:00:00Z`,
    ...more,
  });

  describe('drawing again with the focus in the grid', () => {
    test('does not scroll the page back to the focused time', () => {
      const screen = open({ appointments: [] });
      const below = document.body.appendChild(document.createElement('div'));
      below.style.height = '3000px';
      screen.slot(480).focus();
      window.scrollTo(0, 1200);
      expect(window.scrollY).toBe(1200);
      // New data arrives, as after polling, while the person reads something else on the page.
      screen.set({ appointments: [appointment()] });
      expect(window.scrollY).toBe(1200);
    });

    test('does not scroll the week back to the focused time', () => {
      const screen = open({ view: 'week', appointments: [], rootStyle: { width: '650px' } });
      const grid = screen.find('.lu-schedule__grid');
      screen.slot(480).focus();
      // Far enough for the column with the focus to be out of sight.
      grid.scrollLeft = grid.scrollWidth;
      const left = grid.scrollLeft;
      expect(left).toBeGreaterThan(150);
      screen.set({ appointments: [appointment()] });
      expect(grid.scrollLeft).toBe(left);
    });
  });

  test('a move to another day stays when the list follows `onDateChange`', async () => {
    const onMove = vi.fn();
    // The application gives the appointments of the day on screen.
    const days: Record<string, Appointment[]> = { '2027-01-05': [appointment()] };
    const screen = open({
      movable: true,
      appointments: days['2027-01-05'],
      onMove,
      onDateChange: (date) => screen.set({ date, appointments: days[date] || [] }),
    });
    await userEvent.click(screen.find('[data-key="mMaria"]'));
    await userEvent.click(screen.find('.lu-schedule__next'));
    expect(screen.find('.lu-schedule__live').textContent).not.toBe('Maria was not moved.');
    expect(screen.root.hasAttribute('data-moving')).toBe(true);
    await userEvent.click(screen.slot(600));
    expect(onMove).toHaveBeenCalledOnce();
  });

  test('a move being saved is seen on its new day, also when the list has that day only', () => {
    const screen = open({
      movable: true,
      appointments: [appointment()],
      beforeMove: () => new Promise<boolean>(() => {}),
    });
    screen.handle('Maria').click();
    screen.find('.lu-schedule__next').click();
    screen.set({ appointments: [] });
    screen.slot(600).click();
    expect(screen.item('Maria')).not.toBeNull();
    screen.find('.lu-schedule__previous').click();
    expect(screen.item('Maria')).toBeNull();
  });

  test('an appointment is opened with the object the application gave last', () => {
    const onOpen = vi.fn();
    // The same on screen, with a function of its own, which only the object tells apart.
    const give = () => ({ ...appointment(), data: { open: () => {} } });
    const screen = open({ appointments: [give()], onOpen });
    const last = give();
    screen.set({ appointments: [last] });
    screen.item('Maria').click();
    expect(onOpen.mock.lastCall![0]).toBe(last);
  });

  test('an end hour that is no number, as an attribute may give, is the default', () => {
    const screen = open({ endHour: '18:00' as unknown as number });
    expect(screen.all('.lu-schedule__slot')).toHaveLength(20);
  });

  test('the arrows go to the column on their side in a right-to-left page', async () => {
    document.body.dir = 'rtl';
    const screen = open({ resources, appointments: [] });
    const [first, second] = screen
      .all('.lu-schedule__column')
      .map((column) => column.getBoundingClientRect().left);
    expect(second).toBeLessThan(first);
    screen.slot(480, 0).focus();
    await userEvent.keyboard('{ArrowLeft}');
    document.body.removeAttribute('dir');
    expect(document.activeElement).toBe(screen.slot(480, 1));
  });

  test('a title with a dollar sign is announced as it is written', () => {
    const title = 'Plan US$$ 50 $&';
    const screen = open({ movable: true, appointments: [appointment('05', { title })] });
    screen.find('[data-key="mMaria"]').click();
    expect(screen.find('.lu-schedule__live').textContent).toContain(`Moving ${title}.`);
  });

  test('a change inside a Map of `data` draws the content again', () => {
    const list = (paid: boolean) => [appointment('05', { data: new Map([['paid', paid]]) })];
    const screen = open({
      appointments: list(false),
      renderAppointment: (given) =>
        (given.data as Map<string, boolean>).get('paid') ? 'paid' : 'unpaid',
    });
    expect(screen.find('.lu-schedule__content').textContent).toBe('unpaid');
    screen.set({ appointments: list(true) });
    expect(screen.find('.lu-schedule__content').textContent).toBe('paid');
  });

  test('a Web Component whose `locale` attribute is removed keeps working', async () => {
    const container = document.body.appendChild(document.createElement('div'));
    const app = await webcomponent(
      container,
      { date: '2027-01-05', displayZone: 'UTC' } as unknown as Options,
      'Schedule',
    );
    const element = container.querySelector('lu-schedule')!;
    const errors: string[] = [];
    const heard = (event: ErrorEvent) => {
      errors.push(event.message);
      event.preventDefault();
    };
    window.addEventListener('error', heard);
    element.setAttribute('locale', 'pt-BR');
    element.removeAttribute('locale');
    await settle();
    window.removeEventListener('error', heard);
    expect(errors).toEqual([]);
    app.remove();
  });
});
