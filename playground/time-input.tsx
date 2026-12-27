/** @jsxImportSource react */
import { useMemo, useState } from 'react';
import { arrowKeys, clearButton, TimeInput, type DateInputChange } from '../output/react/src/index';
import { Code } from './code';

export const timeInputSections = [
  ['playground', 'Playground'],
  ['options', 'Options'],
];

const initial = { format: 'auto', step: '1', min: '', max: '' };

function Demo() {
  const [set, setSet] = useState(initial);
  const [change, setChange] = useState<DateInputChange | null>(null);
  const [value, setValue] = useState<string | null>('14:30');
  const addons = useMemo(() => [clearButton(), arrowKeys()], []);

  const select = (name: 'format' | 'step', list: string[]) => (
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
    'value={dose.givenAt}',
    set.format !== 'auto' && `format="${set.format}"`,
    set.step !== '1' && `step={${set.step}}`,
    set.min && `min="${set.min}"`,
    set.max && `max="${set.max}"`,
    'onChange={({ value }) => save(value)}',
  ].filter(Boolean);

  return (
    <>
      <div className="card demo">
        <div className="stage">
          <form onSubmit={(event) => event.preventDefault()}>
            <label htmlFor="given">Given at</label>
            <TimeInput
              inputId="given"
              value={value}
              format={set.format === 'auto' ? undefined : set.format}
              step={Number(set.step)}
              min={set.min || undefined}
              max={set.max || undefined}
              addons={addons}
              onValueChange={(next) => {
                setChange(next);
                setValue(next.value);
              }}
            />
          </form>
        </div>
        <fieldset className="controls" aria-label="Options">
          {select('format', ['auto', 'HH:mm', 'hh:mm a', 'HH:mm:ss'])}
          {select('step', ['1', '5', '15', '30'])}
          {(['min', 'max'] as const).map((name) => (
            <label key={name}>
              {name}
              <input
                type="time"
                value={set[name]}
                onChange={(event) => setSet({ ...set, [name]: event.target.value })}
              />
            </label>
          ))}
        </fieldset>
      </div>
      <div className="results">
        <div className="wide">
          <span className="caption">Code</span>
          <Code>{`<TimeInput\n  ${code.join('\n  ')}\n/>`}</Code>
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
  ['value', 'null', 'HH:mm or HH:mm:ss'],
  ['format', 'of the region', 'HH:mm or hh:mm a, each with optional :ss'],
  ['step', '1', 'Minutes between allowed times, from midnight'],
  ['min, max', 'none', 'Both included. A min after the max crosses midnight'],
  ['isUnavailable', 'none', 'Function that refuses a time'],
];

export function TimeInputPage() {
  return (
    <>
      <div className="hero">
        <h1>Time Input</h1>
        <p>A time of day, typed, such as when a medication was given.</p>
      </div>
      <section id="playground" aria-label="Playground">
        <Demo />
      </section>
      <section id="options">
        <h2>Options</h2>
        <p>
          Formats, languages, events and styles are those of the Date Input. There is no picker.
        </p>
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
