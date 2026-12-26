/** @jsxImportSource react */
import { type FormEvent, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  aspNetDateTime,
  aspNetDateTimeOffset,
  aspNetJson,
  arrowKeys,
  calendar,
  clearButton,
  dayShortcuts,
  DateInput,
  type DateInputChange,
  dateParts,
  displayStyle,
  dotNetTicks,
  jsDate,
  timestamp,
  wheels,
} from '../output/react/src/index';
import '../src/styles/theme.css';
import '../src/styles/date-input.css';
import '../src/styles/picker.css';
import '../src/styles/calendar.css';
import '../src/styles/wheels.css';

const formats = ['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd', 'dd.MM.yyyy', 'dd/MM/yy'];
const century = (year: number) => (year > 30 ? 1900 : 2000) + year;

const outputs = {
  iso: undefined,
  jsDate,
  timestamp,
  aspNetDateTime,
  aspNetDateTimeOffset,
  aspNetJson,
  dotNetTicks,
  dateParts,
  custom: {
    read: () => null,
    write: ({ day, month }: { day: number; month: number }) => `day ${day} of month ${month}`,
  },
};
const pickers = {
  calendar: calendar(),
  'two months': calendar({ months: 2 }),
  wheels: wheels(),
  none: undefined,
};
const displays = { typing: undefined, medium: displayStyle('medium'), full: displayStyle('full') };

function Playground() {
  const [output, setOutput] = useState<keyof typeof outputs>('iso');
  const [picker, setPicker] = useState<keyof typeof pickers>('calendar');
  const [display, setDisplay] = useState<keyof typeof displays>('typing');
  const [theme, setTheme] = useState('system');
  const [change, setChange] = useState<DateInputChange>({ value: null, reason: null, text: '' });
  const [format, setFormat] = useState(formats[0]);
  const [max, setMax] = useState('');
  const [flags, setFlags] = useState({ required: true, disabled: false, readOnly: false });
  const [sent, setSent] = useState('');
  const [extras, setExtras] = useState({
    clear: true,
    arrows: true,
    shortcuts: true,
  });
  const fieldElement = useRef<HTMLInputElement | null>(null);
  const [language, setLanguage] = useState('auto');
  const footer = extras.shortcuts ? dayShortcuts([0, 7, 15, 30]) : undefined;
  const chosenPicker = {
    calendar: calendar({ renderFooter: footer }),
    'two months': calendar({ months: 2, renderFooter: footer }),
    wheels: wheels(),
    none: undefined,
  }[picker];
  const [log, setLog] = useState<string[]>([]);
  const note = (line: string) => setLog((lines) => [line, ...lines].slice(0, 8));
  const [styles, setStyles] = useState({
    rootClass: '',
    rootStyle: '',
    fieldClass: '',
    fieldStyle: '',
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSent(String(new FormData(event.currentTarget).get('birth')));
  };

  return (
    <>
      <h1>Date Input</h1>
      <form onSubmit={submit}>
        <label htmlFor="birth">Date of birth</label>
        <DateInput
          inputId="birth"
          name="birth"
          value={change.value}
          format={format}
          max={max || undefined}
          resolveYear={century}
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
          {...flags}
          {...styles}
          outputFormat={outputs[output]}
          outputZone="local"
          picker={chosenPicker}
          addons={[
            ...(extras.clear ? [clearButton()] : []),
            ...(extras.arrows ? [arrowKeys()] : []),
          ]}
          locale={language === 'auto' ? undefined : language}
          fieldRef={(element) => {
            fieldElement.current = element;
          }}
          displayFormat={displays[display]}
        />
        <button type="button" onClick={() => fieldElement.current?.focus()}>
          Focus the field
        </button>
        <button>Submit</button> <button type="reset">Reset</button>
        <button
          type="button"
          onClick={() => setChange({ value: '2000-02-29', reason: null, text: '' })}
        >
          Set 2000-02-29
        </button>
      </form>
      <pre>{JSON.stringify({ ...change, sent }, null, 2)}</pre>
      <pre aria-label="Events">{log.join('\n') || 'No events yet'}</pre>
      <fieldset>
        <legend>Options</legend>
        <label>
          language{' '}
          <select value={language} onChange={(event) => setLanguage(event.target.value)}>
            {['auto', 'pt-BR', 'en-US', 'es-ES'].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        {(Object.keys(extras) as (keyof typeof extras)[]).map((name) => (
          <label key={name}>
            <input
              type="checkbox"
              checked={extras[name]}
              onChange={(event) => setExtras({ ...extras, [name]: event.target.checked })}
            />{' '}
            {name}
          </label>
        ))}
        {(
          [
            ['output', outputs, output, setOutput],
            ['picker', pickers, picker, setPicker],
            ['display', displays, display, setDisplay],
            ['theme', { system: 0, light: 0, dark: 0 }, theme, setTheme],
          ] as const
        ).map(([label, list, current, change]) => (
          <label key={label}>
            {label}{' '}
            <select
              value={current}
              onChange={(event) => {
                change(event.target.value as never);
                if (label === 'theme') document.body.dataset.luTheme = event.target.value;
                if (label === 'output') setChange({ value: null, reason: null, text: '' });
              }}
            >
              {Object.keys(list).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        ))}
        <label>
          format{' '}
          <select value={format} onChange={(event) => setFormat(event.target.value)}>
            {formats.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          max{' '}
          <input
            value={max}
            placeholder="yyyy-MM-dd"
            onChange={(event) => setMax(event.target.value)}
          />
        </label>
        {(Object.keys(flags) as (keyof typeof flags)[]).map((name) => (
          <label key={name}>
            <input
              type="checkbox"
              checked={flags[name]}
              onChange={(event) => setFlags({ ...flags, [name]: event.target.checked })}
            />{' '}
            {name}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Style</legend>
        {(Object.keys(styles) as (keyof typeof styles)[]).map((name) => (
          <label key={name}>
            {name}{' '}
            <input
              size={50}
              value={styles[name]}
              onChange={(event) => setStyles({ ...styles, [name]: event.target.value })}
            />
          </label>
        ))}
      </fieldset>
    </>
  );
}

createRoot(document.getElementById('app')!).render(<Playground />);
