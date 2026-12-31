/** @jsxImportSource react */
import { useMemo } from 'react';
import {
  arrowKeys,
  byDevice,
  clearButton,
  TimeRange,
  timeList,
  wheels,
} from '../packages/react/src/index';
import {
  common,
  commonOptions,
  ComponentPage,
  Demo,
  sectionsOf,
  timeDisplays,
  useDemo,
} from './kit';
import { timeFormats, timeOutputCode, timeOutputs } from './time-input';

export const timeRangeSections = sectionsOf();

const initial = {
  ...common,
  picker: 'none',
  output: 'HH:mm text',
  format: 'auto',
  step: '',
  min: '',
  max: '',
  minDuration: '',
  maxDuration: '',
  overnight: false,
  arrows: true,
};
const hours = { start: '08:00', end: '17:00' };

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  const picker = useMemo(
    () =>
      ({
        none: undefined,
        list: timeList(),
        wheels: wheels(),
        'by device': byDevice(wheels(), timeList()),
      })[set.picker],
    [set.picker],
  );
  const chosen = {
    none: '',
    list: 'timeList()',
    wheels: 'wheels()',
    'by device': 'byDevice(wheels(), timeList())',
  }[set.picker];
  const addons = useMemo(
    () => [...(set.clear ? [clearButton()] : []), ...(set.arrows ? [arrowKeys()] : [])],
    [set.clear, set.arrows],
  );
  const extras = [set.clear && 'clearButton()', set.arrows && 'arrowKeys()'].filter(Boolean);

  return (
    <Demo
      demo={demo}
      component="TimeRange"
      label="Working hours"
      id="hours"
      code={[
        ...demo.code,
        timeOutputCode[set.output] && `outputFormat={${timeOutputCode[set.output]}}`,
        set.format !== 'auto' && `format="${set.format}"`,
        set.step && `step={${set.step}}`,
        set.min && `min="${set.min}"`,
        set.max && `max="${set.max}"`,
        set.minDuration && `minDuration={${set.minDuration}}`,
        set.maxDuration && `maxDuration={${set.maxDuration}}`,
        set.overnight && 'overnight',
        chosen && `picker={${chosen}}`,
        extras.length > 0 && `addons={[${extras.join(', ')}]}`,
      ]}
      controls={
        <>
          {demo.select('picker', ['none', 'list', 'wheels', 'by device'])}
          {demo.select('output', Object.keys(timeOutputs))}
          {demo.select('format', ['auto', 'HH:mm', 'hh:mm a', 'HH:mm:ss'])}
          {demo.select('step', ['', '5', '15', '30'])}
          {demo.input('min', 'time')}
          {demo.input('max', 'time')}
          {demo.input('minDuration', 'number')}
          {demo.input('maxDuration', 'number')}
          {demo.check('overnight')}
          {demo.check('arrows')}
          {demo.commonControls(timeDisplays)}
        </>
      }
    >
      <TimeRange
        key={set.output}
        {...demo.props}
        {...demo.opens}
        inputId="hours"
        startName="from"
        endName="to"
        value={hours}
        outputFormat={timeOutputs[set.output as keyof typeof timeOutputs]}
        format={set.format === 'auto' ? undefined : set.format}
        step={Number(set.step) || undefined}
        min={set.min || undefined}
        max={set.max || undefined}
        minDuration={Number(set.minDuration) || undefined}
        maxDuration={Number(set.maxDuration) || undefined}
        overnight={set.overnight}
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

const options = [
  ['`value`', 'none', '`{ start, end }`, each as `HH:mm` text. Other types need `valueFormat`.'],
  ['`overnight`', '`false`', 'Accepts an end before the start, on the next day.'],
  ['`minDuration`, `maxDuration`', 'none', 'Length of the period, in minutes.'],
  ['`valueFormat`, `outputFormat`', 'text', 'How each side comes in and goes out.'],
  ['`format`', 'of the region', '`HH:mm` or `hh:mm a`, each with optional `:ss`.'],
  ['`displayFormat`', 'typing pattern', 'How each side reads while the component is not focused.'],
  ['`step`', '`1`', 'Minutes between allowed times, from midnight.'],
  ['`min`, `max`', 'none', 'Limits of each side. A `min` after the `max` crosses midnight.'],
  ['`isUnavailable`', 'none', 'Function that refuses a time.'],
  ['`picker`', 'none', '`timeList()`, `wheels()` or your own.'],
  ['`startName`, `endName`', '`name`', 'Names of the values sent by a form.'],
  ['`startLabel`, `endLabel`', 'Start, End', 'Accessible names of the fields.'],
  ['`inputId`, `endInputId`', 'none', 'Ids of the fields, for your labels.'],
  ...commonOptions,
];

export function TimeRangePage() {
  return (
    <ComponentPage
      title="Time Range"
      about="A period of a day with a start and an end, such as working hours or a lunch break."
      demo={<Playground />}
      usage={{
        component: 'TimeRange',
        tag: 'lu-time-range',
        example: 'WorkingHours',
        styles: ['date-input', 'time-range'],
        extra: { option: 'addons', code: '[clearButton()]', uses: 'clearButton' },
        type: '{ start: string; end: string }',
      }}
      options={options}
      extras={{
        rows: [
          [
            '`timeList()`',
            'A list of times in each field, which can still be typed. Needs `time-select.css`.',
          ],
          [
            '`wheels()`',
            'A wheel of times, chosen and not typed. Needs `picker.css` and `wheels.css`.',
          ],
          ['`clearButton()`', 'A button that empties a field.'],
          ['`arrowKeys()`', '↑ ↓ change the hour, minute, second or AM and PM under the cursor.'],
        ],
      }}
      formats={timeFormats}
      texts="`messages`, `startLabel`, `endLabel` and `label` of `clearButton`"
      keys={[
        ['Tab', 'Goes from the start to the end.'],
        ['Enter', 'Finishes the change, or chooses in an open list.'],
        ['↑ ↓', 'With a list, open it and move. With `arrowKeys()`, change the part.'],
        ['Escape', 'Closes the list.'],
      ]}
    />
  );
}
