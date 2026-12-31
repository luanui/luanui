/** @jsxImportSource react */
import { useMemo } from 'react';
import { clearButton, MaskedInput } from '../packages/react/src/index';
import { common, ComponentPage, Demo, sectionsOf, singleOptions, useDemo } from './kit';

export const maskedInputSections = sectionsOf('Extras', [], false);

const shapes = {
  phone: ['(00) 0000-0000', '(00) 00000-0000'],
  'tax number': ['000.000.000-00', '00.000.000/0000-00'],
  plate: ['AAA-0000', 'AAA0A00'],
};

const initial = { ...common, shape: 'phone', deliver: 'raw' };

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  const mask = shapes[set.shape as keyof typeof shapes];
  const addons = useMemo(() => (set.clear ? [clearButton()] : []), [set.clear]);

  return (
    <Demo
      demo={demo}
      component="MaskedInput"
      label="Masked value"
      id="masked"
      code={[
        `mask={${JSON.stringify(mask)}}`,
        set.deliver !== 'raw' && `deliver="${set.deliver}"`,
        set.shape === 'plate' && 'uppercase',
        set.clear && 'addons={[clearButton()]}',
        set.required && 'required',
        set.disabled && 'disabled',
        set.readOnly && 'readOnly',
      ]}
      controls={
        <>
          {demo.select('shape', Object.keys(shapes))}
          {demo.select('deliver', ['raw', 'masked'])}
          {demo.select('language', ['auto', 'en-US', 'pt-BR', 'es-ES'])}
          {demo.select('size', ['small', 'medium', 'large'])}
          {demo.check('clear')}
          {demo.check('required')}
          {demo.check('disabled')}
          {demo.check('readOnly')}
        </>
      }
    >
      <MaskedInput
        key={set.shape}
        inputId="masked"
        name="masked"
        mask={mask}
        uppercase={set.shape === 'plate'}
        deliver={set.deliver as 'raw'}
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
  [
    '`mask`',
    'none',
    '`0` a digit, `A` a letter, `*` either, `\\` before a fixed one. A list for several.',
  ],
  ['`shape`', 'by length', 'Function that chooses the shape of what was typed.'],
  ['`value`', 'none', 'The characters, with or without the fixed ones.'],
  ['`deliver`', '`raw`', '`masked` also gives the fixed characters.'],
  ['`uppercase`', '`false`', 'Writes letters in upper case.'],
  ['`validate`', 'none', 'Your own check of a complete value, such as check digits.'],
  [
    '`displayFormat`',
    'none',
    'Text shown while the field is not focused, also of an incomplete value.',
  ],
  ...singleOptions,
];

export function MaskedInputPage() {
  return (
    <ComponentPage
      title="Masked Input"
      about="Text with a fixed shape, such as a phone number or a plate."
      demo={<Playground />}
      usage={{
        component: 'MaskedInput',
        tag: 'lu-masked-input',
        example: 'PhoneField',
        styles: ['date-input'],
        extra: { option: 'mask', code: "'(00) 00000-0000'" },
      }}
      opens={false}
      options={options}
      extras={{ title: 'Extras', rows: [['`clearButton()`', 'A button that empties the field.']] }}
      texts="`messages`"
      keys={[
        [
          'Backspace, Delete',
          'Removes a character, passing over the fixed ones. It stays when others would be lost, as in a plate.',
        ],
        ['Enter', 'Finishes the value.'],
      ]}
    />
  );
}
