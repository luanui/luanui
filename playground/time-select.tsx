/** @jsxImportSource react */
import { useMemo } from 'react';
import { byDevice, clearButton, TimeSelect, timeList, wheels } from '../output/react/src/index';
import {
  common,
  ComponentPage,
  Demo,
  sectionsOf,
  singleOptions,
  timeDisplays,
  useDemo,
} from './kit';
import { timeFormats, timeOutputCode, timeOutputs } from './time-input';

export const timeSelectSections = sectionsOf();

const initial = {
  ...common,
  picker: 'list',
  output: 'HH:mm text',
  format: 'auto',
  start: '08:00',
  end: '18:00',
  step: '30',
  hideUnavailable: false,
};
// Some slots are taken, to show how they look.
const taken = ['09:00:00', '10:30:00'];
const isUnavailable = (time: string) => taken.includes(time);

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  const picker = useMemo(
    () =>
      ({
        list: timeList(),
        wheels: wheels(),
        'by device': byDevice(wheels(), timeList()),
      })[set.picker],
    [set.picker],
  );
  const addons = useMemo(() => (set.clear ? [clearButton()] : []), [set.clear]);

  return (
    <Demo
      demo={demo}
      component="TimeSelect"
      label="Appointment time"
      id="slot"
      code={[
        ...demo.code,
        timeOutputCode[set.output] && `outputFormat={${timeOutputCode[set.output]}}`,
        `start="${set.start}"`,
        `end="${set.end}"`,
        `step={${set.step}}`,
        set.format !== 'auto' && `format="${set.format}"`,
        set.picker === 'wheels' && 'picker={wheels()}',
        set.picker === 'by device' && 'picker={byDevice(wheels(), timeList())}',
        set.clear && 'addons={[clearButton()]}',
        'isUnavailable={(time) => taken.includes(time)}',
        set.hideUnavailable && 'hideUnavailable',
      ]}
      controls={
        <>
          {demo.select('picker', ['list', 'wheels', 'by device'])}
          {demo.select('output', Object.keys(timeOutputs))}
          {demo.select('format', ['auto', 'HH:mm', 'hh:mm a'])}
          {demo.select('step', ['10', '15', '30', '60'])}
          {demo.input('start', 'time')}
          {demo.input('end', 'time')}
          {demo.check('hideUnavailable')}
          {demo.commonControls(timeDisplays)}
        </>
      }
    >
      <TimeSelect
        key={set.output}
        {...demo.props}
        {...demo.opens}
        inputId="slot"
        name="slot"
        value="09:30"
        outputFormat={timeOutputs[set.output as keyof typeof timeOutputs]}
        start={set.start || undefined}
        end={set.end || undefined}
        step={Number(set.step)}
        format={set.format === 'auto' ? undefined : set.format}
        picker={picker}
        addons={addons}
        isUnavailable={isUnavailable}
        hideUnavailable={set.hideUnavailable}
        onValueChange={(change) =>
          demo.receive(change, { value: change.value, reason: change.reason })
        }
      />
    </Demo>
  );
}

const options = [
  ['`value`', '`HH:mm` text', 'The time, or `HH:mm:ss`. Other types need `valueFormat`.'],
  ['`valueFormat`, `outputFormat`', 'text', 'How the time comes in and goes out.'],
  [
    '`start`, `end`',
    '`00:00`, `23:59`',
    'First and last time. A `start` after `end` crosses midnight.',
  ],
  ['`step`', '`30`', 'Minutes between the times, from `start`.'],
  ['`times`', 'none', 'Your own list of times.'],
  ['`isUnavailable`', 'none', 'Function that refuses a time.'],
  ['`hideUnavailable`', '`false`', 'Leaves unavailable times out.'],
  ['`renderTime`', 'none', 'Content of each time of the list.'],
  ['`emptyText`', 'built in', 'Shown when there is no time to choose.'],
  ['`listLabel`', 'built in', 'Name of the list.'],
  ['`picker`', '`timeList()`', '`wheels()` shows one wheel.'],
  ['`format`', 'of the region', '`HH:mm` or `hh:mm a`, each with optional `:ss`.'],
  ['`displayFormat`', 'typing pattern', 'How the time reads while the field is not focused.'],
  ...singleOptions,
];

export function TimeSelectPage() {
  return (
    <ComponentPage
      title="Time Select"
      about="A time of day chosen from a list, such as an appointment slot."
      demo={<Playground />}
      usage={{
        component: 'TimeSelect',
        tag: 'lu-time-select',
        example: 'AppointmentTime',
        styles: ['date-input', 'time-select'],
        extra: { option: 'addons', code: '[clearButton()]', uses: 'clearButton' },
      }}
      options={options}
      extras={{
        rows: [
          ['`timeList()`', 'The list below the field. It is the default.'],
          ['`wheels()`', 'One wheel, as on phones.'],
          ['`byDevice(wheels(), timeList())`', 'A wheel on phones, the list elsewhere.'],
          ['`clearButton()`', 'Extra: a button that empties the field.'],
        ],
      }}
      formats={timeFormats}
      texts="`messages`, `emptyText`, `listLabel` and `label` of `clearButton`"
      keys={[
        ['↓ ↑, Enter, Space', 'Opens the list.'],
        ['↓ ↑, Page Down, Page Up, Home, End', 'Moves through the times.'],
        ['Digits, `a` or `p`', 'Goes to the first time that starts with them.'],
        ['Enter, Space, Alt + ↑', 'Chooses.'],
        ['Esc, Tab', 'Closes without choosing.'],
      ]}
    />
  );
}
