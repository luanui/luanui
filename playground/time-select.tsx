/** @jsxImportSource react */
import { useMemo, useState } from 'react';
import {
  byDevice,
  clearButton,
  TimeSelect,
  timeList,
  type DateInputChange,
  wheels,
} from '../output/react/src/index';
import { Code } from './code';

export const timeSelectSections = [
  ['playground', 'Playground'],
  ['options', 'Options'],
];

const initial = {
  picker: 'list',
  format: 'auto',
  start: '08:00',
  end: '18:00',
  step: '30',
  hide: false,
};
// Some slots are taken, to show how they look.
const taken = ['09:00:00', '10:30:00'];
const isUnavailable = (time: string) => taken.includes(time);

function Demo() {
  const [set, setSet] = useState(initial);
  const [change, setChange] = useState<DateInputChange | null>(null);
  const [value, setValue] = useState<string | null>('09:30');
  const picker = useMemo(
    () =>
      ({
        list: timeList(),
        wheels: wheels(),
        'by device': byDevice(wheels(), timeList()),
      })[set.picker],
    [set.picker],
  );
  const addons = useMemo(() => [clearButton()], []);

  const select = (name: 'picker' | 'format' | 'step', list: string[]) => (
    <label>
      {name}
      <select
        value={set[name]}
        onChange={(event) => setSet({ ...set, [name]: event.target.value })}
      >
        {list.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
  const code = [
    'value={appointment.time}',
    `start="${set.start}"`,
    `end="${set.end}"`,
    `step={${set.step}}`,
    set.format !== 'auto' && `format="${set.format}"`,
    set.picker === 'wheels' && 'picker={wheels()}',
    set.picker === 'by device' && 'picker={byDevice(wheels(), timeList())}',
    'isUnavailable={(time) => taken.includes(time)}',
    set.hide && 'hideUnavailable',
    'onChange={({ value }) => save(value)}',
  ].filter(Boolean);

  return (
    <>
      <div className="card demo">
        <div className="stage">
          <form onSubmit={(event) => event.preventDefault()}>
            <label htmlFor="slot">Appointment time</label>
            <TimeSelect
              inputId="slot"
              value={value}
              start={set.start || undefined}
              end={set.end || undefined}
              step={Number(set.step)}
              format={set.format === 'auto' ? undefined : set.format}
              picker={picker}
              addons={addons}
              isUnavailable={isUnavailable}
              hideUnavailable={set.hide}
              onValueChange={(next) => {
                setChange(next);
                setValue(next.value);
              }}
            />
          </form>
        </div>
        <fieldset className="controls" aria-label="Options">
          {select('picker', ['list', 'wheels', 'by device'])}
          {select('format', ['auto', 'HH:mm', 'hh:mm a'])}
          {select('step', ['10', '15', '30', '60'])}
          {(['start', 'end'] as const).map((name) => (
            <label key={name}>
              {name}
              <input
                type="time"
                value={set[name]}
                onChange={(event) => setSet({ ...set, [name]: event.target.value })}
              />
            </label>
          ))}
          <label>
            hideUnavailable
            <input
              type="checkbox"
              checked={set.hide}
              onChange={(event) => setSet({ ...set, hide: event.target.checked })}
            />
          </label>
        </fieldset>
      </div>
      <div className="results">
        <div className="wide">
          <span className="caption">Code</span>
          <Code>{`<TimeSelect\n  ${code.join('\n  ')}\n/>`}</Code>
        </div>
        <div className="wide">
          <span className="caption">Received by the application after a change</span>
          <pre>
            {change
              ? JSON.stringify({ value: change.value, reason: change.reason }, null, 2)
              : 'Change the field above'}
          </pre>
        </div>
      </div>
    </>
  );
}

const optionRows = [
  ['start, end', '00:00, 23:59', 'First and last time. A start after end crosses midnight'],
  ['step', '30', 'Minutes between the times, from start'],
  ['times', 'none', 'Your own list of times'],
  ['isUnavailable', 'none', 'Function that refuses a time'],
  ['hideUnavailable', 'false', 'Leaves unavailable times out'],
  ['renderTime', 'none', 'Content of each time of the list'],
  ['picker', 'the list', 'wheels() shows one wheel'],
];

export function TimeSelectPage() {
  return (
    <>
      <div className="hero">
        <h1>Time Select</h1>
        <p>A time of day chosen from a list, such as an appointment slot.</p>
      </div>
      <section id="playground" aria-label="Playground">
        <Demo />
      </section>
      <section id="options">
        <h2>Options</h2>
        <p>Formats, languages, events and styles are those of the Time Input.</p>
        <div className="card table">
          <table className="doc">
            <thead>
              <tr>
                <th>Option</th>
                <th>Default</th>
                <th>What it does</th>
              </tr>
            </thead>
            <tbody>
              {optionRows.map(([option, fallback, meaning]) => (
                <tr key={option}>
                  <td data-label="Option">{option}</td>
                  <td data-label="Default">{fallback}</td>
                  <td data-label="What it does">{meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
