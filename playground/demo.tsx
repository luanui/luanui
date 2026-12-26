/** @jsxImportSource react */
import { type FormEvent, useMemo, useRef, useState } from 'react';
import {
  arrowKeys,
  byDevice,
  aspNetDateTime,
  aspNetDateTimeOffset,
  aspNetJson,
  calendar,
  clearButton,
  dateParts,
  DateInput,
  type DateInputChange,
  dayShortcuts,
  displayStyle,
  dotNetTicks,
  jsDate,
  timestamp,
  wheels,
} from '../output/react/src/index';
import { Code } from './code';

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
const languages = ['auto', 'en-US', 'pt-BR', 'es-ES'];
const displays = ['typing', 'medium', 'full'] as const;
const sizes = ['small', 'medium', 'large'] as const;
const century = (year: number) => (year > 30 ? 1900 : 2000) + year;
const empty: DateInputChange = { value: null, reason: null, text: '' };

const initial = {
  picker: 'by device',
  language: 'auto',
  output: 'ISO text',
  display: 'typing',
  size: 'medium',
  min: '',
  max: '',
  clear: true,
  arrows: true,
  shortcuts: true,
  required: false,
  disabled: false,
  readOnly: false,
};
type Settings = typeof initial;

/** The code that gives what is on screen. */
function snippet(set: Settings): string {
  const lines: string[] = [];
  if (set.language !== 'auto') lines.push(`locale="${set.language}"`);
  if (set.output !== 'ISO text') lines.push(`outputFormat={${set.output}}`);
  if (set.display !== 'typing') lines.push(`displayFormat={displayStyle('${set.display}')}`);
  if (set.size !== 'medium') lines.push(`size="${set.size}"`);
  if (set.min) lines.push(`min="${set.min}"`);
  if (set.max) lines.push(`max="${set.max}"`);
  const footer = set.shortcuts ? 'renderFooter: dayShortcuts([0, 7, 15, 30])' : '';
  if (set.picker === 'by device') {
    lines.push(`picker={byDevice(wheels(), calendar(${footer ? `{ ${footer} }` : ''}))}`);
  } else if (set.picker === 'wheels') lines.push('picker={wheels()}');
  else if (set.picker !== 'none') {
    const options = [set.picker === 'two months' ? 'months: 2' : '', footer].filter(Boolean);
    lines.push(`picker={calendar(${options.length ? `{ ${options.join(', ')} }` : ''})}`);
  }
  const addons = [set.clear && 'clearButton()', set.arrows && 'arrowKeys()'].filter(Boolean);
  if (addons.length) lines.push(`addons={[${addons.join(', ')}]}`);
  for (const flag of ['required', 'disabled', 'readOnly'] as const) if (set[flag]) lines.push(flag);
  lines.push('onChange={({ value }) => save(value)}');
  return `<DateInput\n  ${lines.join('\n  ')}\n/>`;
}

export function Demo() {
  const [set, setSet] = useState(initial);
  const [change, setChange] = useState(empty);
  const [log, setLog] = useState<string[]>([]);
  const [sent, setSent] = useState<string | null>(null);
  const field = useRef<HTMLInputElement | null>(null);
  const update = (next: Partial<Settings>) => setSet({ ...set, ...next });
  const note = (line: string) => setLog((lines) => [line, ...lines].slice(0, 6));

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
  const display = useMemo(
    () => (set.display === 'typing' ? undefined : displayStyle(set.display as 'medium')),
    [set.display],
  );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSent(String(new FormData(event.currentTarget).get('date')));
  };

  const select = (name: keyof Settings, list: readonly string[]) => (
    <label>
      {name}
      <select
        value={String(set[name])}
        onChange={(event) => {
          update({ [name]: event.target.value });
          // The value on screen is in the previous format.
          if (name === 'output') setChange(empty);
        }}
      >
        {list.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
  const check = (name: keyof Settings) => (
    <label>
      {name}
      <input
        type="checkbox"
        checked={Boolean(set[name])}
        onChange={(event) => update({ [name]: event.target.checked })}
      />
    </label>
  );

  return (
    <>
      <div className="card demo">
        <div className="stage">
          <form onSubmit={submit}>
            <label htmlFor="date">Appointment date</label>
            <DateInput
              inputId="date"
              name="date"
              value={change.value}
              size={set.size as 'medium'}
              min={set.min || undefined}
              max={set.max || undefined}
              required={set.required}
              disabled={set.disabled}
              readOnly={set.readOnly}
              resolveYear={century}
              outputFormat={outputs[set.output as keyof typeof outputs]}
              outputZone="local"
              displayFormat={display}
              locale={set.language === 'auto' ? undefined : set.language}
              picker={picker}
              addons={addons}
              fieldRef={(element) => {
                field.current = element;
              }}
              onValueChange={(next) => {
                setChange(next);
                note(`onValueChange ${JSON.stringify(next.value)}`);
              }}
              onChange={(next) => note(`onChange ${JSON.stringify(next.value)}`)}
              onFocus={() => note('onFocus')}
              onBlur={() => note('onBlur')}
              onOpen={() => note('onOpen')}
              onClose={() => note('onClose')}
              onError={(error) => note(`onError ${error}`)}
            />
            <div className="actions">
              <button className="button primary">Submit</button>
              <button type="reset" className="button">
                Reset
              </button>
              <button type="button" className="button" onClick={() => field.current?.focus()}>
                Focus
              </button>
            </div>
          </form>
        </div>
        <fieldset className="controls" aria-label="Options">
          {select('picker', pickers)}
          {select('language', languages)}
          {select('output', Object.keys(outputs))}
          {select('display', displays)}
          {select('size', sizes)}
          {(['min', 'max'] as const).map((name) => (
            <label key={name}>
              {name}
              <input
                type="date"
                value={set[name]}
                onChange={(event) => update({ [name]: event.target.value })}
              />
            </label>
          ))}
          {check('clear')}
          {check('arrows')}
          {check('shortcuts')}
          {check('required')}
          {check('disabled')}
          {check('readOnly')}
        </fieldset>
      </div>
      <div className="results">
        <div className="wide">
          <span className="caption">Code</span>
          <Code>{snippet(set)}</Code>
        </div>
        <div>
          <span className="caption">Value received by the application</span>
          <pre>
            {JSON.stringify(
              { value: change.value, reason: change.reason, ...(sent !== null && { form: sent }) },
              null,
              2,
            )}
          </pre>
        </div>
        <div>
          <span className="caption">Events, newest first</span>
          <pre aria-label="Events">{log.join('\n') || 'Use the input above'}</pre>
        </div>
      </div>
    </>
  );
}
