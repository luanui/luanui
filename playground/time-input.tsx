/** @jsxImportSource react */
import { useMemo } from 'react';
import {
  arrowKeys,
  aspNetTimeOnly,
  clearButton,
  jsDateOn,
  TimeInput,
  timeParts,
  timestampOn,
} from '../output/react/src/index';
import {
  common,
  ComponentPage,
  Demo,
  sectionsOf,
  singleOptions,
  timeDisplays,
  useDemo,
} from './kit';

export const timeInputSections = sectionsOf('Extras');

export const timeOutputs = {
  'HH:mm text': undefined,
  aspNetTimeOnly,
  timeParts,
  jsDateOn: jsDateOn('2026-12-24'),
  timestampOn: timestampOn('2026-12-24'),
};
export const timeOutputCode: Record<string, string> = {
  aspNetTimeOnly: 'aspNetTimeOnly',
  timeParts: 'timeParts',
  jsDateOn: "jsDateOn('2026-12-24')",
  timestampOn: "timestampOn('2026-12-24')",
};

export const timeFormats = {
  about: 'Choose what your server expects. Here, for half past two in the afternoon.',
  rows: [
    ['none', '`"14:30"`'],
    ['`aspNetTimeOnly`', '`"14:30:00"`'],
    ['`timeParts`', '`{ hour: 14, minute: 30, second: 0 }`'],
    ["`patternTime('hh:mm a')`", '`"02:30 PM"`'],
    ["`jsDateOn('2026-12-24', zone)`", 'A `Date` at that time of that day'],
    ["`timestampOn('2026-12-24', zone)`", 'Milliseconds since 1970, in UTC'],
    ['your own', 'An object with `readTime(value)` and `writeTime(time)`'],
  ],
};

const initial = {
  ...common,
  output: 'HH:mm text',
  format: 'auto',
  step: '1',
  min: '',
  max: '',
  arrows: true,
};

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  const addons = useMemo(
    () => [...(set.clear ? [clearButton()] : []), ...(set.arrows ? [arrowKeys()] : [])],
    [set.clear, set.arrows],
  );
  const extras = [set.clear && 'clearButton()', set.arrows && 'arrowKeys()'].filter(Boolean);

  return (
    <Demo
      demo={demo}
      component="TimeInput"
      label="Given at"
      id="given"
      code={[
        ...demo.code,
        timeOutputCode[set.output] && `outputFormat={${timeOutputCode[set.output]}}`,
        set.format !== 'auto' && `format="${set.format}"`,
        set.step !== '1' && `step={${set.step}}`,
        set.min && `min="${set.min}"`,
        set.max && `max="${set.max}"`,
        extras.length > 0 && `addons={[${extras.join(', ')}]}`,
      ]}
      controls={
        <>
          {demo.select('output', Object.keys(timeOutputs))}
          {demo.select('format', ['auto', 'HH:mm', 'hh:mm a', 'HH:mm:ss'])}
          {demo.select('step', ['1', '5', '15', '30'])}
          {demo.input('min', 'time')}
          {demo.input('max', 'time')}
          {demo.check('arrows')}
          {demo.commonControls(timeDisplays)}
        </>
      }
    >
      <TimeInput
        key={set.output}
        {...demo.props}
        inputId="given"
        name="given"
        value="14:30"
        outputFormat={timeOutputs[set.output as keyof typeof timeOutputs]}
        format={set.format === 'auto' ? undefined : set.format}
        step={Number(set.step)}
        min={set.min || undefined}
        max={set.max || undefined}
        addons={addons}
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
  ['`format`', 'of the region', '`HH:mm` or `hh:mm a`, each with optional `:ss`.'],
  ['`displayFormat`', 'typing pattern', 'How the time reads while the field is not focused.'],
  ['`step`', '`1`', 'Minutes between allowed times, from midnight.'],
  ['`min`, `max`', 'none', 'Both included. A `min` after the `max` crosses midnight.'],
  ['`isUnavailable`', 'none', 'Function that refuses a time.'],
  ...singleOptions,
];

export function TimeInputPage() {
  return (
    <ComponentPage
      title="Time Input"
      about="A time of day, typed, such as when a medication was given."
      demo={<Playground />}
      usage={{
        component: 'TimeInput',
        tag: 'lu-time-input',
        example: 'GivenAt',
        styles: ['date-input'],
        extra: { option: 'addons', code: '[clearButton()]', uses: 'clearButton' },
      }}
      options={options}
      opens={false}
      extras={{
        title: 'Extras',
        about: 'There is no picker. To choose from a list, use the Time Select.',
        rows: [
          ['`clearButton()`', 'A button that empties the field.'],
          ['`arrowKeys()`', '↑ ↓ change the hour, minute, second or AM and PM under the cursor.'],
        ],
      }}
      formats={timeFormats}
      texts="`messages` and `label` of `clearButton`"
      keys={[
        ['Enter', 'Finishes the change.'],
        ['↑ ↓', 'With `arrowKeys()`, change the part under the cursor.'],
      ]}
    />
  );
}
