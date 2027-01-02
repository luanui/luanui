// The Schedule: appointments in time, by day and week. It only shows what the application gives and tells
// it what the person wants: a free time, an appointment to open or one to move.
import { parseDate } from '../core/calendar-date';
import { momentOfText, writeMomentText, zoneName } from '../core/date-time';
import { isOn } from '../core/field';
import { applyStyle } from '../core/style';
import { button, element, today } from '../pickers/dom';
import { createClock, type Clock } from './clock';
import { firstDayOf, isWorked, lanesOf, placeOf, shiftDay, weekdayOf, weekOf } from './layout';
import type { Span } from './layout';
import { scheduleTexts, type ScheduleTexts } from './texts';
import type { Appointment, Period, Resource, ScheduleProps, ScheduleView } from './types';

export type ScheduleConfig = ScheduleProps;

const MINUTE = 60_000;
const DAY = 86_400_000;
/** Text that says its own offset, so it is the same moment in every zone. */
const OFFSET = /(Z|[+-]\d\d:?\d\d)\s*$/;

/** An appointment with its moments and what the clock shows at them. */
interface Item {
  /** As the application gave it. */
  given: Appointment;
  /** Where it is shown, which differs while a move is not in the data of the application. */
  shown: Appointment;
  start: number;
  end: number;
  from: number;
  to: number;
  /** The readings it takes of the column, which are more than those two when the clock goes back. */
  covers: Span;
  pending: boolean;
}

interface Column {
  day: string;
  /** The midnight of the day, as a reading of the clock. */
  base: number;
  resource?: Resource;
  name: string;
}

interface Move {
  /** As the application gave it, to show it on a period that `load` answers without it. */
  given: Appointment;
  /** The data of the application when the person moved, to notice that it changed. */
  base: string;
  /** The `dependsOn` of the data it was made on. Data of another one may not have it at all. */
  depends: string;
  place: Pick<Appointment, 'start' | 'end' | 'resource'>;
  pending: boolean;
  /** The accepted move it was made over, which a refusal gives back. */
  before?: Move;
  /** An answer of `load` already knows of it. */
  known?: boolean;
}

/**
 * A text that changes when the value does. The data of an appointment may hold itself or a BigInt, which
 * JSON refuses.
 */
function textOf(value: unknown): string {
  const seen = new Map<unknown, number>();
  return JSON.stringify(value, (_, part) => {
    if (typeof part === 'bigint') return `${part}n`;
    if (part && typeof part === 'object') {
      // Which one it is, so that changing to another one seen before is still a change.
      if (seen.has(part)) return `#${seen.get(part)}`;
      seen.set(part, seen.size);
      // Which JSON writes as empty, whatever they hold.
      if (part instanceof Map || part instanceof Set) return [...part];
    }
    return part;
  });
}

const signature = ({ start, end, resource }: Appointment) => JSON.stringify([start, end, resource]);

const between = (value: number, least: number, most: number) =>
  Math.max(least, Math.min(value, most));

const write = (node: HTMLElement, text: string) => {
  if (node.textContent !== text) node.textContent = text;
};

// A function, so that a `$` in a title is not read as part of a pattern.
const titled = (text: string, title: string) => text.replace('{title}', () => title);

let instances = 0;

export function createSchedule(container: HTMLElement) {
  const uid = `lu-schedule-${++instances}`;
  let config: ScheduleConfig = {};
  let view: ScheduleView = 'day';
  let date = '';
  // What the application gave last, so that only a change of it undoes what the person chose.
  let given: { view?: ScheduleView; date?: string } = {};
  let loaded: Appointment[] = [];
  // The `dependsOn` of the last answer of `load`.
  let answered = '';
  let state: 'idle' | 'loading' | 'failed' = 'idle';
  let range = '';
  let loadKey = '';
  let loading: AbortController | undefined;
  let destroyed = false;
  const moves = new Map<string, Move>();
  const reported = new Set<string>();
  const clocks = new Map<string, Clock>();
  let clock: Clock;
  let zone = '';
  let painted = '';
  let onPage: Item[] = [];
  // What is on screen.
  let columns: Column[] = [];
  let visible = { from: 0, to: 0 };
  let interval = 30;
  // Content made by the application, kept while what it draws is the same.
  let drawn = new Map<string, { sign: string; node: Node | string }>();
  // The tab stop of the grid.
  const current = { column: 0, key: '' };
  let moving: Item | undefined;
  let drag: {
    item: Item;
    node: HTMLElement;
    id: number;
    x: number;
    y: number;
    at: number;
    on: boolean;
    /** The visible hours, as the place of the pointer only makes sense in them. */
    hours: string;
  };
  let dragging: AbortController | undefined;
  let dragged = false;
  // What writes the name of the resource on a card, asked again when the size of the card changes.
  const fits = new WeakMap<Element, () => void>();
  const sizes = new ResizeObserver((all) => all.forEach(({ target }) => fits.get(target)!()));

  const earlier = button('lu-schedule__previous', '', '‹');
  const now = button('lu-schedule__today', '');
  const later = button('lu-schedule__next', '', '›');
  const title = element('span', { class: 'lu-schedule__title', 'aria-live': 'polite' });
  const zoneShown = element('span', { class: 'lu-schedule__zone' });
  const dayView = button('lu-schedule__view', '');
  const weekView = button('lu-schedule__view', '');
  const views = element('div', { class: 'lu-schedule__views', role: 'group' }, dayView, weekView);
  const bar = element(
    'div',
    { class: 'lu-schedule__bar' },
    earlier,
    now,
    later,
    title,
    zoneShown,
    views,
  );
  const back = button('lu-schedule__back', '', '‹');
  const select = element('select', { class: 'lu-schedule__select' });
  const forward = button('lu-schedule__forward', '', '›');
  const pager = element('div', { class: 'lu-schedule__pager' }, back, select, forward);
  const prompt = element('span');
  const cancel = button('lu-schedule__cancel', '');
  const banner = element('div', { class: 'lu-schedule__moving' }, prompt, cancel);
  const busy = element('div', { class: 'lu-schedule__loading', role: 'status' });
  const problem = element('span');
  const retry = button('lu-schedule__retry', '');
  const failure = element('div', { class: 'lu-schedule__error', role: 'alert' });
  const live = element('div', { class: 'lu-schedule__live', role: 'status' });
  const grid = element('div', { class: 'lu-schedule__grid', role: 'group' });
  container.append(bar, pager, banner, busy, failure, live, grid);
  container.setAttribute('data-lu-root', '');

  const texts = () => scheduleTexts(config.locale, config.texts);
  const announce = (text: string) => (live.textContent = text);
  const movable = () => isOn(config.movable);
  const second = () => config.repeatedTime === 'second';
  const hoursShown = () => `${visible.from}-${visible.to}`;
  const report = (error: unknown) => queueMicrotask(() => config.onError?.(error));
  const firstDay = () => Number(config.firstDay ?? firstDayOf(config.locale || navigator.language));
  const shownDays = () => (view === 'week' ? weekOf(date, firstDay()) : [date]);
  const output = (moment: number) => writeMomentText(moment, config.outputZone || 'UTC');
  const nameIn = (options: Intl.DateTimeFormatOptions) => {
    const format = new Intl.DateTimeFormat(config.locale, {
      calendar: 'gregory',
      timeZone: 'UTC',
      ...options,
    });
    return (reading: number) => format.format(reading);
  };

  function clockOf(name: string): Clock {
    let known = clocks.get(name);
    if (!known) clocks.set(name, (known = createClock(name)));
    return known;
  }

  /** As the date inputs read a moment, asking the browser about a zone only once. */
  function momentFrom(text: string): number | null {
    const reading = momentOfText(text, 'UTC');
    const valueZone = config.valueZone || 'UTC';
    if (reading === null || valueZone === 'UTC' || OFFSET.test(text)) return reading;
    return clockOf(valueZone).moment(reading);
  }

  /** The first moment of a day, also when the clock skips its midnight, or the whole day. */
  function startOf(day: string): number {
    for (let reading = Date.parse(day); ; reading += 15 * MINUTE) {
      const moment = clock.moment(reading);
      if (moment !== null) return moment;
    }
  }

  // The data.

  function request(period: Period, quiet: boolean): void {
    loading?.abort();
    const mine = (loading = new AbortController());
    state = quiet ? 'idle' : 'loading';
    const depends = textOf(config.dependsOn);
    // An answer only knows about the moves accepted before it was asked for.
    const saved = [...moves].map(([id, move]) => [id, move.pending ? move.before : move] as const);
    const done = (list: Appointment[]) => {
      if (mine.signal.aborted) return;
      if (list && !Array.isArray(list)) return fail(new Error('luanui: load must answer a list'));
      loaded = list || [];
      answered = depends;
      state = 'idle';
      // It says where those are.
      saved.forEach(([id, move]) => {
        if (!move) return;
        move.known = true;
        if (moves.get(id) === move) moves.delete(id);
      });
      paint();
    };
    const fail = (error: unknown) => {
      if (mine.signal.aborted) return;
      state = 'failed';
      paint();
      config.onError?.(error);
    };
    try {
      const result = config.load!(period, { signal: mine.signal });
      if ('then' in result) result.then(done, fail);
      else done(result);
    } catch (error) {
      fail(error);
    }
  }

  /** Asks for the period on screen, when it is not the one already asked for. */
  function ensure(): void {
    if (!config.load) {
      loading?.abort();
      range = loadKey = '';
      state = 'idle';
      return;
    }
    const days = shownDays();
    const period = {
      start: output(startOf(days[0])),
      end: output(startOf(shiftDay(days[days.length - 1], 1))),
    };
    const span = JSON.stringify(period);
    const key = span + textOf(config.dependsOn);
    if (key === loadKey) return;
    // The same period again keeps what is on screen until the answer.
    const quiet = span === range && state === 'idle';
    if (span !== range) loaded = [];
    range = span;
    loadKey = key;
    request(period, quiet);
  }

  /** Whether a moment is in the days shown. */
  function onScreen(moment: number): boolean {
    const days = shownDays();
    return moment >= startOf(days[0]) && moment < startOf(shiftDay(days[days.length - 1], 1));
  }

  function items(): Item[] {
    let list = (config.load ? loaded : config.appointments) || [];
    // Moved to a period whose data does not have it yet. A list of the application only says
    // nothing of it while it is saved and the days it was on are not shown.
    const listed = new Set(list.map((appointment) => String(appointment.id)));
    const absent = [...moves].filter(
      ([id, move]) =>
        !listed.has(id) &&
        (config.load
          ? move.depends === answered
          : move.pending && !onScreen(momentFrom(move.given.start)!)),
    );
    list = list.concat(absent.map(([, move]) => move.given));
    const known = config.resources?.length
      ? new Set(config.resources.map((resource) => String(resource.id)))
      : null;
    const found: Item[] = [];
    for (const appointment of list) {
      const id = String(appointment.id);
      let move = moves.get(id);
      // The application gave something else, which is what counts.
      if (move && move.base !== signature(appointment)) {
        moves.delete(id);
        move = undefined;
      }
      const shown = move ? { ...appointment, ...move.place } : appointment;
      const start = momentFrom(shown.start);
      const end = momentFrom(shown.end);
      if (start === null || end === null || end < start) {
        if (!reported.has(id)) {
          reported.add(id);
          report(new Error(`luanui: invalid appointment "${id}"`));
        }
        continue;
      }
      if (known && !known.has(String(shown.resource))) continue;
      const from = clock.wall(start);
      const to = clock.wall(end);
      found.push({
        given: appointment,
        shown,
        start,
        end,
        from,
        // What the clock reads, which may be earlier than the start when it goes back.
        to,
        covers: clock.span(start, end),
        pending: !!move?.pending,
      });
    }
    return found;
  }

  // Drawing.

  const columnNodes = () => Array.from(grid.querySelectorAll<HTMLElement>('.lu-schedule__column'));

  function setColumn(index: number): void {
    current.column = between(index, 0, columns.length - 1);
    columnNodes().forEach((node, at) =>
      node.toggleAttribute('data-current', at === current.column),
    );
    select.value = String(current.column);
    back.setAttribute('aria-disabled', String(current.column === 0));
    forward.setAttribute('aria-disabled', String(current.column === columns.length - 1));
  }

  /** One stop in the grid for the Tab key, with what belongs to the same appointment. */
  function rove(target: HTMLElement): void {
    const box = target.closest('.lu-schedule__appointment') || target;
    grid
      .querySelectorAll<HTMLElement>('[data-key]')
      .forEach((node) => (node.tabIndex = box.contains(node) ? 0 : -1));
  }

  /** The element of a key, in the current column when it is there. */
  function find(key: string): HTMLElement | undefined {
    const all = Array.from(grid.querySelectorAll<HTMLElement>('[data-key]')).filter(
      (node) => node.dataset.key === key,
    );
    const column = columnNodes()[current.column];
    return all.find((node) => column.contains(node)) || all[0];
  }

  /** In the current column, which is the only one on a narrow screen. */
  function tabStop(): HTMLElement {
    const column = columnNodes()[current.column];
    const found = find(current.key);
    return column.contains(found!) ? found! : column.querySelector('.lu-schedule__slot')!;
  }

  function focus(target: HTMLElement, options?: FocusOptions): void {
    setColumn(columnNodes().findIndex((node) => node.contains(target)));
    target.focus(options);
  }

  const focusKey = (key: string, options?: FocusOptions) => focus(find(key) || tabStop(), options);

  /** A template that fails leaves the plain text, so that the rest is still drawn. */
  function content(
    key: string,
    value: unknown,
    render: () => Node | string,
    plain: string,
  ): Node | string {
    const sign = textOf(value);
    let kept = drawn.get(key);
    if (kept?.sign !== sign) {
      let node: Node | string = plain;
      try {
        node = render();
      } catch (error) {
        report(error);
      }
      drawn.set(key, (kept = { sign, node }));
    }
    return kept.node;
  }

  function position(node: HTMLElement, at: number, long: number): void {
    node.style.setProperty('--at', String((at - visible.from) / interval));
    node.style.setProperty('--long', String(long / interval));
  }

  function draw(all: Item[], labels: ScheduleTexts): void {
    const clockTime: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
    const dateTime: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', ...clockTime };
    const timeText = nameIn(clockTime);
    const longDay = nameIn({ weekday: 'long', month: 'long', day: 'numeric' });
    const shortDay = nameIn({ weekday: 'short', day: 'numeric' });
    const dated = nameIn(dateTime);
    const todayIs = today(zone);
    const resources = config.resources || [];
    const byId = new Map(resources.map((resource) => [String(resource.id), resource]));
    sizes.disconnect();
    const used = new Set<string>();

    columns =
      view === 'week'
        ? shownDays().map((day) => {
            const only = resources.length === 1 ? resources[0] : undefined;
            const base = Date.parse(day);
            return { day, base, resource: only, name: longDay(base) };
          })
        : (resources.length ? resources : [undefined]).map((resource) => {
            const base = Date.parse(date);
            return { day: date, base, resource, name: resource?.name || longDay(base) };
          });

    const count = (visible.to - visible.from) / interval;
    const hours = element('div', { class: 'lu-schedule__hours', 'aria-hidden': 'true' });
    const scale = element('div', { class: 'lu-schedule__times' });
    scale.style.setProperty('--slots', String(count));
    for (let minute = visible.from; minute < visible.to; minute += interval) {
      const label = element(
        'span',
        { class: 'lu-schedule__hour' },
        timeText(Date.parse(date) + minute * MINUTE),
      );
      position(label, minute, interval);
      scale.append(label);
    }
    hours.append(element('div', { class: 'lu-schedule__heading' }), scale);

    const nodes = columns.map((column, index) => {
      const times = element('div', { class: 'lu-schedule__times' });
      times.style.setProperty('--slots', String(count));
      const minuteOf = (reading: number) => (reading - column.base) / MINUTE;
      const of = view === 'day' && column.resource;
      const mine = all.filter((item) => !of || String(item.shown.resource) === String(of.id));
      const inside = mine
        .filter(({ covers }) => {
          const from = minuteOf(covers.from);
          return from < 1440 && Math.max(minuteOf(covers.to), from + 1) > 0;
        })
        .sort(
          (a, b) =>
            a.covers.from - b.covers.from || String(a.shown.id).localeCompare(String(b.shown.id)),
        );
      const places = inside.map(({ covers }) =>
        placeOf(minuteOf(covers.from), minuteOf(covers.to), visible, interval * 0.75),
      );
      const lanes = lanesOf(places);
      const entries: { at: number; node: HTMLElement }[] = [];
      let widest = 1;

      for (let minute = visible.from; minute < visible.to; minute += interval) {
        const end = Math.min(visible.to, minute + interval);
        const moment = clock.moment(column.base + minute * MINUTE, second());
        const covered = inside.some(
          ({ covers }) => minuteOf(covers.from) < end && minuteOf(covers.to) > minute,
        );
        const until = moment === null ? 0 : moment + (end - minute) * MINUTE;
        // Around a clock change, the interval may reach an appointment that is drawn elsewhere.
        const taken =
          !covered && moment !== null && mine.some((i) => i.start < until && i.end > moment);
        const worked = isWorked(
          { from: minute, to: end },
          config.workingHours,
          weekdayOf(column.day),
        );
        // Until the appointments arrive, nobody knows which times are free.
        const unknown =
          state === 'loading' ? labels.loading : state === 'failed' ? labels.failed : '';
        const label = [
          `${timeText(column.base + minute * MINUTE)} ${labels.to} ${timeText(column.base + end * MINUTE)}`,
          column.resource?.name,
          longDay(column.base),
          moment === null
            ? labels.missing
            : unknown || (covered || taken ? labels.booked : labels.free),
          !worked && labels.unavailable,
        ]
          .filter(Boolean)
          .join(', ');
        const slot = button('lu-schedule__slot', label);
        slot.dataset.key = `s${minute}`;
        slot.dataset.minute = String(minute);
        if (!worked) slot.setAttribute('data-unavailable', '');
        if (moment === null) slot.setAttribute('data-missing', '');
        if (taken) slot.setAttribute('data-taken', '');
        // It cannot be booked, but an appointment being moved there has a length of its own.
        const refused = taken && !moving;
        if (moment === null || unknown || refused) slot.setAttribute('aria-disabled', 'true');
        slot.addEventListener('click', (event) => {
          if (moment === null) announce(labels.missing);
          else if (refused) announce(labels.booked);
          // The second click of a double click is not another choice.
          else if (!unknown && event.detail < 2) choose(moment, column, end - minute);
        });
        position(slot, minute, end - minute);
        entries.push({ at: minute, node: slot });
      }

      inside.forEach((item, at) => {
        const place = places[at];
        const { lane, lanes: total } = lanes[at];
        widest = Math.max(widest, total);
        const { shown } = item;
        const id = String(shown.id);
        const sameDay = Math.floor(item.from / 86_400_000) === Math.floor(item.to / 86_400_000);
        /** A time the clock reads twice also says its offset, to tell which one it is. */
        const when = (reading: number, moment: number) =>
          clock.moment(reading) === clock.moment(reading, true)
            ? (sameDay ? timeText : dated)(reading)
            : new Intl.DateTimeFormat(config.locale, {
                calendar: 'gregory',
                timeZone: zoneName(zone),
                timeZoneName: 'shortOffset',
                ...(sameDay ? clockTime : dateTime),
              }).format(moment);
        const starts = when(item.from, item.start);
        const ends = when(item.to, item.end);
        const fixed = movable() && !!shown.fixed;
        const label = [
          shown.title,
          `${starts} ${labels.to} ${ends}`,
          byId.get(String(shown.resource))?.name,
          longDay(column.base),
          place.before && labels.continuesBefore,
          place.after && labels.continuesAfter,
          fixed && labels.fixed,
          item.pending && labels.saving,
        ]
          .filter(Boolean)
          .join(', ');
        const open = button('lu-schedule__open', label);
        // The tooltip, apart from the button, or the same text would also be its description.
        open.append(element('span', { title: label, 'aria-hidden': 'true' }));
        open.dataset.key = `a${id}`;
        open.dataset.minute = String(place.from);
        open.addEventListener('click', (event) => {
          if (event.detail < 2 && !(event.detail && dragged)) config.onOpen?.(item.given);
        });
        const body = element('div', { class: 'lu-schedule__content' });
        // A column of a week holds everyone, so each card also says whose it is. The label of the
        // button already reads it.
        const resource =
          view === 'week' && resources.length > 1 ? byId.get(String(shown.resource))! : null;
        const whose =
          resource &&
          element('span', { class: 'lu-schedule__resource', 'aria-hidden': 'true' }, resource.name);
        if (config.renderAppointment) {
          let key = `${column.day}/${id}`;
          // Ids should not repeat, but no appointment is left without its content.
          while (used.has(key)) key += '+';
          used.add(key);
          body.id = `${uid}-${index}-${at}`;
          open.setAttribute('aria-describedby', body.id);
          const plain = `${shown.title} ${starts} – ${ends}`;
          body.append(content(key, shown, () => config.renderAppointment!(shown), plain));
          if (whose) body.append(whose);
        } else {
          body.append(element('span', { class: 'lu-schedule__name' }, shown.title), ' ');
          if (whose) body.append(whose, ' ');
          body.append(element('span', { class: 'lu-schedule__time' }, `${starts} – ${ends}`));
        }
        const node = element('div', { class: 'lu-schedule__appointment' }, open, body);
        const short = resource?.shortName;
        if (short) {
          // Which one fits is only known once it is on screen, and changes with the width.
          fits.set(node, () => {
            write(whose!, resource.name);
            if (whose!.scrollWidth > whose!.clientWidth) write(whose!, short);
          });
          sizes.observe(node);
        }
        position(node, place.from, place.to - place.from);
        node.style.setProperty('--lane', String(lane));
        node.style.setProperty('--lanes', String(total));
        node.toggleAttribute('data-before', place.before);
        node.toggleAttribute('data-after', place.after);
        node.toggleAttribute('data-pending', item.pending);
        node.toggleAttribute('data-fixed', !!shown.fixed);
        node.toggleAttribute('data-moving', !!moving && String(moving.given.id) === id);
        if (movable() && !shown.fixed) {
          const handle = button('lu-schedule__move', `${labels.move}: ${label}`, '✥');
          handle.title = labels.move;
          handle.dataset.key = `m${id}`;
          handle.dataset.minute = String(place.from);
          if (item.pending) handle.setAttribute('aria-disabled', 'true');
          handle.addEventListener('pointerdown', (event) => press(event, item, node, true));
          handle.addEventListener('click', (event) => {
            if (!(event.detail && dragged)) pick(item, index);
          });
          open.addEventListener('pointerdown', (event) => press(event, item, node, false));
          node.setAttribute('data-movable', '');
          node.append(handle);
        }
        entries.push({ at: place.from, node });
      });

      times.append(...entries.sort((a, b) => a.at - b.at).map((entry) => entry.node));
      const resource = view === 'day' ? column.resource : undefined;
      let heading: Node | string =
        view === 'week' ? shortDay(column.base) : (resource?.name ?? column.name);
      if (resource && config.renderResource) {
        const key = `r/${resource.id}`;
        used.add(key);
        heading = content(key, resource, () => config.renderResource!(resource), resource.name);
      }
      const head = element('div', { class: 'lu-schedule__heading' }, heading);
      if (view === 'week' && column.day === todayIs) head.setAttribute('aria-current', 'date');
      const node = element(
        'div',
        { class: 'lu-schedule__column', role: 'group', 'aria-label': column.name },
        head,
        times,
      );
      node.style.setProperty('--lanes', String(widest));
      return node;
    });

    grid.replaceChildren(hours, ...nodes);
    drawn = new Map([...drawn].filter(([key]) => used.has(key)));
    const options = columns.map((column) => column.name);
    if (
      JSON.stringify(Array.from(select.options, (option) => option.text)) !==
      JSON.stringify(options)
    ) {
      select.replaceChildren(...options.map((text, index) => new Option(text, String(index))));
    }
    pager.hidden = columns.length < 2;
  }

  function headings(labels: ScheduleTexts): void {
    const week = view === 'week';
    earlier.setAttribute('aria-label', week ? labels.previousWeek : labels.previousDay);
    later.setAttribute('aria-label', week ? labels.nextWeek : labels.nextDay);
    now.setAttribute('aria-label', labels.today);
    write(now, labels.today);
    const days = shownDays();
    const full = nameIn(week ? { dateStyle: 'medium' } : { dateStyle: 'full' });
    write(
      title,
      week ? `${full(Date.parse(days[0]))} – ${full(Date.parse(days[6]))}` : full(Date.parse(date)),
    );
    write(zoneShown, isOn(config.showZone) ? zoneName(zone) : '');
    views.setAttribute('aria-label', labels.view);
    for (const [node, name] of [
      [dayView, 'day'],
      [weekView, 'week'],
    ] as const) {
      node.setAttribute('aria-label', labels[name]);
      write(node, labels[name]);
      node.setAttribute('aria-pressed', String(view === name));
    }
    back.setAttribute('aria-label', labels.previousColumn);
    forward.setAttribute('aria-label', labels.nextColumn);
    select.setAttribute('aria-label', labels.column);
    grid.setAttribute('aria-label', labels.schedule);
    write(cancel, labels.cancel);
    cancel.setAttribute('aria-label', labels.cancel);
    write(retry, labels.retry);
    retry.setAttribute('aria-label', labels.retry);
    banner.hidden = !moving;
    write(prompt, moving ? titled(labels.moving, moving.shown.title) : '');
    write(busy, state === 'loading' ? labels.loading : '');
    container.toggleAttribute('data-moving', !!moving);
    grid.setAttribute('aria-busy', String(state === 'loading'));
    if (state !== 'failed') failure.replaceChildren();
    else {
      write(problem, labels.failed);
      if (!problem.isConnected) failure.append(problem, retry);
    }
  }

  /** Keeps a move that is being made to what the application gives now. */
  function follow(all: Item[]): void {
    const now = (item: Item) =>
      all.find((other) => String(other.given.id) === String(item.given.id));
    if (dragging && !dragging.signal.aborted) {
      const item = now(drag.item);
      const same = item && signature(item.shown) === signature(drag.item.shown);
      if (same && !item.shown.fixed && movable() && drag.hours === hoursShown()) drag.item = item;
      else {
        release();
        dragged = true;
        if (drag.on) announce(titled(texts().refused, drag.item.shown.title));
      }
    }
    if (!moving) return;
    const item = now(moving);
    if (item && !item.shown.fixed) moving = item;
    else {
      // Another period may be on screen, which says nothing about the appointment.
      const list = (config.load ? loaded : config.appointments) || [];
      // The application may also give only the appointments of the days shown.
      const covered = (!config.load || state === 'idle') && onScreen(moving.start);
      const id = String(moving.given.id);
      if (!item && (!covered || list.some((other) => String(other.id) === id))) return;
      announce(titled(texts().refused, moving.shown.title));
      moving = undefined;
    }
  }

  /** Draws again only when something on screen changes, so the focus and the content stay. */
  function paint(): void {
    const all = items();
    const labels = texts();
    follow(all);
    const key = textOf([
      view,
      date,
      shownDays(),
      visible,
      interval,
      config.workingHours,
      config.repeatedTime,
      config.resources,
      all.map((item) => [item.shown, item.start, item.end, item.pending]),
      zone,
      config.locale,
      labels,
      movable(),
      isOn(config.showZone),
      state,
      moving?.given.id,
      today(zone),
    ]);
    // The same on screen, but the application may have given other objects, which are the ones its
    // functions receive.
    if (key === painted) return void onPage.forEach((item, at) => Object.assign(item, all[at]));
    painted = key;
    onPage = all;
    const root = container.getRootNode() as Document;
    const focused = root.activeElement as HTMLElement | null;
    const active = container.contains(focused) ? focused! : undefined;
    const held =
      active?.dataset.key ||
      active?.closest('.lu-schedule__appointment')?.querySelector<HTMLElement>('[data-key]')!
        .dataset.key;
    // The column of a professional stays theirs, also when others come or leave.
    const resource = columns[current.column]?.resource?.id;
    headings(labels);
    draw(all, labels);
    const again = columns.findIndex((column) => column.resource?.id === resource);
    if (view === 'day' && again >= 0) current.column = again;
    setColumn(current.column);
    rove(tabStop());
    // What had the focus was drawn again or left.
    if (!active || (root.activeElement === active && !active.closest('[hidden]'))) return;
    // The person may be reading somewhere else, so nothing scrolls back to the focus.
    const still = { preventScroll: true };
    if (active.isConnected && !active.closest('[hidden]')) active.focus(still);
    else focusKey(held || current.key, still);
  }

  const showDate = () =>
    (current.column = view === 'week' ? weekOf(date, firstDay()).indexOf(date) : 0);

  function refresh(): void {
    ensure();
    paint();
  }

  // What the person does.

  function go(day: string): void {
    if (day === date) return;
    date = day;
    if (view === 'week') showDate();
    refresh();
    config.onDateChange?.(day);
  }

  function look(wanted: ScheduleView): void {
    if (wanted === view) return;
    view = wanted;
    showDate();
    refresh();
    config.onViewChange?.(wanted);
  }

  /** A free time was activated: it books, or receives the appointment being moved. */
  function choose(moment: number, column: Column, minutes: number): void {
    const item = moving;
    if (item) {
      moving = undefined;
      current.column = columns.indexOf(column);
      const key = `a${item.given.id}`;
      const resource = view === 'day' && column.resource ? column.resource.id : item.shown.resource;
      commit(item, moment, resource);
      paint();
      focusKey(key);
      return;
    }
    config.onSlot?.({
      start: output(moment),
      end: output(moment + minutes * MINUTE),
      resource: column.resource?.id,
      zone: zoneName(zone),
    });
  }

  function stopMoving(): void {
    const key = `a${moving!.given.id}`;
    moving = undefined;
    paint();
    focusKey(key);
  }

  /** Moving without dragging: the appointment is chosen here, and then the new time. */
  function pick(item: Item, column: number): void {
    if (item.pending) return;
    if (moving && String(moving.given.id) === String(item.given.id)) return stopMoving();
    moving = item;
    current.column = column;
    // The walk starts at the time the appointment has, or the nearest one on screen.
    const minute = between(
      (item.from - columns[column].base) / MINUTE,
      visible.from,
      visible.to - 1,
    );
    const key = `s${visible.from + Math.floor((minute - visible.from) / interval) * interval}`;
    paint();
    focusKey(key);
    announce(titled(texts().moving, item.shown.title));
  }

  function commit(item: Item, start: number | null, resource: Appointment['resource']): void {
    if (state !== 'idle') return void announce(texts()[state]);
    if (start === null) return void announce(texts().missing);
    // Only the column changes: an hour that the clock shows twice keeps its reading.
    if (clock.wall(start) === item.from) start = item.start;
    if (start === item.start && String(resource) === String(item.shown.resource)) return;
    const end = start + item.end - item.start;
    const id = String(item.given.id);
    const valueZone = config.valueZone || 'UTC';
    const move: Move = {
      given: item.given,
      base: signature(item.given),
      depends: answered,
      place: {
        start: writeMomentText(start, valueZone),
        end: writeMomentText(end, valueZone),
        resource,
      },
      pending: true,
    };
    const before = (move.before = moves.get(id));
    moves.set(id, move);
    paint();
    const asked = {
      appointment: item.given,
      start: output(start),
      end: output(end),
      resource,
      zone: zoneName(zone),
    };
    const settle = (accepted: boolean) => {
      if (destroyed) return;
      if (moves.get(id) === move) {
        if (accepted) move.pending = false;
        else if (before && !before.known) moves.set(id, before);
        else moves.delete(id);
      }
      const labels = texts();
      announce(titled(accepted ? labels.moved : labels.refused, item.given.title));
      paint();
      if (accepted) config.onMove?.(asked);
    };
    const fail = (error: unknown) => {
      // First, so that a failing `onError` does not leave it saving.
      settle(false);
      config.onError?.(error);
    };
    let answer: boolean | void | Promise<boolean | void>;
    try {
      answer = config.beforeMove?.(asked);
    } catch (error) {
      return fail(error);
    }
    if (answer && typeof answer === 'object') {
      const waited = answer;
      // A promise of its own, so that the answer counts once.
      new Promise((yes, no) => waited.then(yes, no)).then((value) => settle(value !== false), fail);
    } else settle(answer !== false);
  }

  // Dragging. The handle also takes touch, and elsewhere a finger scrolls the page.

  function press(event: PointerEvent, item: Item, node: HTMLElement, handle: boolean): void {
    if (event.button || item.pending || moving || (event.pointerType === 'touch' && !handle))
      return;
    release();
    const times = node.parentElement!;
    drag = {
      item,
      node,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      at: event.clientY - times.getBoundingClientRect().top,
      on: false,
      hours: hoursShown(),
    };
    const column = columns[columnNodes().findIndex((other) => other.contains(node))];
    dragging = new AbortController();
    const listening = { signal: dragging.signal };
    window.addEventListener('pointermove', (other) => track(other, column), listening);
    window.addEventListener('pointerup', (other) => drop(other, column), listening);
    window.addEventListener('pointercancel', release, listening);
    window.addEventListener(
      'keydown',
      (other) => {
        if (other.key !== 'Escape') return;
        other.preventDefault();
        dragged = true;
        release();
      },
      { ...listening, capture: true },
    );
  }

  function release(): void {
    dragging?.abort();
    drag?.node.removeAttribute('data-dragging');
    grid.querySelector('.lu-schedule__ghost')?.remove();
  }

  /** The column under the pointer, and where the start of the appointment would be in it. */
  function aim(event: PointerEvent, origin: Column) {
    // Only what is seen: not a column scrolled out of sight, nor one under something else.
    const seen = (grid.getRootNode() as Document).elementFromPoint(event.clientX, event.clientY);
    if (!grid.contains(seen)) return null;
    const all = Array.from(
      grid.querySelectorAll<HTMLElement>('.lu-schedule__column .lu-schedule__times'),
    );
    const index = all.findIndex((node) => {
      const box = node.getBoundingClientRect();
      return (
        event.clientX >= box.left &&
        event.clientX < box.right &&
        event.clientY >= box.top &&
        event.clientY < box.bottom
      );
    });
    if (index < 0) return null;
    const times = all[index];
    const column = columns[index];
    const box = times.getBoundingClientRect();
    const moved = ((event.clientY - box.top - drag.at) / box.height) * (visible.to - visible.from);
    const step = interval * MINUTE;
    let reading = drag.item.from + column.base - origin.base + Math.round(moved / interval) * step;
    // It does not start on a day the person cannot see it go to: the one of the column, or the one before
    // when held by the part after midnight.
    const least = column.base + Math.floor((drag.item.from - origin.base) / DAY) * DAY;
    const most = column.base + DAY;
    if (reading < least) reading += Math.ceil((least - reading) / step) * step;
    else if (reading >= most) reading -= (Math.floor((reading - most) / step) + 1) * step;
    return { times, column, reading, start: clock.moment(reading, second()) };
  }

  function track(event: PointerEvent, origin: Column): void {
    if (event.pointerId !== drag.id) return;
    // A mouse with no button down: its release never arrived.
    if (event.pointerType === 'mouse' && !event.buttons) return release();
    if (!drag.on && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    drag.on = true;
    drag.node.setAttribute('data-dragging', '');
    grid.querySelector('.lu-schedule__ghost')?.remove();
    const target = aim(event, origin);
    if (!target) return;
    const minute = (target.reading - target.column.base) / MINUTE;
    const long = (drag.item.end - drag.item.start) / MINUTE;
    const place = placeOf(minute, minute + long, visible, interval * 0.75);
    const ghost = element(
      'div',
      { class: 'lu-schedule__ghost', 'aria-hidden': 'true' },
      nameIn({ hour: 'numeric', minute: '2-digit' })(target.reading),
    );
    position(ghost, place.from, place.to - place.from);
    target.times.append(ghost);
  }

  function drop(event: PointerEvent, origin: Column): void {
    if (event.pointerId !== drag.id) return;
    const target = drag.on ? aim(event, origin) : null;
    dragged = drag.on;
    release();
    if (!target) return;
    const { item } = drag;
    const resource =
      view === 'day' && target.column.resource ? target.column.resource.id : item.shown.resource;
    // Back where it was, also in an hour that the clock shows twice.
    const same = String(resource) === String(item.shown.resource);
    if (target.reading !== item.from || !same) commit(item, target.start, resource);
  }

  earlier.addEventListener('click', () => go(shiftDay(date, view === 'week' ? -7 : -1)));
  later.addEventListener('click', () => go(shiftDay(date, view === 'week' ? 7 : 1)));
  now.addEventListener('click', () => {
    const day = today(zone);
    if (view !== 'week' || day !== date) return go(day);
    // The week is the same, but another of its days may be the one on screen, as on a phone.
    turnBy(weekOf(date, firstDay()).indexOf(day) - current.column);
  });
  dayView.addEventListener('click', () => look('day'));
  weekView.addEventListener('click', () => look('week'));
  const turn = (index: number) => {
    setColumn(index);
    rove(tabStop());
  };
  // The list says its own choice; the buttons need it said.
  const turnBy = (by: number) => {
    turn(current.column + by);
    announce(columns[current.column].name);
  };
  back.addEventListener('click', () => turnBy(-1));
  forward.addEventListener('click', () => turnBy(1));
  select.addEventListener('change', () => turn(+select.value));
  cancel.addEventListener('click', stopMoving);
  retry.addEventListener('click', () => {
    range = loadKey = '';
    // The button leaves, so the focus goes to the grid.
    focus(tabStop());
    refresh();
  });
  container.addEventListener('keydown', onEscape);

  function onEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !moving) return;
    event.preventDefault();
    event.stopPropagation();
    stopMoving();
  }

  // A new press is not the click of the last drag, also on what cannot be dragged.
  grid.addEventListener('pointerdown', () => (dragged = false), true);

  grid.addEventListener('focusin', (event) => {
    const target = event.target as HTMLElement;
    if (!target.dataset.key) return;
    current.key = target.dataset.key;
    setColumn(columnNodes().findIndex((node) => node.contains(target)));
    rove(target);
  });

  grid.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    // With a modifier, the key belongs to the browser.
    if (!target.dataset.key || event.altKey || event.ctrlKey || event.metaKey) return;
    // A key held down does not book, open or move again.
    if (event.key === 'Enter' && event.repeat) return event.preventDefault();
    const all = columnNodes();
    // While moving, only the free times are walked through.
    const listOf = (column: HTMLElement) =>
      Array.from(
        column.querySelectorAll<HTMLElement>(
          moving ? '.lu-schedule__slot' : '.lu-schedule__slot, .lu-schedule__open',
        ),
      );
    const column = target.closest<HTMLElement>('.lu-schedule__column')!;
    const box = target.closest('.lu-schedule__appointment');
    const from = box ? box.querySelector<HTMLElement>('.lu-schedule__open')! : target;
    const list = listOf(column);
    const at = list.indexOf(from);
    /** The one of the column beside that is nearest in time, of the same sort when there is a choice. */
    const beside = (step: number) => {
      const other = all[all.indexOf(column) + step];
      if (!other) return undefined;
      const distance = (node: HTMLElement) =>
        Math.abs(+node.dataset.minute! - +from.dataset.minute!) * 2 +
        (node.className === from.className ? 0 : 1);
      return listOf(other).sort((a, b) => distance(a) - distance(b))[0];
    };
    // The first column is on the right in a right-to-left page.
    const right = getComputedStyle(grid).direction === 'rtl' ? -1 : 1;
    const keys: Record<string, () => HTMLElement | undefined> = {
      ArrowUp: () => list[Math.max(0, at - 1)],
      ArrowDown: () => list[Math.min(list.length - 1, at + 1)],
      ArrowLeft: () => beside(-right),
      ArrowRight: () => beside(right),
      Home: () => list[0],
      End: () => list[list.length - 1],
    };
    const key = keys[event.key];
    if (!key) return;
    event.preventDefault();
    const wanted = key();
    if (wanted) focus(wanted);
  });

  return {
    update(options: ScheduleConfig): void {
      // Another function draws other content, also one with the same source.
      if (
        options.renderAppointment !== config.renderAppointment ||
        options.renderResource !== config.renderResource
      ) {
        drawn.clear();
        painted = '';
      }
      // `null`, as of a removed attribute, and an empty text are refused by `Intl`.
      config = { ...options, locale: options.locale || undefined };
      applyStyle(container, config.rootStyle);
      zone = config.displayZone || 'local';
      clock = clockOf(zone);
      const from = between(Number(config.startHour ?? 8) || 0, 0, 23) * 60;
      // A text that is no number, such as `18:00`, is the default.
      const end = Number(config.endHour ?? 18);
      visible = { from, to: between((Number.isNaN(end) ? 18 : end) * 60, from + 60, 1440) };
      interval = between(Number(config.interval) || 30, 5, 120);
      if (!movable()) moving = undefined;
      const before = [view, date];
      const wanted: typeof given = {
        view: config.view,
        date: parseDate(config.date) ? config.date : undefined,
      };
      if (wanted.view !== given.view) view = wanted.view || view;
      if (wanted.date !== given.date) date = wanted.date || date;
      given = wanted;
      date ||= today(zone);
      // In the day view another date keeps the column.
      if (view !== before[0] || (view === 'week' && date !== before[1])) showDate();
      refresh();
    },
    destroy(): void {
      destroyed = true;
      sizes.disconnect();
      loading?.abort();
      release();
      container.removeEventListener('keydown', onEscape);
      [bar, pager, banner, busy, failure, live, grid].forEach((node) => node.remove());
      container.removeAttribute('data-lu-root');
      container.removeAttribute('data-moving');
    },
  };
}

export interface ScheduleLink {
  controller?: ReturnType<typeof createSchedule>;
}

// The component reaches its controller through these: some targets lose the type of the link.
export function mountSchedule(link: ScheduleLink, container: HTMLElement): void {
  link.controller = createSchedule(container);
}

export function updateSchedule(link: ScheduleLink, config: ScheduleConfig): void {
  link.controller?.update(config);
}

export function unmountSchedule(link: ScheduleLink): void {
  link.controller?.destroy();
  link.controller = undefined;
}
