/** @jsxImportSource react */
import { useEffect, useRef } from 'react';
import { SignatureInput } from '../packages/react/src/index';
import { common, ComponentPage, Demo, languages, sectionsOf, useDemo } from './kit';

export const signatureInputSections = sectionsOf('Styling', [], false);

// An invented signature, as one saved before.
const saved = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 240"><path fill="none" stroke="#1b1b2b" stroke-width="3" d="M90 150c60-120 90-110 70-30s40 40 70 0 20 60 70 20 40-70 60-20 70 30 150-20"/></svg>',
)}`;

const initial = {
  ...common,
  allowTyping: true,
  lines: false,
  saved: false,
};

/** The image is long, and only its start says something. */
const brief = (value: unknown) => {
  if (typeof value === 'string') return `${value.slice(0, 40)}…`;
  const signature = value as { image: string; lines?: unknown[] } | null;
  return (
    signature && {
      ...signature,
      image: `${signature.image.slice(0, 40)}…`,
      ...(signature.lines && { lines: `${signature.lines.length} lines` }),
    }
  );
};

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  const stage = useRef<HTMLDivElement>(null);

  // What the button of the page focuses: the field the component made.
  useEffect(() => {
    demo.props.fieldRef(stage.current!.querySelector<HTMLInputElement>('input[type="file"]'));
  });

  return (
    <Demo
      demo={demo}
      component="SignatureInput"
      label="Signature"
      id="signature"
      code={[
        set.allowTyping && 'allowTyping',
        set.lines && 'lines',
        set.saved && 'value={savedSignature}',
        set.language !== 'auto' && `locale="${set.language}"`,
        set.size !== 'medium' && `size="${set.size}"`,
        set.required && 'required',
        set.disabled && 'disabled',
        set.readOnly && 'readOnly',
      ]}
      controls={
        <>
          {demo.check('allowTyping')}
          {demo.check('lines')}
          {demo.check('saved')}
          {demo.select('language', languages)}
          {demo.select('size', ['small', 'medium', 'large'])}
          {demo.check('required')}
          {demo.check('disabled')}
          {demo.check('readOnly')}
        </>
      }
    >
      <div ref={stage}>
        <SignatureInput
          key={String(set.saved)}
          inputId="signature"
          name="signature"
          value={set.saved ? saved : undefined}
          allowTyping={set.allowTyping}
          lines={set.lines}
          locale={demo.props.locale}
          size={demo.props.size}
          required={set.required}
          disabled={set.disabled}
          readOnly={set.readOnly}
          onValueChange={(change) =>
            demo.receive(
              { value: brief(change.value) },
              { value: brief(change.value), reason: change.reason },
            )
          }
          onChange={(change) => demo.props.onChange({ value: brief(change.value) })}
          onFocus={demo.props.onFocus}
          onBlur={demo.props.onBlur}
          onError={() => demo.props.onError('The saved image could not be loaded.')}
        />
      </div>
    </Demo>
  );
}

const options = [
  [
    '`value`',
    'none',
    'A saved signature: the value delivered before, or the address of its image.',
  ],
  ['`allowTyping`', '`false`', 'The person may type their name instead of drawing.'],
  ['`lines`', '`false`', 'Also delivers the lines that were drawn.'],
  ['`minLength`', '`60`', 'Length of the lines that makes a signature. A dot is not one.'],
  ['`texts`', 'built in', 'Replaces the texts.'],
  ['`name`', 'none', 'Name of the image sent by a form.'],
  ['`inputId`', 'none', 'Id of the field, for its label.'],
  ['`locale`', 'of the browser', 'Language of the texts.'],
  ['`size`', '`medium`', '`small`, `medium` or `large`.'],
  ['`disabled`, `readOnly`, `required`, `invalid`', '`false`', 'State of the field.'],
  ['`describedBy`', 'none', 'Id of a text that describes it.'],
  ['`rootClass`, `rootStyle`', 'none', 'Styles of the whole component.'],
];

export function SignatureInputPage() {
  return (
    <ComponentPage
      title="Signature Input"
      about="A signature drawn with a finger, a pen or a mouse, such as on a consent form."
      demo={<Playground />}
      usage={{
        component: 'SignatureInput',
        tag: 'lu-signature-input',
        example: 'ConsentSignature',
        styles: ['signature-input'],
        extra: { option: 'allowTyping', code: 'true' },
        type: 'SignatureValue',
      }}
      opens={false}
      options={options}
      extras={{
        title: 'Styling',
        about: 'The area is white in both themes, like paper. These variables change it.',
        rows: [
          ['`--lu-signature-ink`', 'Color of the line, also in the image.'],
          ['`--lu-signature-line-width`', 'Width of the line.'],
          ['`--lu-signature-typed-font`', 'Font of a typed name.'],
          ['`--lu-signature-background`', 'Color of the area.'],
          ['`--lu-signature-width`', 'Largest width.'],
        ],
      }}
      texts="`texts`"
      keys={[
        ['Tab', 'Moves to the name field and the buttons. Drawing needs a pointer.'],
        ['Enter in the name', 'Finishes the value.'],
      ]}
    />
  );
}
