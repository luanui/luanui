import { afterEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { displayPattern } from '../../src/formats/index';
import { timeList } from '../../src/pickers/index';
import {
  mountTimeRange,
  type TimeRangeConfig,
  type TimeRangeLink,
  unmountTimeRange,
  updateTimeRange,
} from '../../src/time-range/range-field';
import '../../src/styles/theme.css';
import '../../src/styles/date-input.css';
import '../../src/styles/time-range.css';
import '../../src/styles/time-select.css';

const mounted: TimeRangeLink[] = [];

function open(options: TimeRangeConfig = {}) {
  const form = document.createElement('form');
  form.addEventListener('submit', (event) => event.preventDefault());
  const before = document.createElement('button');
  before.type = 'button';
  const root = document.createElement('div');
  root.className = 'lu-date-input lu-time-range';
  form.append(before, root);
  document.body.append(form);
  const link: TimeRangeLink = {};
  mounted.push(link);
  mountTimeRange(link, root);
  let config: TimeRangeConfig = { locale: 'en-GB', name: 'hours', ...options };
  const set = (next: TimeRangeConfig) => {
    config = { ...config, ...next };
    updateTimeRange(link, config);
  };
  set({});
  const [start, end] = root.querySelectorAll<HTMLInputElement>('.lu-date-input__field');
  return { form, before, root, start, end, set, values: () => [start.value, end.value] };
}

const after = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('time range bugs', () => {
  afterEach(() => {
    mounted.splice(0).forEach(unmountTimeRange);
    document.body.innerHTML = '';
  });

  test('Enter on a list opened by a click keeps a time that is not in the list', async () => {
    const screen = open({ picker: timeList(), value: { start: '08:15', end: '17:00' } });
    await userEvent.click(screen.start);
    await userEvent.keyboard('{Enter}');
    expect(screen.values()).toEqual(['08:15', '17:00']);
  });

  test('typing after Tab replaces the time, also with a display format', async () => {
    const screen = open({
      value: { start: '08:00', end: '17:00' },
      displayFormat: displayPattern("HH'h'mm"),
    });
    screen.before.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.start);
    await userEvent.keyboard('0900');
    expect(screen.values()[0]).toBe('09:00');
  });

  test('a reset gives back a first value without an end to a controlled application', async () => {
    let model: unknown = { start: '08:00', end: null };
    const onValueChange = vi.fn(({ value }) => {
      model = value;
      screen.set({ value: model as never });
    });
    const screen = open({ value: model as never, onValueChange });
    screen.end.focus();
    await userEvent.keyboard('1700');
    screen.form.reset();
    await after();
    expect(screen.values()).toEqual(['08:00', '']);
  });
});
