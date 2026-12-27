/** @jsxImportSource react */
import { useMemo } from 'react';
import {
  arrowKeys,
  aspNetDateTime,
  byDevice,
  calendar,
  clearButton,
  dateParts,
  DateRangeInput,
  jsDate,
  timestamp,
  timeSlots,
  wheels,
} from '../output/react/src/index';
import { calendarExtras, calendarKeys } from './date-input';
import {
  common,
  commonOptions,
  ComponentPage,
  dateDisplays,
  Demo,
  sectionsOf,
  useDemo,
} from './kit';

export const dateRangeInputSections = sectionsOf();

const outputs = { 'ISO text': undefined, jsDate, timestamp, aspNetDateTime, dateParts };
const initial = {
  ...common,
  picker: 'by device',
  output: 'ISO text',
  withTime: false,
  min: '',
  max: '',
  minDays: '',
  maxDays: '',
  noWeekends: false,
  allowUnavailable: false,
  arrows: true,
  fromList: false,
};
const weekend = [0, 6];
const slots = timeSlots({ start: '08:00', end: '18:00' });

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  // Only an input with time has times to list.
  const fromList = set.fromList && set.withTime;
  const picker = useMemo(() => {
    const time = fromList ? slots : undefined;
    return {
      'by device': byDevice(wheels({ time }), calendar({ months: 2, time })),
      calendar: calendar({ time }),
      'two months': calendar({ months: 2, time }),
      wheels: wheels({ time }),
      none: undefined,
    }[set.picker];
  }, [set.picker, fromList]);
  const time = fromList ? '{ time: slots }' : '';
  const months = fromList ? '{ months: 2, time: slots }' : '{ months: 2 }';
  const addons = useMemo(
    () => [...(set.clear ? [clearButton()] : []), ...(set.arrows ? [arrowKeys()] : [])],
    [set.clear, set.arrows],
  );
  const extras = [set.clear && 'clearButton()', set.arrows && 'arrowKeys()'].filter(Boolean);
  const chosen = {
    'by device': `byDevice(wheels(${time}), calendar(${months}))`,
    calendar: `calendar(${time})`,
    'two months': `calendar(${months})`,
    wheels: `wheels(${time})`,
    none: '',
  }[set.picker];

  return (
    <Demo
      demo={demo}
      component="DateRangeInput"
      label="Stay"
      id="stay"
      code={[
        ...demo.code,
        set.withTime && 'withTime',
        set.output !== 'ISO text' && `outputFormat={${set.output}}`,
        set.min && `min="${set.min}"`,
        set.max && `max="${set.max}"`,
        set.minDays && `minDays={${set.minDays}}`,
        set.maxDays && `maxDays={${set.maxDays}}`,
        set.noWeekends && 'unavailableWeekdays={[0, 6]}',
        set.allowUnavailable && 'allowUnavailable',
        fromList &&
          set.picker !== 'none' &&
          "// slots = timeSlots({ start: '08:00', end: '18:00' })",
        chosen && `picker={${chosen}}`,
        extras.length > 0 && `addons={[${extras.join(', ')}]}`,
      ]}
      controls={
        <>
          {demo.select('picker', ['by device', 'calendar', 'two months', 'wheels', 'none'])}
          {demo.select('output', Object.keys(outputs))}
          {demo.check('withTime')}
          {set.withTime && demo.check('fromList')}
          {demo.input('min', 'date')}
          {demo.input('max', 'date')}
          {demo.input('minDays', 'number')}
          {demo.input('maxDays', 'number')}
          {demo.check('noWeekends')}
          {demo.check('allowUnavailable')}
          {demo.check('arrows')}
          {demo.commonControls(dateDisplays)}
        </>
      }
    >
      <DateRangeInput
        // Dates and moments do not mix, so each kind has its own input.
        key={`${set.output} ${set.withTime}`}
        {...demo.props}
        {...demo.opens}
        inputId="stay"
        startName="from"
        endName="to"
        withTime={set.withTime}
        outputFormat={outputs[set.output as keyof typeof outputs]}
        min={set.min || undefined}
        max={set.max || undefined}
        minDays={Number(set.minDays) || undefined}
        maxDays={Number(set.maxDays) || undefined}
        unavailableWeekdays={set.noWeekends ? weekend : undefined}
        allowUnavailable={set.allowUnavailable}
        picker={picker}
        addons={addons}
        onValueChange={(change) =>
          demo.receive(change, {
            value: change.value,
            reason: change.reason,
            field: change.field,
          })
        }
      />
    </Demo>
  );
}

const pickerExtras = [
  ...calendarExtras,
  [
    '`calendar({ time: timeSlots() })`',
    'The times are chosen from a list that follows the day. Also in `wheels`. Needs `time-slots.css`.',
  ],
];

const options = [
  ['`value`', 'none', '`{ start, end }`, as dates or, with `withTime`, as moments.'],
  ['`withTime`', '`false`', 'Dates with time.'],
  ['`valueFormat`, `outputFormat`', 'ISO text', 'How each side comes in and goes out.'],
  ['`valueZone`, `outputZone`', '`UTC`', 'Time zone of formats that carry a time.'],
  ['`displayZone`', '`local`', 'With time, the zone of what is shown and typed.'],
  [
    '`endMoment`',
    '`next-day`',
    'An end date as a moment: `next-day`, `last-instant` or `start-of-day`.',
  ],
  ['`format`', 'of the region', 'Typing pattern of both fields.'],
  ['`displayFormat`', 'typing pattern', 'How each side reads while the component is not focused.'],
  ['`min`, `max`', 'none', 'Limits of both sides.'],
  ['`minDays`, `maxDays`', 'none', 'Days of the period, counting the first and the last.'],
  ['`unavailableWeekdays`, `isUnavailable`', 'none', 'Days or times to refuse.'],
  ['`allowUnavailable`', '`false`', 'Accepts a period that crosses unavailable days.'],
  ['`step`', '`1`', 'With time, minutes between allowed times.'],
  ['`repeatedTime`', '`first`', 'With time, which one when the clock shows a time twice.'],
  ['`showZone`', '`false`', 'With time, shows the name of the zone.'],
  ['`resolveYear`', 'none', 'Turns a two-digit year into a full one.'],
  ['`picker`', 'none', '`calendar()`, `wheels()` or your own.'],
  ['`startName`, `endName`', 'none', 'Names of the values sent by a form.'],
  ['`startLabel`, `endLabel`', 'Start, End', 'Accessible names of the fields.'],
  ['`inputId`, `endInputId`', 'none', 'Ids of the fields, for your labels.'],
  ...commonOptions,
];

export function DateRangeInputPage() {
  return (
    <ComponentPage
      title="Date Range Input"
      about="A period with a start and an end, such as a stay or a report."
      demo={<Playground />}
      usage={{
        component: 'DateRangeInput',
        tag: 'lu-date-range-input',
        example: 'Stay',
        styles: ['date-input', 'date-range', 'picker', 'calendar'],
        extra: { option: 'picker', code: 'calendar()', uses: 'calendar' },
        type: '{ start: string; end: string }',
      }}
      options={options}
      extras={{
        about:
          'Each field has its button. The calendar chooses the start and then the end, and the button of the end keeps the start. With `withTime`, each side has its own date and time.',
        rows: pickerExtras,
      }}
      formats={{
        about:
          'Each side takes the formats of the Date Input, or of the Date Time Input with `withTime`. Here, for 24 to 26 December 2026 in UTC.',
        rows: [
          ['none', '`{ start: "2026-12-24", end: "2026-12-26" }`'],
          ['`jsDate`', 'Two `Date` objects. The end is the start of the 27th'],
          ['`timestamp`', '`{ start: 1798070400000, end: 1798329600000 }`'],
          ['`aspNetDateTime`', 'The end is `"2026-12-27T00:00:00Z"`'],
          ['`dateParts`', '`{ year, month, day }` on each side'],
        ],
      }}
      texts="`messages`, `texts` of a picker, `startLabel` and `endLabel`"
      keys={calendarKeys}
    />
  );
}
