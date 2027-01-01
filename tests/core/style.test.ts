import { beforeEach, describe, expect, test } from 'vitest';
import { applyStyle, joinClasses } from '../../src/core/style';

test('joinClasses keeps the class of the library and adds the others', () => {
  expect(joinClasses('lu-date-input')).toBe('lu-date-input');
  expect(joinClasses('lu-date-input', '')).toBe('lu-date-input');
  expect(joinClasses('lu-date-input', 'a b')).toBe('lu-date-input a b');
});

describe('applyStyle', () => {
  let element: HTMLElement;
  beforeEach(() => {
    element = document.createElement('div');
  });

  test('accepts CSS text', () => {
    applyStyle(element, 'color: red; --brand: 1');
    expect(element.style.color).toBe('red');
    expect(element.style.getPropertyValue('--brand')).toBe('1');
  });

  test('accepts an object, and numbers without a unit', () => {
    applyStyle(element, { borderRadius: 8, fontWeight: 700, margin: 0, '--myBrand': 'blue' });
    expect(element.style.borderRadius).toBe('8px');
    expect(element.style.fontWeight).toBe('700');
    expect(element.style.margin).toBe('0px');
    expect(element.style.getPropertyValue('--myBrand')).toBe('blue');
  });

  test('replaces and removes what it applied before', () => {
    applyStyle(element, { color: 'red' });
    applyStyle(element, { width: '10px' });
    expect(element.style.color).toBe('');
    applyStyle(element, undefined);
    expect(element.getAttribute('style')).toBeFalsy();
  });

  test('accepts a missing element', () => {
    expect(() => applyStyle(undefined, 'color: red')).not.toThrow();
  });
});

// partStyles accepts `!important` in an object of declarations. rootStyle and fieldStyle drop it.
test('a declaration with !important in a style object is applied', () => {
  const element = document.createElement('div');
  applyStyle(element, { color: 'red !important' });
  expect(element.style.getPropertyValue('color')).toBe('red');
  expect(element.style.getPropertyPriority('color')).toBe('important');
});
