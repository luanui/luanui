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
import type { Appointment } from '../../src/schedule/types';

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
});
