/** @jsxImportSource react */
import { useMemo } from 'react';
import { clearButton, NumberInput } from '../packages/react/src/index';
import { common, ComponentPage, Demo, sectionsOf, singleOptions, useDemo } from './kit';

export const numberInputSections = sectionsOf('Extras', [], false);

const initial = {
  ...common,
  language: 'pt-BR',
  kind: 'price',
  negative: false,
  thousands: false,
  fromSmallest: false,
};

const kinds = {
  price: { currency: 'BRL' },
  weight: { unit: 'kg', decimals: 1, step: '0.5' },
  plain: {},
};

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  const kind = kinds[set.kind as keyof typeof kinds];
  const addons = useMemo(() => (set.clear ? [clearButton()] : []), [set.clear]);

  return (
    <Demo
      demo={demo}
      component="NumberInput"
      label="Number"
      id="number"
      code={[
        set.kind === 'weight' && 'unit="kg"\n  decimals={1}\n  step="0.5"',
        set.kind === 'price' && 'currency="BRL"',
        set.negative && 'negative',
        set.thousands && 'thousands',
        set.fromSmallest && 'fromSmallest',
        set.language !== 'auto' && `locale="${set.language}"`,
        set.clear && 'addons={[clearButton()]}',
        set.required && 'required',
        set.disabled && 'disabled',
        set.readOnly && 'readOnly',
      ]}
      controls={
        <>
          {demo.select('kind', Object.keys(kinds))}
          {demo.check('negative')}
          {demo.check('thousands')}
          {demo.check('fromSmallest')}
          {demo.select('language', ['auto', 'en-US', 'pt-BR', 'es-ES'])}
          {demo.select('size', ['small', 'medium', 'large'])}
          {demo.check('clear')}
          {demo.check('required')}
          {demo.check('disabled')}
          {demo.check('readOnly')}
        </>
      }
    >
      <NumberInput
        key={`${set.kind}-${set.fromSmallest}`}
        inputId="number"
        name="number"
        {...kind}
        negative={set.negative}
        thousands={set.thousands || undefined}
        fromSmallest={set.fromSmallest}
        addons={addons}
        locale={demo.props.locale}
        size={demo.props.size}
        required={set.required}
        disabled={set.disabled}
        readOnly={set.readOnly}
        fieldRef={demo.props.fieldRef}
        onValueChange={(change) =>
          demo.receive(change, { value: change.value, reason: change.reason })
        }
        onChange={demo.props.onChange}
        onFocus={demo.props.onFocus}
        onBlur={demo.props.onBlur}
        onError={demo.props.onError}
      />
    </Demo>
  );
}

const options = [
  ['`value`', 'none', 'Decimal text such as `1234.56`, or a number.'],
  ['`deliver`', '`text`', '`number` gives a number, which may round very long values.'],
  [
    '`decimals`',
    'by currency, or any',
    'How many decimal places are accepted. Nothing is rounded.',
  ],
  ['`negative`', '`false`', 'Accepts a minus sign.'],
  ['`min`, `max`', 'none', 'Limits.'],
  ['`unit`, `currency`', 'none', 'Shown beside the field, apart from what is typed.'],
  ['`thousands`', 'by currency', 'Writes the separators of thousands.'],
  ['`step`', 'none', 'With it, the arrows add and subtract.'],
  ['`fromSmallest`', '`false`', 'Digits enter from the smallest place, as in a payment terminal.'],
  ...singleOptions,
];

export function NumberInputPage() {
  return (
    <ComponentPage
      title="Number Input"
      about="An exact decimal number, such as a price or a quantity."
      demo={<Playground />}
      usage={{
        component: 'NumberInput',
        tag: 'lu-number-input',
        example: 'PriceField',
        styles: ['date-input', 'number-input'],
        extra: { option: 'currency', code: "'BRL'" },
      }}
      opens={false}
      options={options}
      extras={{ title: 'Extras', rows: [['`clearButton()`', 'A button that empties the field.']] }}
      texts="`messages`"
      keys={[
        ['↑, ↓', 'Adds or subtracts `step`, when there is one.'],
        ['Enter', 'Finishes the value.'],
      ]}
    />
  );
}
