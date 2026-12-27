/** @jsxImportSource react */
import { useMemo } from 'react';
import { subSearch, TagInput, type SearchPlace } from '../packages/react/src/index';
import { common, commonOptions, ComponentPage, Demo, languages, sectionsOf, useDemo } from './kit';
import { chooserEvents, chooserExtras, chooserKeys } from './lookup';
import { card, chip } from './samples';

export const tagInputSections = sectionsOf('Sub-search and buttons', [], false);

const allergies = [
  { id: 1, name: 'Penicillin', details: 'Antibiotic' },
  { id: 2, name: 'Dipyrone', details: 'Analgesic' },
  { id: 3, name: 'Ibuprofen', details: 'Anti-inflammatory' },
  { id: 4, name: 'Latex', details: 'Material' },
  { id: 5, name: 'Iodine', details: 'Contrast' },
  { id: 6, name: 'Lactose', details: 'Food' },
  { id: 7, name: 'Peanut', details: 'Food' },
  { id: 8, name: 'Dust mite', details: 'Environment' },
];

const initial = {
  ...common,
  mode: 'lookup',
  allow: 'both',
  max: '',
  maxVisible: '',
  'sub-search': 'modal',
  searchButton: true,
  templates: true,
};

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  const place = set['sub-search'];
  const finder = useMemo(
    () => (place === 'off' ? undefined : subSearch({ place: place as SearchPlace })),
    [place],
  );

  return (
    <Demo
      demo={demo}
      component="TagInput"
      label="Allergies"
      id="allergies"
      code={[
        'options={allergies}',
        set.mode !== 'lookup' && `mode="${set.mode}"`,
        set.allow !== 'records' && `allow="${set.allow}"`,
        set.templates && 'renderTag={(record) => <Chip record={record} />}',
        set.max && `max={${set.max}}`,
        set.maxVisible && `maxVisible={${set.maxVisible}}`,
        place !== 'off' && `subSearch={subSearch({ place: '${place}' })}`,
        !set.searchButton && 'searchButton={false}',
        set.language !== 'auto' && `locale="${set.language}"`,
        set.size !== 'medium' && `size="${set.size}"`,
        set.required && 'required',
        set.disabled && 'disabled',
        set.readOnly && 'readOnly',
      ]}
      controls={
        <>
          {demo.select('mode', ['lookup', 'select'])}
          {demo.select('allow', ['records', 'words', 'both'])}
          {demo.select('sub-search', ['off', 'modal', 'side', 'list', 'full'])}
          {demo.check('searchButton')}
          {demo.check('templates')}
          {demo.input('max', 'number')}
          {demo.input('maxVisible', 'number')}
          {demo.select('language', languages)}
          {demo.select('size', ['small', 'medium', 'large'])}
          {demo.check('required')}
          {demo.check('disabled')}
          {demo.check('readOnly')}
        </>
      }
    >
      <TagInput
        key={set.allow}
        inputId="allergies"
        name="allergy"
        options={allergies}
        mode={set.mode as 'lookup'}
        allow={set.allow as 'both'}
        max={Number(set.max) || undefined}
        maxVisible={Number(set.maxVisible) || undefined}
        subSearch={finder}
        fieldRef={demo.props.fieldRef}
        searchButton={set.searchButton}
        {...(set.templates && {
          renderOption: (record) => card(record),
          renderTag: (record) => chip(record),
        })}
        locale={demo.props.locale}
        size={demo.props.size}
        required={set.required}
        disabled={set.disabled}
        readOnly={set.readOnly}
        onValueChange={(change) =>
          demo.receive(change, { value: change.value, reason: change.reason })
        }
        onChange={demo.props.onChange}
        onFocus={demo.props.onFocus}
        onBlur={demo.props.onBlur}
        onError={demo.props.onError}
        {...demo.opens}
      />
    </Demo>
  );
}

const options = [
  ['`options`, `search`, `find`', 'none', 'Where the records come from, as in the Lookup.'],
  ['`value`', 'none', 'A list of identifiers, records or words.'],
  ['`allow`', '`records`', '`words` or `both` take what is not in the list.'],
  ['`accept`', 'none', 'Function that refuses a new word.'],
  ['`min`, `max`', 'none', 'How many tags.'],
  ['`separators`', '`,`', 'Characters that end a word and split pasted text.'],
  ['`maxVisible`', 'all', 'Tags shown while not in use. The others are counted.'],
  ['`renderTag`', 'none', 'Template of each tag: any content, images too.'],
  [
    '`renderOption`, `renderGroup`, `renderEmpty`',
    'none',
    'Templates of the list, as in the Lookup.',
  ],
  ['`mode`', '`lookup`', '`select` opens a panel, which stays open for more.'],
  ['`subSearch`, `actions`', 'none', 'A larger search, and your own buttons.'],
  ['`searchButton`', '`true`', 'The magnifying glass of the sub-search.'],
  ['`texts`', 'built in', 'Replaces the texts.'],
  ['`name`', 'none', 'Name of each value sent by a form.'],
  ['`inputId`', 'none', 'Id of the field, for its label.'],
  ...commonOptions.filter(([name]) => !name.includes('messages')),
];

export function TagInputPage() {
  return (
    <ComponentPage
      title="Tag Input"
      about="Several records or words, shown as tags, such as the allergies of a patient."
      demo={<Playground />}
      usage={{
        component: 'TagInput',
        tag: 'lu-tag-input',
        example: 'AllergiesField',
        styles: ['lookup', 'tag-input'],
        extra: { option: 'options', code: "['Latex', 'Iodine']", uses: 'subSearch' },
        type: 'string[]',
      }}
      options={options}
      events={[
        ['`onAdd`, `onRemove`', 'A tag was added or removed.'],
        ['`onRefuse`', 'Something was not added: duplicate, too many or refused.'],
        ...chooserEvents,
      ]}
      extras={{ title: 'Sub-search and buttons', rows: chooserExtras }}
      texts="`texts`"
      keys={[
        ...chooserKeys,
        ['Backspace, ← in an empty field', 'Selects the last tag.'],
        ['←, →, Home, End', 'Moves between tags.'],
        ['Delete, Backspace', 'Removes the selected tag.'],
      ]}
    />
  );
}
