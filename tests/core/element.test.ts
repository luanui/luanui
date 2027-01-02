import { beforeEach, describe, expect, test, vi } from 'vitest';
import { changed, define, each, listen, setAttr } from '../../src/core/element';

const options = ['value', 'readOnly', 'onValueChange'];

class Sample extends HTMLElement {
  props: Record<string, unknown> = {};
  update = vi.fn();
  connectedCallback() {}
  disconnectedCallback() {}
}

describe('what the generated elements share', () => {
  test('a listener added again is heard once, after the others', () => {
    const field = document.createElement('input');
    const heard: string[] = [];
    const own = () => heard.push('own');
    listen(field, 'input', own);
    field.addEventListener('input', () => heard.push('other'));
    listen(field, 'input', own);
    field.dispatchEvent(new Event('input'));
    expect(heard).toEqual(['other', 'own']);
  });

  test('each element of a name is found', () => {
    const root = document.createElement('div');
    root.innerHTML = '<i data-el="a"></i><i data-el="b"></i><i data-el="a"></i>';
    const run = vi.fn();
    each(root, 'a', run);
    expect(run).toHaveBeenCalledTimes(2);
  });

  test('a change of what a hook watches is said once', () => {
    const all = [[1, 2]];
    expect(changed(all, 0, [1, 2])).toBe(false);
    expect(changed(all, 0, [1, 3])).toBe(true);
    expect(all[0]).toEqual([1, 3]);
    expect(changed(all, 0, [1, 3])).toBe(false);
  });
});

describe('setAttr', () => {
  const element = document.createElement('input');

  test.each([undefined, null, false])('%j removes the attribute', (value) => {
    element.setAttribute('disabled', '');
    setAttr(element, 'disabled', value);
    expect(element.hasAttribute('disabled')).toBe(false);
  });

  test('true is written as an empty attribute and the rest as text', () => {
    setAttr(element, 'required', true);
    setAttr(element, 'data-size', 5);
    expect(element.getAttribute('required')).toBe('');
    expect(element.getAttribute('data-size')).toBe('5');
  });
});

describe('an element moved in the page', () => {
  const built = vi.fn();
  const released = vi.fn();
  const updated = vi.fn();
  class Kept extends HTMLElement {
    props: Record<string, unknown> = {};
    update = updated;
    connectedCallback() {
      built();
      this.innerHTML = '<input /><dialog class="lu-picker"></dialog><dialog></dialog>';
    }
    disconnectedCallback() {
      released();
    }
  }
  define('lu-kept', Kept, []);

  const make = () => document.body.appendChild(document.createElement('lu-kept'));
  const later = () => new Promise((resolve) => setTimeout(resolve));

  beforeEach(async () => {
    document.body.innerHTML = '';
    // The ones of the test before are released.
    await later();
    vi.clearAllMocks();
  });

  test('is not built again, and tells its parts, with its own windows closed', async () => {
    const element = make();
    const [own, other] = element.querySelectorAll('dialog');
    own.show();
    other.show();
    const moved = vi.fn();
    element.querySelector('input')!.addEventListener('lu-moved', moved);
    document.body.appendChild(document.createElement('div')).append(element);
    await later();
    expect([built, updated, released, moved].map((spy) => spy.mock.calls.length)).toEqual([
      1, 1, 0, 1,
    ]);
    expect([own.open, other.open]).toEqual([false, true]);
  });

  test('is released once when it stays out, and built again if it comes back', async () => {
    const element = make();
    element.remove();
    document.body.append(element);
    element.remove();
    expect(released).not.toHaveBeenCalled();
    await later();
    expect(released).toHaveBeenCalledTimes(1);
    document.body.append(element);
    expect(built).toHaveBeenCalledTimes(2);
    expect(updated).toHaveBeenCalledTimes(1);
  });
});

describe('define', () => {
  let sample: Sample & Record<string, unknown>;

  define('lu-sample', Sample, options);

  beforeEach(() => {
    document.body.innerHTML = '';
    sample = document.createElement('lu-sample') as typeof sample;
  });

  test('options are properties that update the element only while it is on the page', () => {
    sample.value = 'a';
    expect(sample.value).toBe('a');
    expect(sample.update).not.toHaveBeenCalled();
    document.body.append(sample);
    sample.value = 'b';
    expect(sample.props.value).toBe('b');
    expect(sample.update).toHaveBeenCalledTimes(1);
  });

  test('options are attributes, with or without a dash', () => {
    sample.setAttribute('value', 'a');
    sample.setAttribute('read-only', '');
    expect(sample.props).toEqual({ value: 'a', readOnly: '' });
    sample.removeAttribute('read-only');
    expect(sample.props.readOnly).toBeNull();
    sample.setAttribute('readonly', '');
    expect(sample.props.readOnly).toBe('');
  });

  test('an attribute never becomes an event function', () => {
    sample.setAttribute('onvaluechange', 'alert(1)');
    sample.setAttribute('on-value-change', 'alert(1)');
    expect(sample.props).toEqual({});
  });

  test('options set before the element is defined are kept', () => {
    const early = document.createElement('lu-early') as HTMLElement & Record<string, unknown>;
    early.value = 'a';
    document.body.append(early);
    class Early extends Sample {}
    define('lu-early', Early, options);
    expect(Object.hasOwn(early, 'value')).toBe(false);
    expect(early.props).toEqual({ value: 'a' });
  });

  test('registering the same name again is ignored', () => {
    expect(() => define('lu-sample', class extends Sample {}, options)).not.toThrow();
    expect(customElements.get('lu-sample')).toBe(Sample);
  });
});

test('value = null again empties what was written since, and keeps what delivers nothing yet', () => {
  const seen: unknown[] = [];
  class Held extends Sample {
    state: Record<string, unknown> = { known: '', received: '' };
    constructor() {
      super();
      this.update = vi.fn(() => void seen.push([this.props.value, this.state.received]));
    }
  }
  define('lu-held', Held, options);
  const held = document.body.appendChild(document.createElement('lu-held')) as Held &
    Record<string, unknown>;
  for (const known of ['', '|', '2026-12-24']) {
    held.state.known = known;
    held.value = null;
  }
  // Each time, a moment without a value and then the null.
  expect(seen).toEqual([
    [undefined, ''],
    [null, ''],
    [undefined, ''],
    [null, ''],
    [undefined, '?'],
    [null, '?'],
  ]);
});

test('notes what is told to the application, to know it when it is written back', () => {
  class Told extends Sample {
    owed?: string[];
    state: Record<string, unknown> = {};
  }
  define('lu-told', Told, ['value', 'onValueChange', 'onChange']);
  const told = document.body.appendChild(document.createElement('lu-told')) as Told &
    Record<string, unknown>;
  const field = told.appendChild(document.createElement('input'));
  field.focus();
  const heard: unknown[] = [];
  const listener = (change: { value: unknown }) => void heard.push(change.value);
  const tell = (event: string, value: unknown) => (told.props[event] as typeof listener)({ value });

  // `onChange` alone is noted.
  told.onChange = listener;
  expect(told.onChange).toBe(listener);
  tell('onChange', 'a');
  expect(told.owed).toEqual(['a']);
  // With `onValueChange`, only that one, and no more than a hundred.
  told.onValueChange = listener;
  tell('onChange', 'b');
  for (let at = 0; at <= 100; at++) tell('onValueChange', at);
  expect(told.owed).toHaveLength(100);
  expect(told.owed![0]).toBe('1');
  expect(heard).toHaveLength(103);
  // A late one does not reach the options.
  told.value = 1;
  expect(told.value).toBeUndefined();
  // Enter taken by the element ends nothing, and Enter left to the form does.
  const enter = () =>
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  const taken = enter();
  taken.preventDefault();
  field.dispatchEvent(taken);
  expect(told.owed).toHaveLength(99);
  field.dispatchEvent(enter());
  expect(told.owed).toEqual([]);
  told.onValueChange = undefined;
  expect(told.onValueChange).toBeUndefined();
});

describe('a fieldRef', () => {
  class Drawn extends HTMLElement {
    props: Record<string, unknown> = {};
    update = vi.fn();
    connectedCallback() {
      this.innerHTML = '<input data-ref="Drawn-field" />';
    }
    disconnectedCallback() {}
  }
  define('lu-drawn', Drawn, ['fieldRef']);

  test('that arrives late is given the field once, and one taken away is not called', () => {
    const element = document.body.appendChild(document.createElement('lu-drawn'));
    const first = vi.fn();
    const next = vi.fn();
    Object.assign(element, { fieldRef: undefined });
    Object.assign(element, { fieldRef: first });
    Object.assign(element, { fieldRef: next });
    expect(first).toHaveBeenCalledExactlyOnceWith(element.querySelector('input'));
    expect(next).not.toHaveBeenCalled();
    element.remove();
    // Not built yet, so there is no field to give.
    Object.assign(document.createElement('lu-drawn'), { fieldRef: next });
    expect(next).not.toHaveBeenCalled();
  });
});

test('the value given last is drawn again after another was delivered, and later if drawing', async () => {
  const seen: unknown[] = [];
  class Redrawn extends Sample {
    owed?: string[];
    pendingUpdate = false;
    state: Record<string, unknown> = { known: '10:00', received: '09:00' };
    constructor() {
      super();
      this.update = vi.fn(() => void seen.push(this.props.value));
    }
  }
  define('lu-redrawn', Redrawn, ['value']);
  const element = document.body.appendChild(document.createElement('lu-redrawn')) as Redrawn &
    Record<string, unknown>;
  element.value = '09:00';
  element.owed = ['10:00'];
  element.value = '09:00';
  expect(seen).toEqual(['09:00', undefined, '09:00']);
  // One set while the element draws itself, which would ignore it, waits for the end.
  element.pendingUpdate = true;
  element.value = '08:00';
  expect(seen).toHaveLength(3);
  await Promise.resolve();
  expect(seen.at(-1)).toBe('08:00');
});
