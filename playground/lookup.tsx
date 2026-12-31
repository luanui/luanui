/** @jsxImportSource react */
import { useMemo } from 'react';
import { Lookup, subSearch, type SearchPlace } from '../packages/react/src/index';
import { common, ComponentPage, Demo, languages, sectionsOf, singleOptions, useDemo } from './kit';
import { card } from './samples';
import { cities, failing, findCustomers, searchCustomers } from './server';

export const lookupSections = sectionsOf('Sub-search and buttons', [], false);

const products = [
  { id: 'desk', name: 'Standing desk', details: '140 × 70 cm', group: 'Furniture' },
  { id: 'chair', name: 'Office chair', details: 'Black', group: 'Furniture' },
  { id: 'screen', name: 'Monitor', details: '27 inches', group: 'Electronics' },
  { id: 'keys', name: 'Keyboard', details: 'Wireless', group: 'Electronics' },
  { id: 'book', name: 'Notebook', details: 'A5, dotted', group: 'Stationery' },
  {
    id: 'pen',
    name: 'Gel pen',
    details: 'Out of stock',
    group: 'Stationery',
    disabled: true,
  },
];

const initial = {
  ...common,
  data: 'server, 100,000 customers',
  mode: 'select',
  'sub-search': 'modal',
  searchButton: true,
  templates: true,
  deliver: 'id',
  keepDetails: true,
  allowCreate: false,
  buttons: false,
};

const citySelect = () => {
  const select = document.createElement('select');
  select.add(new Option('All', ''));
  for (const city of cities) select.add(new Option(city));
  return select;
};
const yearInput = () =>
  Object.assign(document.createElement('input'), { type: 'number', placeholder: '2020' });

/** The sub-search of the customers, with two filters. */
export const customerSearch = (place: SearchPlace) =>
  subSearch({
    place,
    title: 'Find a customer',
    filters: [
      { name: 'city', label: 'City', input: citySelect },
      { name: 'year', label: 'Customer since (year)', input: yearInput },
    ],
  });

function Playground() {
  const demo = useDemo(initial);
  const { set } = demo;
  const remote = set.data.startsWith('server');
  const place = set['sub-search'];
  const finder = useMemo(
    () => (place === 'off' ? undefined : customerSearch(place as SearchPlace)),
    [place],
  );
  const actions = useMemo(
    () =>
      set.buttons
        ? [
            {
              label: 'New',
              run: ({ text, choose }: { text: string; choose(record: object): void }) =>
                choose({ id: Date.now(), name: text || 'New record', details: 'Just added' }),
            },
          ]
        : undefined,
    [set.buttons],
  );

  return (
    <Demo
      demo={demo}
      component="Lookup"
      label={remote ? 'Customer' : 'Product'}
      id="record"
      code={[
        remote ? 'search={searchCustomers}' : 'options={products}',
        remote && 'find={findCustomers}',
        set.mode !== 'select' && `mode="${set.mode}"`,
        set.deliver !== 'id' && 'deliver="record"',
        set.keepDetails && 'keepDetails',
        set.templates && 'renderOption={(record) => <Card record={record} />}',
        set.templates && 'renderSelected={(record) => <Card record={record} />}',
        set.allowCreate && 'allowCreate',
        remote && place !== 'off' && `subSearch={subSearch({ place: '${place}', filters })}`,
        !set.searchButton && 'searchButton={false}',
        set.buttons && 'actions={[{ label: "New", run }]}',
        set.language !== 'auto' && `locale="${set.language}"`,
        set.size !== 'medium' && `size="${set.size}"`,
        set.required && 'required',
        set.disabled && 'disabled',
        set.readOnly && 'readOnly',
      ]}
      controls={
        <>
          {demo.select('data', ['server, 100,000 customers', 'list of products'])}
          {demo.select('mode', ['select', 'lookup'])}
          {demo.select('sub-search', ['off', 'modal', 'side', 'list', 'full'])}
          {demo.check('searchButton')}
          {demo.select('deliver', ['id', 'record'])}
          {demo.check('templates')}
          {demo.check('keepDetails')}
          {demo.check('allowCreate')}
          {demo.check('buttons')}
          {demo.select('language', languages)}
          {demo.select('size', ['small', 'medium', 'large'])}
          {demo.check('required')}
          {demo.check('disabled')}
          {demo.check('readOnly')}
          <button type="button" className="button" onClick={() => (failing.next = true)}>
            Fail the next search
          </button>
        </>
      }
    >
      <Lookup
        key={`${set.data} ${set.deliver}`}
        inputId="record"
        name="record"
        options={remote ? undefined : products}
        search={remote ? searchCustomers : undefined}
        find={remote ? findCustomers : undefined}
        mode={set.mode as 'select'}
        deliver={set.deliver as 'id'}
        keepDetails={set.keepDetails}
        allowCreate={set.allowCreate}
        onCreate={({ text, choose }) => choose({ id: Date.now(), name: text, details: 'New' })}
        subSearch={remote ? finder : undefined}
        fieldRef={demo.props.fieldRef}
        searchButton={set.searchButton}
        {...(set.templates && {
          renderOption: (record) => card(record),
          renderSelected: (record) => card(record, false),
          renderGroup: (name) => <em>{name}</em>,
          renderEmpty: ({ text }) => (
            <span>
              🔍 Nothing for <strong>{text}</strong>
            </span>
          ),
        })}
        actions={actions}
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
  ['`options`', 'none', 'A list you already have: records, texts or numbers.'],
  ['`search`', 'none', 'Function that searches your server, one part at a time.'],
  ['`find`', 'none', 'Function that gives the record of a saved identifier.'],
  ['`value`', 'none', 'The identifier or the record.'],
  ['`fields`', '`id`, `name`…', 'Where the identifier, name, details, group and state are.'],
  ['`deliver`', '`id`', '`record` gives the whole record.'],
  ['`mode`', '`select`', '`lookup` searches as the person types in the field.'],
  ['`minChars`', '1 or 2', 'Characters needed: 1 for a list, 2 for a server.'],
  ['`delay`', '0 or 250', 'Milliseconds of pause before searching.'],
  ['`pageSize`', '`20`', 'Records of each part.'],
  ['`showInitial`', 'see text', 'Shows records before typing: in `select` and for lists.'],
  ['`match`', 'built in', 'Your own rule to search a list.'],
  ['`renderOption`', 'none', 'Template of each item: any content, images too.'],
  ['`renderSelected`', 'none', 'Template of the chosen record, shown over the field.'],
  ['`renderGroup`, `renderEmpty`', 'none', 'Templates of a group title and of nothing found.'],
  ['`renderList`', 'none', 'Replaces the whole list, with elements.'],
  ['`keepDetails`', '`false`', 'Keeps the details under the field.'],
  ['`allowCreate`', '`false`', 'Offers to add what was not found.'],
  ['`dependsOn`', 'none', 'When it changes, the record is checked again.'],
  ['`fullScreen`', '`true`', 'The search takes the screen of a phone.'],
  ['`subSearch`', 'none', 'A larger search, made by `subSearch()`.'],
  ['`searchButton`', '`true`', 'The magnifying glass of the sub-search.'],
  ['`actions`', 'none', 'Your own buttons, which may be hidden or disabled by the choice.'],
  ['`texts`', 'built in', 'Replaces the texts.'],
  ...singleOptions.filter(([name]) => !name.includes('messages')),
];

export const chooserEvents = [
  ['`onSearch`, `onResults`', 'A search started, and a part of the results arrived.'],
  ['`onSearchOpen`, `onSearchClose`', 'The sub-search. `preventDefault()` stops it.'],
  ['`onFilterChange`', 'The filters of the sub-search changed.'],
];

export const chooserExtras = [
  ['`subSearch({ place })`', '`modal`, `side`, `list` or `full`.'],
  ['`subSearch({ filters })`', 'Any input as a filter. Its value goes to your search.'],
  ['`subSearch({ steps })`', 'One choice limits the next, such as country and city.'],
  ['`subSearch({ areas, content })`', 'Replaces one area, or everything.'],
  ['`actions={[{ label, run }]}`', 'A button beside the input, in the list or in the sub-search.'],
];

export const chooserKeys = [
  ['↓, ↑, Page Down, Page Up, Home, End', 'Opens and moves through the options.'],
  ['Enter', 'Chooses. With the list closed, sends the form in the `lookup` mode.'],
  ['Esc', 'Closes and keeps what there was.'],
  ['F4', 'Opens the sub-search.'],
];

export function LookupPage() {
  return (
    <ComponentPage
      title="Lookup"
      about="A select with search, for one record of a long list or of your database."
      demo={<Playground />}
      usage={{
        component: 'Lookup',
        tag: 'lu-lookup',
        example: 'CustomerField',
        styles: ['lookup'],
        extra: { option: 'options', code: "['Recife', 'Belém']", uses: 'subSearch' },
        type: 'string',
      }}
      options={options}
      events={[
        ['`onCreate`', 'The person asked to add what was typed. Give the record to `choose`.'],
        ...chooserEvents,
      ]}
      extras={{ title: 'Sub-search and buttons', rows: chooserExtras }}
      texts="`texts`"
      keys={[...chooserKeys, ['Delete', 'Clears an optional select.']]}
    />
  );
}
