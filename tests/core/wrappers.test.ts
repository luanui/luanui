// The components that only hand their options to a controller. Each event of the controller must
// reach the application, and be harmless without a listener. Behavior is tested on the controllers.
import { createElement, type FunctionComponent } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { describe, expect, test, vi } from 'vitest';
import { updateAttachmentInput } from '../../output/react/src/attachment-input/attachment-field';
import AttachmentInput from '../../output/react/src/attachment-input/attachment-input';
import DataTable from '../../output/react/src/data-table/data-table';
import { updateDataTable } from '../../output/react/src/data-table/table';
import { updateMaskedInput } from '../../output/react/src/masked-input/masked-field';
import MaskedInput from '../../output/react/src/masked-input/masked-input';
import { updateNumberInput } from '../../output/react/src/number-input/number-field';
import NumberInput from '../../output/react/src/number-input/number-input';
import Schedule from '../../output/react/src/schedule/schedule';
import { updateSchedule } from '../../output/react/src/schedule/schedule-view';
import { updateSignatureInput } from '../../output/react/src/signature-input/signature-field';
import SignatureInput from '../../output/react/src/signature-input/signature-input';
import { updateTimeRange } from '../../output/react/src/time-range/range-field';
import TimeRange from '../../output/react/src/time-range/time-range';

const controller = vi.hoisted(() => (name: string) => ({
  [`mount${name}`]: vi.fn(),
  [`update${name}`]: vi.fn(),
  [`unmount${name}`]: vi.fn(),
}));
vi.mock('../../output/react/src/attachment-input/attachment-field', () =>
  controller('AttachmentInput'),
);
vi.mock('../../output/react/src/data-table/table', () => controller('DataTable'));
vi.mock('../../output/react/src/masked-input/masked-field', () => controller('MaskedInput'));
vi.mock('../../output/react/src/number-input/number-field', () => controller('NumberInput'));
vi.mock('../../output/react/src/schedule/schedule-view', () => controller('Schedule'));
vi.mock('../../output/react/src/signature-input/signature-field', () =>
  controller('SignatureInput'),
);
vi.mock('../../output/react/src/time-range/range-field', () => controller('TimeRange'));

type Events = Record<string, (given?: unknown) => void>;

const components: [string, unknown, unknown][] = [
  ['Attachment Input', AttachmentInput, updateAttachmentInput],
  ['Data Table', DataTable, updateDataTable],
  ['Masked Input', MaskedInput, updateMaskedInput],
  ['Number Input', NumberInput, updateNumberInput],
  ['Schedule', Schedule, updateSchedule],
  ['Signature Input', SignatureInput, updateSignatureInput],
  ['Time Range', TimeRange, updateTimeRange],
];

describe.each(components)('the events of the %s', (_name, component, update) => {
  test('reach the application, and need no listener', async () => {
    const root = createRoot(document.createElement('div'));
    const calls = vi.mocked(update as (link: unknown, config: Events) => void).mock.calls;
    const given = async (props: object) => {
      calls.length = 0;
      flushSync(() => root.render(createElement(component as FunctionComponent, props)));
      await vi.waitFor(() => expect(calls.length).toBeGreaterThan(0));
      return calls.at(-1)![1];
    };

    const silent = await given({});
    const names = Object.keys(silent).filter((key) => /^on[A-Z]/.test(key));
    expect(names).toContain('onError');
    for (const name of names) silent[name]({});

    const listeners = Object.fromEntries(names.map((name) => [name, vi.fn()]));
    const heard = await given(listeners);
    for (const name of names) {
      const said = {};
      heard[name](said);
      expect(listeners[name]).toHaveBeenCalledTimes(1);
      const [received] = listeners[name].mock.lastCall!;
      // Some events tell nothing besides that they happened.
      if (received !== undefined) expect(received).toBe(said);
    }
    root.unmount();
  });
});

describe.each([
  ['Attachment Input', AttachmentInput],
  ['Masked Input', MaskedInput],
  ['Number Input', NumberInput],
] as [string, FunctionComponent<object>][])('the field of the %s', (_name, component) => {
  test('is given to the application and focused when asked', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const fieldRef = vi.fn();
    flushSync(() => root.render(createElement(component, { autoFocus: true, fieldRef })));
    await vi.waitFor(() => expect(fieldRef).toHaveBeenCalled());
    const field = host.querySelector('input');
    expect(fieldRef).toHaveBeenLastCalledWith(field);
    await vi.waitFor(() => expect(document.activeElement).toBe(field));
    root.unmount();
    expect(fieldRef).toHaveBeenLastCalledWith(null);
    host.remove();
  });
});
