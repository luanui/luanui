/** @jsxImportSource react */
import { useState } from 'react';
import { toast, Toaster, type ToasterProps } from '../packages/react/src/index';
import { ComponentPage, sectionsOf } from './kit';

export const toastSections = sectionsOf('Messages', [], false);

const kinds = ['success', 'info', 'warning', 'error'] as const;
const positions = ['top', 'top-start', 'top-end', 'bottom', 'bottom-start', 'bottom-end'];

function Playground() {
  const [position, setPosition] = useState('bottom-end');
  const [limit, setLimit] = useState(3);

  return (
    <div className="card demo">
      <div className="stage">
        <div className="actions">
          {kinds.map((kind) => (
            <button
              key={kind}
              type="button"
              className="button"
              onClick={() => toast[kind](`Appointment saved (${kind})`)}
            >
              {kind}
            </button>
          ))}
          <button
            type="button"
            className="button"
            onClick={() =>
              toast({
                text: 'Appointment removed',
                duration: 8000,
                action: { label: 'Undo', run: () => toast.success('Appointment restored') },
              })
            }
          >
            With an action
          </button>
        </div>
        <Toaster position={position as ToasterProps['position']} limit={limit} />
      </div>
      <fieldset className="controls" aria-label="Options">
        <label>
          position
          <select value={position} onChange={(event) => setPosition(event.target.value)}>
            {positions.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          limit
          <input
            type="number"
            min="1"
            value={limit}
            onChange={(event) => setLimit(Number(event.target.value))}
          />
        </label>
      </fieldset>
    </div>
  );
}

const options = [
  ['`position`', '`bottom-end`', 'Where the messages appear.'],
  ['`limit`', '`3`', 'Messages shown at the same time. The others wait.'],
  ['`duration`', '`5000`', 'Milliseconds. Errors stay until closed.'],
  ['`renderMessage`', 'title and text', 'Content of each message.'],
  ['`locale`, `texts`', 'of the browser', 'Language and texts.'],
  ['`rootClass`', 'none', 'Class of the region.'],
];

const call = `toast.success('Saved');
toast.error('Not saved', { title: 'Appointment' });`;

export function ToastPage() {
  return (
    <ComponentPage
      title="Toast"
      about="Short messages over the screen, shown from anywhere in the application."
      demo={<Playground />}
      usage={{
        component: 'Toaster',
        tag: 'lu-toaster',
        example: 'App',
        styles: ['toaster'],
        extra: { option: 'position', code: "'top'" },
        code: {
          React: `import { toast, Toaster } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/toaster.css';

// Once, to choose the position. Without it, the messages still appear.
<Toaster position="top" />;

${call}`,
          Vue: `import { toast, Toaster } from '@luanui/vue';

// <Toaster position="top" />
${call}`,
          Svelte: `import { toast, Toaster } from '@luanui/svelte';

// <Toaster position="top" />
${call}`,
          Angular: `import { toast, Toaster } from '@luanui/angular';

// imports: [Toaster], template: '<lu-toaster position="top" />'
${call}`,
          'Web Components': `<lu-toaster position="top"></lu-toaster>

<script type="module">
  import { toast } from '@luanui/webcomponent';
  ${call.replaceAll('\n', '\n  ')}
</script>`,
        },
      }}
      opens={false}
      options={options}
      extras={{
        title: 'Messages',
        about: '`toast()` returns `update` and `close`, to follow something that takes time.',
        rows: [
          [
            '`toast(message)`',
            'A text, or `text`, `title`, `kind`, `duration`, `action` and `data`.',
          ],
          ['`toast.success`, `info`, `warning`, `error`', 'A text and the other fields.'],
        ],
      }}
      texts="`texts`"
      keys={[
        ['Tab', 'Reaches the buttons of a message, which stops its time.'],
        ['Escape', 'Closes the message that has the focus.'],
      ]}
    />
  );
}
