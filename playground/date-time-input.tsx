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
  DateTimeInput,
  dotNetTicks,
  jsDate,
  timestamp,
  timeSlots,
  wheels,
} from '../output/react/src/index';
import { calendarExtras, calendarKeys } from './date-input';
import {
  common,
  ComponentPage,
  dateDisplays,
  Demo,
  sectionsOf,
  singleOptions,
  Table,
  useDemo,
} from './kit';

export const dateTimeInputSections = sectionsOf('Pickers and extras', [
  ['zones', 'UTC or local time'],
]);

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
const zones = ['UTC', 'local', 'America/Sao_Paulo', 'America/New_York', 'Asia/Tokyo'];
const initial = {
  ...common,
  picker: 'by device',
  output: 'ISO text',
  shownIn: 'local',
  deliveredIn: 'UTC',
  step: '1',
  min: '',
  max: '',
  arrows: true,
  showZone: false,
  fromList: false,
};
const slots = timeSlots({ start: '08:00', end: '18:00' });

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  const picker = useMemo(() => {
    const time = set.fromList ? slots : undefined;
    return {
      'by device': byDevice(wheels({ time }), calendar({ time })),
      calendar: calendar({ time }),
      wheels: wheels({ time }),
      none: undefined,
    }[set.picker];
  }, [set.picker, set.fromList]);
  const time = set.fromList ? '{ time: slots }' : '';
  const addons = useMemo(
    () => [...(set.clear ? [clearButton()] : []), ...(set.arrows ? [arrowKeys()] : [])],
    [set.clear, set.arrows],
  );
  const extras = [set.clear && 'clearButton()', set.arrows && 'arrowKeys()'].filter(Boolean);

  return (
    <Demo
      demo={demo}
      component="DateTimeInput"
      label="Appointment"
      id="starts"
      code={[
        ...demo.code,
        set.output !== 'ISO text' && `outputFormat={${set.output}}`,
        set.shownIn !== 'local' && `displayZone="${set.shownIn}"`,
        set.deliveredIn !== 'UTC' && `outputZone="${set.deliveredIn}"`,
        set.step !== '1' && `step={${set.step}}`,
        set.min && `min="${set.min}"`,
        set.max && `max="${set.max}"`,
        set.fromList &&
          set.picker !== 'none' &&
          "// slots = timeSlots({ start: '08:00', end: '18:00' })",
        set.picker === 'by device'
          ? `picker={byDevice(wheels(${time}), calendar(${time}))}`
          : set.picker !== 'none' && `picker={${set.picker}(${time})}`,
        extras.length > 0 && `addons={[${extras.join(', ')}]}`,
        set.showZone && 'showZone',
      ]}
      controls={
        <>
          {demo.select('picker', ['by device', 'calendar', 'wheels', 'none'])}
          {demo.select('output', Object.keys(outputs))}
          {demo.select('shownIn', zones, 'shown in')}
          {demo.select('deliveredIn', zones, 'delivered in')}
          {demo.select('step', ['1', '5', '15', '30'], 'minutes step')}
          {demo.input('min', 'date')}
          {demo.input('max', 'date')}
          {demo.check('arrows')}
          {demo.check('showZone')}
          {demo.check('fromList')}
          {demo.commonControls(dateDisplays)}
        </>
      }
    >
      <DateTimeInput
        key={set.output}
        {...demo.props}
        {...demo.opens}
        inputId="starts"
        name="starts"
        value="2026-12-24T17:30:00Z"
        outputFormat={outputs[set.output as keyof typeof outputs]}
        displayZone={set.shownIn}
        outputZone={set.deliveredIn}
        step={Number(set.step)}
        min={set.min || undefined}
        max={set.max || undefined}
        showZone={set.showZone}
        picker={picker}
        addons={addons}
        onValueChange={(change) =>
          demo.receive(change, {
            value: change.value,
            reason: change.reason,
            zone: change.zone,
            ambiguous: change.ambiguous,
          })
        }
      />
    </Demo>
  );
}

const zoneRows = [
  ['UTC (default)', '`outputZone="UTC"`', '`2026-12-24T17:30:00Z`'],
  ['Local, with offset', '`outputZone="local"`', '`2026-12-24T14:30:00-03:00`'],
  [
    'Local, without offset',
    '`outputFormat={aspNetDateTime} outputZone="local"`',
    '`2026-12-24T14:30:00`',
  ],
  ['A named zone', '`outputZone="Asia/Tokyo"`', '`2026-12-25T02:30:00+09:00`'],
];

const pickerExtras = [
  ...calendarExtras,
  [
    '`calendar({ time: timeSlots() })`',
    'The times are chosen from a list that follows the day. Also in `wheels`. Needs `time-slots.css`.',
  ],
];

const options = [
  ['`value`', 'ISO text', 'A moment. Other types need `valueFormat`.'],
  ['`valueFormat`, `outputFormat`', 'ISO text', 'How the moment comes in and goes out.'],
  ['`displayZone`', '`local`', 'Zone of what is shown and typed.'],
  ['`outputZone`', '`UTC`', 'Zone of what is delivered.'],
  ['`valueZone`', '`UTC`', 'Zone of a value that has no offset.'],
  ['`format`', 'of the region', 'Such as `dd/MM/yyyy HH:mm` or `MM/dd/yyyy hh:mm a`.'],
  ['`displayFormat`', 'typing pattern', 'How it reads while the field is not focused.'],
  ['`step`', '`1`', 'Minutes between allowed times.'],
  ['`repeatedTime`', '`first`', 'Which one, when the clock shows a time twice.'],
  ['`showZone`', '`false`', 'Shows the name of the zone next to the field.'],
  ['`min`, `max`', 'none', 'A moment, or a date that includes the whole day.'],
  ['`unavailableWeekdays`', 'none', 'Days of the week to refuse. `0` is Sunday.'],
  ['`isUnavailable`', 'none', 'Function that refuses a time of the display zone.'],
  ['`resolveYear`', 'none', 'Turns a two-digit year into a full one.'],
  ['`picker`', 'none', '`calendar()`, `wheels()` or your own.'],
  ...singleOptions,
];

export function DateTimeInputPage() {
  return (
    <ComponentPage
      title="Date Time Input"
      about="A date with a time, such as an appointment, kept in UTC and shown in local time."
      demo={<Playground />}
      usage={{
        component: 'DateTimeInput',
        tag: 'lu-date-time-input',
        example: 'StartsAt',
        styles: ['date-input', 'picker', 'calendar'],
        extra: { option: 'picker', code: 'calendar()', uses: 'calendar' },
      }}
      before={
        <section id="zones">
          <h2>UTC or local time</h2>
          <p>For 24 December 2026, 14:30 in Sao Paulo.</p>
          <Table head={['To receive', 'Options', 'Value']} rows={zoneRows} />
        </section>
      }
      options={options}
      extras={{ rows: pickerExtras }}
      formats={{
        about: 'Choose what your server expects. Here, for 24 December 2026, 17:30 in UTC.',
        rows: [
          ['none', '`"2026-12-24T17:30:00Z"`'],
          ['`jsDate`', '`Date`'],
          ['`timestamp`, `timestampSeconds`', '`1798133400000`, `1798133400`'],
          ['`aspNetDateTime`', '`"2026-12-24T17:30:00Z"`'],
          ['`aspNetDateTimeOffset`', '`"2026-12-24T17:30:00+00:00"`'],
          ['`aspNetJson`', '`"/Date(1798133400000)/"`'],
          ['`dotNetTicks`', 'Ticks, as text'],
          ['`dateParts`', '`{ year, month, day, hour, minute, second }`'],
          ["`patternDateTime('dd/MM/yyyy HH:mm')`", '`"24/12/2026 17:30"`'],
          ['your own', 'An object with `readMoment(value, zone)` and `writeMoment(moment, zone)`'],
        ],
      }}
      texts="`messages`, `texts` of a picker and `label` of `clearButton`"
      keys={calendarKeys}
    />
  );
}
