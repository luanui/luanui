/** @jsxImportSource react */
import { useMemo, useState } from 'react';
import {
  arrowKeys,
  byDevice,
  calendar,
  clearButton,
  DateTimeInput,
  type DateTimeInputChange,
  wheels,
} from '../output/react/src/index';
import { Code } from './code';

export const dateTimeInputSections = [
  ['playground', 'Playground'],
  ['zones', 'UTC or local time'],
  ['options', 'Options'],
];

const zones = ['UTC', 'local', 'America/Sao_Paulo', 'America/New_York', 'Asia/Tokyo'];
const initial = {
  picker: 'by device',
  language: 'auto',
  display: 'local',
  output: 'UTC',
  step: '1',
  showZone: false,
};

function Demo() {
  const [set, setSet] = useState(initial);
  const [change, setChange] = useState<DateTimeInputChange | null>(null);
  const [value, setValue] = useState<string | null>('2026-12-24T17:30:00Z');
  const picker = useMemo(
    () =>
      ({
        'by device': byDevice(wheels(), calendar()),
        calendar: calendar(),
        wheels: wheels(),
        none: undefined,
      })[set.picker],
    [set.picker],
  );
  const addons = useMemo(() => [clearButton(), arrowKeys()], []);

  const select = (
    name: Exclude<keyof typeof initial, 'showZone'>,
    label: string,
    list: string[],
  ) => (
    <label>
      {label}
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
    'value={appointment.startsAt}',
    set.language !== 'auto' && `locale="${set.language}"`,
    set.display !== 'local' && `displayZone="${set.display}"`,
    set.output !== 'UTC' && `outputZone="${set.output}"`,
    set.step !== '1' && `step={${set.step}}`,
    set.picker === 'by device'
      ? 'picker={byDevice(wheels(), calendar())}'
      : set.picker !== 'none' && `picker={${set.picker}()}`,
    set.showZone && 'showZone',
    'onChange={({ value, zone }) => save(value, zone)}',
  ].filter(Boolean);

  return (
    <>
      <div className="card demo">
        <div className="stage">
          <form onSubmit={(event) => event.preventDefault()}>
            <label htmlFor="starts">Appointment</label>
            <DateTimeInput
              inputId="starts"
              value={value}
              locale={set.language === 'auto' ? undefined : set.language}
              displayZone={set.display}
              outputZone={set.output}
              step={Number(set.step)}
              showZone={set.showZone}
              picker={picker}
              addons={addons}
              onValueChange={(next) => {
                setChange(next);
                setValue(next.value);
              }}
            />
          </form>
        </div>
        <fieldset className="controls" aria-label="Options">
          {select('picker', 'picker', ['by device', 'calendar', 'wheels', 'none'])}
          {select('language', 'language', ['auto', 'en-US', 'pt-BR', 'es-ES'])}
          {select('display', 'shown in', zones)}
          {select('output', 'delivered in', zones)}
          {select('step', 'minutes step', ['1', '5', '15', '30'])}
          <label>
            showZone
            <input
              type="checkbox"
              checked={set.showZone}
              onChange={(event) => setSet({ ...set, showZone: event.target.checked })}
            />
          </label>
        </fieldset>
      </div>
      <div className="results">
        <div className="wide">
          <span className="caption">Code</span>
          <Code>{`<DateTimeInput\n  ${code.join('\n  ')}\n/>`}</Code>
        </div>
        <div className="wide">
          <span className="caption">Received by the application after a change</span>
          <pre>
            {change
              ? JSON.stringify(
                  {
                    value: change.value,
                    reason: change.reason,
                    zone: change.zone,
                    ambiguous: change.ambiguous,
                  },
                  null,
                  2,
                )
              : 'Change the field above'}
          </pre>
        </div>
      </div>
    </>
  );
}

const zoneRows = [
  ['UTC (default)', 'outputZone="UTC"', '2026-12-24T17:30:00Z'],
  ['Local, with offset', 'outputZone="local"', '2026-12-24T14:30:00-03:00'],
  [
    'Local, without offset',
    'outputFormat={aspNetDateTime} outputZone="local"',
    '2026-12-24T14:30:00',
  ],
  ['A named zone', 'outputZone="Asia/Tokyo"', '2026-12-25T02:30:00+09:00'],
];

const optionRows = [
  ['displayZone', 'local', 'Zone of what is shown and typed'],
  ['outputZone', 'UTC', 'Zone of what is delivered'],
  ['valueZone', 'UTC', 'Zone of a value that has no offset'],
  ['format', 'of the region', 'Such as dd/MM/yyyy HH:mm or MM/dd/yyyy hh:mm a'],
  ['step', '1', 'Minutes between allowed times'],
  ['repeatedTime', 'first', 'Which one, when the clock shows a time twice'],
  ['showZone', 'false', 'Shows the name of the zone next to the field'],
  ['min, max', 'none', 'A moment, or a date that includes the whole day'],
];

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="card table">
      <table className="doc">
        <thead>
          <tr>
            {head.map((title) => (
              <th key={title}>{title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, column) => (
                <td key={column} data-label={head[column]}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DateTimeInputPage() {
  return (
    <>
      <div className="hero">
        <h1>Date Time Input</h1>
        <p>A date with a time, such as an appointment, kept in UTC and shown in local time.</p>
      </div>
      <section id="playground" aria-label="Playground">
        <Demo />
      </section>
      <section id="zones">
        <h2>UTC or local time</h2>
        <p>
          For 24 December 2026, 14:30 in Sao Paulo. Everything else is as in the Date Input:
          pickers, extras, formats, languages, events and styles.
        </p>
        <Table head={['To receive', 'Options', 'Value']} rows={zoneRows} />
      </section>
      <section id="options">
        <h2>Options</h2>
        <Table head={['Option', 'Default', 'What it does']} rows={optionRows} />
      </section>
    </>
  );
}
