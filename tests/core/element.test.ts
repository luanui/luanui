import { beforeEach, describe, expect, test, vi } from 'vitest';
import { define, setAttr } from '../../src/core/element';

const options = ['value', 'readOnly', 'onValueChange'];

class Sample extends HTMLElement {
  props: Record<string, unknown> = {};
  update = vi.fn();
  connectedCallback() {}
  disconnectedCallback() {}
}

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
