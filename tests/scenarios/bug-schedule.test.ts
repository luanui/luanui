import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '../../src/styles/theme.css';
import '../../src/styles/schedule.css';
import {
  mountSchedule,
  unmountSchedule,
  updateSchedule,
  type ScheduleConfig,
  type ScheduleLink,
} from '../../src/schedule/schedule-view';
import type { Appointment, Period } from '../../src/schedule/types';

const links: ScheduleLink[] = [];

function open(options: ScheduleConfig, width = 900) {
  const frame = document.body.appendChild(document.createElement('div'));
  frame.style.width = `${width}px`;
  const root = frame.appendChild(document.createElement('div'));
  root.className = 'lu-schedule';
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
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  return {
    root,
    find,
    set(next: ScheduleConfig) {
      config = { ...config, ...next };
      updateSchedule(link, config);
    },
  };
}

const maria: Appointment = {
  id: 'Maria',
  title: 'Maria',
  start: '2027-01-05T09:00:00Z',
  end: '2027-01-05T10:00:00Z',
};

beforeAll(() => page.viewport(1000, 900));
afterEach(() => {
  links.splice(0).forEach(unmountSchedule);
  document.body.replaceChildren();
});

describe('bug hunt: schedule', () => {
  test('a move to another day, with load, shows the new place while it is saved', () => {
    const load = ({ start }: Period) => (start.startsWith('2027-01-05') ? [maria] : []);
    const screen = open({ load, movable: true, beforeMove: () => new Promise<boolean>(() => {}) });
    screen.find('[data-key="mMaria"]').click();
    screen.find('.lu-schedule__next').click();
    screen.find('[data-key="s660"]').click();
    expect(screen.find('[data-key="aMaria"]')).not.toBeNull();
    expect(screen.find('[data-key="s660"]').getAttribute('aria-label')).toContain('booked');
  });

  test('another renderAppointment draws the appointments again', () => {
    const renderer = (suffix: string) => (given: Appointment) => `${given.title} ${suffix}`;
    const screen = open({ appointments: [maria], renderAppointment: renderer('unpaid') });
    screen.set({ renderAppointment: renderer('paid') });
    expect(screen.find('.lu-schedule__content').textContent).toBe('Maria paid');
  });

  test('Today on a phone, in the week view, comes back to the column of today', () => {
    const now = new Date().toISOString().slice(0, 10);
    const screen = open({ view: 'week', date: now }, 360);
    const column = () => screen.find('.lu-schedule__column[data-current]').ariaLabel;
    const today = column();
    const turn = screen.find('.lu-schedule__forward');
    const back = screen.find('.lu-schedule__back');
    (turn.getAttribute('aria-disabled') === 'true' ? back : turn).click();
    expect(column()).not.toBe(today);
    screen.find('.lu-schedule__today').click();
    expect(column()).toBe(today);
  });

  test('a short appointment on a wide card shows its time whole or not at all', () => {
    const cut: string[] = [];
    const screen = open({ appointments: [] }, 500);
    for (let words = 1; words <= 30; words++) {
      const title = 'exam '.repeat(words).trim();
      screen.set({ appointments: [{ ...maria, end: '2027-01-05T09:15:00Z', title }] });
      const card = screen.find('.lu-schedule__appointment').getBoundingClientRect();
      const time = screen.find('.lu-schedule__time').getBoundingClientRect();
      if (time.top < card.bottom - 2 && time.bottom > card.bottom + 2)
        cut.push(
          words +
            ' words: ' +
            Math.round(card.bottom - time.top) +
            ' of ' +
            Math.round(time.height) +
            'px seen, card ' +
            Math.round(card.width) +
            'px wide',
        );
    }
    expect(cut).toEqual([]);
  });

  test('keeps its width in a dialog that takes the width of its content', () => {
    const dialog = document.body.appendChild(document.createElement('dialog'));
    const screen = open({ appointments: [maria] });
    dialog.append(screen.root);
    dialog.showModal();
    expect(screen.root.getBoundingClientRect().width).toBeGreaterThan(100);
  });
});
