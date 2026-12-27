/** @jsxImportSource react */
import { useMemo } from 'react';
import {
  arrowKeys,
  aspNetDateTime,
  aspNetDateTimeOffset,
  aspNetJson,
  byDevice,
  calendar,
  clearButton,
  dateParts,
  DateInput,
  dayShortcuts,
  dotNetTicks,
  jsDate,
  timestamp,
  wheels,
} from '../output/react/src/index';
import {
  common,
  ComponentPage,
  dateDisplays,
  Demo,
  sectionsOf,
  singleOptions,
  useDemo,
} from './kit';

export const dateInputSections = sectionsOf();

const outputs = {
  'ISO text': undefined,
  jsDate,
  timestamp,
  aspNetDateTime,
  aspNetDateTimeOffset,
  aspNetJson,
  dotNetTicks,
  dateParts,
};
const pickers = ['by device', 'calendar', 'two months', 'wheels', 'none'];
const century = (year: number) => (year > 30 ? 1900 : 2000) + year;

const initial = {
  ...common,
  picker: 'by device',
  output: 'ISO text',
  min: '',
  max: '',
  arrows: true,
  shortcuts: true,
};

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  const picker = useMemo(() => {
    const renderFooter = set.shortcuts ? dayShortcuts([0, 7, 15, 30]) : undefined;
    return {
      // Wheels on a phone and the calendar elsewhere.
      'by device': byDevice(wheels(), calendar({ renderFooter })),
      calendar: calendar({ renderFooter }),
      'two months': calendar({ months: 2, renderFooter }),
      wheels: wheels(),
      none: undefined,
    }[set.picker];
  }, [set.picker, set.shortcuts]);
  const addons = useMemo(
    () => [...(set.clear ? [clearButton()] : []), ...(set.arrows ? [arrowKeys()] : [])],
    [set.clear, set.arrows],
  );

  const footer = set.shortcuts ? 'renderFooter: dayShortcuts([0, 7, 15, 30])' : '';
  const chosen = {
    'by device': `byDevice(wheels(), calendar(${footer && `{ ${footer} }`}))`,
    calendar: `calendar(${footer && `{ ${footer} }`})`,
    'two months': `calendar({ ${['months: 2', footer].filter(Boolean).join(', ')} })`,
    wheels: 'wheels()',
    none: '',
  }[set.picker];
  const extras = [set.clear && 'clearButton()', set.arrows && 'arrowKeys()'].filter(Boolean);

  return (
    <Demo
      demo={demo}
      component="DateInput"
      label="Appointment date"
      id="date"
      code={[
        ...demo.code,
        set.output !== 'ISO text' && `outputFormat={${set.output}}`,
        set.min && `min="${set.min}"`,
        set.max && `max="${set.max}"`,
        chosen && `picker={${chosen}}`,
        extras.length > 0 && `addons={[${extras.join(', ')}]}`,
      ]}
      controls={
        <>
          {demo.select('picker', pickers)}
          {demo.select('output', Object.keys(outputs))}
          {demo.input('min', 'date')}
          {demo.input('max', 'date')}
          {demo.check('arrows')}
          {demo.check('shortcuts')}
          {demo.commonControls(dateDisplays)}
        </>
      }
    >
      <DateInput
        // A new input for each format, so nothing of the previous one stays.
        key={set.output}
        {...demo.props}
        {...demo.opens}
        inputId="date"
        name="date"
        min={set.min || undefined}
        max={set.max || undefined}
        resolveYear={century}
        outputFormat={outputs[set.output as keyof typeof outputs]}
        outputZone="local"
        picker={picker}
        addons={addons}
        onValueChange={(change) =>
          demo.receive(change, { value: change.value, reason: change.reason })
        }
      />
    </Demo>
  );
}

const options = [
  ['`value`', '`yyyy-MM-dd` text', 'The date. Other types need `valueFormat`.'],
  ['`valueFormat`, `outputFormat`', 'ISO text', 'How the date comes in and goes out.'],
  ['`valueZone`, `outputZone`', '`UTC`', 'Time zone of formats that carry a time.'],
  ['`format`', 'of the region', 'Typing pattern, such as `dd/MM/yyyy`.'],
  ['`displayFormat`', 'typing pattern', 'How the date reads while the field is not focused.'],
  ['`min`, `max`', 'none', 'Limits, as `yyyy-MM-dd`.'],
  ['`unavailableWeekdays`', 'none', 'Days of the week to refuse. `0` is Sunday.'],
  ['`isUnavailable`', 'none', 'Function that refuses a date.'],
  ['`resolveYear`', 'none', 'Turns a two-digit year into a full one.'],
  ['`picker`', 'none', '`calendar()`, `wheels()` or your own.'],
  ...singleOptions,
];

export const calendarExtras = [
  ['`calendar()`', 'Calendar below the field.'],
  ['`calendar({ months: 2 })`', 'Two months side by side.'],
  ['`calendar({ typing: false })`', 'Choosing only, without typing.'],
  ['`calendar({ renderDay })`', 'Extra content in each day, such as free slots.'],
  ['`calendar({ renderFooter: dayShortcuts([0, 7, 15]) })`', 'Today and days from today.'],
  ['`wheels()`', 'Wheels, as on phones.'],
  ['`byDevice(wheels(), calendar())`', 'Wheels on phones, calendar elsewhere.'],
  ['`clearButton()`', 'Extra: a button that empties the field.'],
  ['`arrowKeys()`', 'Extra: ↑ ↓ change the day, month or year under the cursor.'],
];

export const calendarKeys = [
  ['Enter', 'Finishes the change.'],
  ['Alt + ↓', 'Opens the picker.'],
  ['Arrows', 'Move by day and by week in the calendar.'],
  ['Home, End', 'First and last day of the week.'],
  ['Page Up, Page Down', 'Previous and next month. With Shift, year.'],
  ['Esc', 'Closes the picker.'],
];

export function DateInputPage() {
  return (
    <ComponentPage
      title="Date Input"
      about="A date input that works the way people type, with a calendar or wheels when wanted."
      demo={<Playground />}
      usage={{
        component: 'DateInput',
        tag: 'lu-date-input',
        example: 'BirthDate',
        styles: ['date-input', 'picker', 'calendar'],
        extra: { option: 'picker', code: 'calendar()', uses: 'calendar' },
      }}
      options={options}
      extras={{ rows: calendarExtras }}
      formats={{
        about: 'Choose what your server expects. Here, for 24 December 2026 in UTC.',
        rows: [
          ['none', '`"2026-12-24"`'],
          ['`jsDate`', '`Date`'],
          ['`timestamp`, `timestampSeconds`', '`1798070400000`, `1798070400`'],
          ['`aspNetDateOnly`', '`"2026-12-24"`'],
          ['`aspNetDateTime`', '`"2026-12-24T00:00:00Z"`'],
          ['`aspNetDateTimeOffset`', '`"2026-12-24T00:00:00+00:00"`'],
          ['`aspNetJson`', '`"/Date(1798070400000)/"`'],
          ['`dotNetTicks`', 'Ticks, as text'],
          ['`dateParts`', '`{ year, month, day }`'],
          ["`patternText('dd/MM/yyyy')`", '`"24/12/2026"`'],
          ['your own', 'An object with `read(value, zone)` and `write(date, zone)`'],
        ],
      }}
      texts="`messages`, `texts` of a picker and `label` of `clearButton`"
      keys={calendarKeys}
    />
  );
}
