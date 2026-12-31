/** @jsxImportSource react */
import { useMemo } from 'react';
import { AttachmentInput, photo, type UploadControl } from '../packages/react/src/index';
import { common, ComponentPage, Demo, sectionsOf, singleOptions, useDemo } from './kit';

export const attachmentInputSections = sectionsOf('Camera and images', [], false);

const initial = { ...common, multiple: true, upload: true, fail: false, photo: true };

const saved = [{ id: 1, name: 'contract.pdf', size: 48_000, type: 'application/pdf' }];

/** A server that takes two seconds, and stops when asked. */
const send = (fail: boolean) => (file: File, control: UploadControl) =>
  new Promise((resolve, reject) => {
    let step = 0;
    const timer = setInterval(() => {
      control.progress(++step / 10);
      if (step < 10) return;
      clearInterval(timer);
      if (fail) reject(new Error('Simulated failure'));
      else resolve({ id: file.name });
    }, 200);
    control.signal.addEventListener('abort', () => clearInterval(timer));
  });

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  const upload = useMemo(() => (set.upload ? send(set.fail) : undefined), [set.upload, set.fail]);
  const images = useMemo(
    () => (set.photo ? photo({ camera: true, removeLocation: true, maxSide: 2000 }) : undefined),
    [set.photo],
  );

  return (
    <Demo
      demo={demo}
      component="AttachmentInput"
      label="Documents"
      id="attachment"
      code={[
        'accept="image/*,.pdf"',
        set.multiple && 'multiple',
        'maxSize={5_000_000}',
        set.upload && 'upload={send}',
        set.photo && 'photo={photo({ camera: true, removeLocation: true, maxSide: 2000 })}',
        set.required && 'required',
        set.disabled && 'disabled',
        set.readOnly && 'readOnly',
      ]}
      controls={
        <>
          {demo.check('multiple')}
          {demo.check('upload')}
          {demo.check('fail')}
          {demo.check('photo')}
          {demo.select('language', ['auto', 'en-US', 'pt-BR', 'es-ES'])}
          {demo.select('size', ['small', 'medium', 'large'])}
          {demo.check('required')}
          {demo.check('disabled')}
          {demo.check('readOnly')}
        </>
      }
    >
      <AttachmentInput
        key={`${set.multiple}-${set.upload}`}
        inputId="attachment"
        name="document"
        value={saved}
        accept="image/*,.pdf"
        maxSize={5_000_000}
        multiple={set.multiple}
        upload={upload}
        photo={images}
        locale={demo.props.locale}
        size={demo.props.size}
        required={set.required}
        disabled={set.disabled}
        readOnly={set.readOnly}
        fieldRef={demo.props.fieldRef}
        onValueChange={(change) =>
          demo.receive(
            { value: change.files.map((file) => file.name) },
            {
              files: change.files.map((file) => `${file.name} (${file.status})`),
              reason: change.reason,
            },
          )
        }
        onFocus={demo.props.onFocus}
        onBlur={demo.props.onBlur}
        onError={demo.props.onError}
      />
    </Demo>
  );
}

const options = [
  ['`value`', 'none', 'The files already saved: `id`, `name` and, when known, size, type and url.'],
  ['`multiple`, `accept`', 'one, any', 'As in the native input.'],
  ['`maxSize`, `maxTotalSize`, `maxFiles`', 'none', 'Limits.'],
  ['`upload`', 'none', 'Function that sends one file, with progress and a signal to cancel.'],
  ['`check`', 'none', 'Looks at the content of a file, and may refuse it.'],
  [
    '`same`, `allowRepeated`',
    'name, size and date',
    'What is a repeated file, and whether it enters.',
  ],
  ['`beforeRemove`', 'none', 'Asked before a file is removed.'],
  ['`photo`', 'none', 'Camera, removal of the place of a photo and reduction of images.'],
  ['`renderItem`, `renderList`', 'built in', 'Content of each file, or the whole list.'],
  ['`texts`', 'built in', 'Replaces the texts.'],
  ...singleOptions.filter(([name]) => !/messages|addons|placeholder|field/.test(name)),
  ['`describedBy`, `fieldRef`', 'none', 'As in the other inputs.'],
];

export function AttachmentInputPage() {
  return (
    <ComponentPage
      title="Attachment Input"
      about="One or more files, chosen, dropped, pasted or photographed."
      demo={<Playground />}
      usage={{
        component: 'AttachmentInput',
        tag: 'lu-attachment-input',
        example: 'DocumentsField',
        styles: ['attachment-input'],
        extra: { option: 'accept', code: "'image/*,.pdf'" },
        type: 'unknown[]',
      }}
      opens={false}
      options={options}
      events={[['`onRefuse`', 'A file was not taken, with the reason.']]}
      extras={{
        title: 'Camera and images',
        rows: [
          ['`photo={photo({ camera, removeLocation, maxSide })}`', 'Only received when used.'],
        ],
      }}
      texts="`texts`"
      keys={[
        ['Enter, Space', 'Opens the chooser of files.'],
        ['Tab', 'Moves between the files and their buttons.'],
        ['Ctrl + V', 'Takes the files of the clipboard.'],
      ]}
    />
  );
}
