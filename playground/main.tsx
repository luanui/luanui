/** @jsxImportSource react */
import { type FormEvent, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DateInput, type DateInputChange } from '../output/react/src/index';

const formats = ['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd', 'dd.MM.yyyy', 'dd/MM/yy'];
const century = (year: number) => (year > 30 ? 1900 : 2000) + year;

function Playground() {
  const [change, setChange] = useState<DateInputChange>({ value: null, reason: null, text: '' });
  const [format, setFormat] = useState(formats[0]);
  const [max, setMax] = useState('');
  const [flags, setFlags] = useState({ required: true, disabled: false, readOnly: false });
  const [sent, setSent] = useState('');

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
          onValueChange={setChange}
          {...flags}
        />
        <button>Submit</button> <button type="reset">Reset</button>
        <button
          type="button"
          onClick={() => setChange({ value: '2000-02-29', reason: null, text: '' })}
        >
          Set 2000-02-29
        </button>
      </form>
      <pre>{JSON.stringify({ ...change, sent }, null, 2)}</pre>
      <fieldset>
        <legend>Options</legend>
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
    </>
  );
}

createRoot(document.getElementById('app')!).render(<Playground />);
