import { describe, expect, test } from 'vitest';
import { editText } from '../../src/core/edit';
import { parseFormat } from '../../src/core/format';

const slashes = parseFormat('dd/MM/yyyy');

/** Applies an edit to a text where `|` marks the cursor and `[ ]` marks a selection. */
function apply(before: string, action: string, fields = slashes): string {
  const start = before.search(/[|[]/);
  const text = before.replace(/[|[\]]/g, '');
  const end = before.includes('[') ? before.indexOf(']') - 1 : start;
  let from = start;
  let to = end;
  let added = action;
  if (action === 'Backspace' || action === 'Delete') {
    added = '';
    if (start === end && action === 'Backspace') from = Math.max(0, start - 1);
    if (start === end && action === 'Delete') to = Math.min(text.length, end + 1);
  }
  const raw = text.slice(0, from) + added + text.slice(to);
  const edit = editText(text, raw, from + added.length, fields, action === 'Delete');
  return edit.text.slice(0, edit.caret) + '|' + edit.text.slice(edit.caret);
}

const type = (keys: string, fields = slashes, start = '|') =>
  [...keys].reduce((text, key) => apply(text, key, fields), start);

describe('typing', () => {
  test.each([
    ['2', '2|'],
    ['24', '24|'],
    ['241', '24/1|'],
    ['24122026', '24/12/2026|'],
    ['24/12/2026', '24/12/2026|'],
    ['24-12-2026', '24/12/2026|'],
    ['241220269', '24/12/2026|'],
    ['30022026', '30/02/2026|'],
  ])('%s gives %s', (keys, result) => {
    expect(type(keys)).toBe(result);
  });

  test('a separator completes a field that has one digit', () => {
    expect(type('1/')).toBe('01/|');
    expect(type('1/5/1990')).toBe('01/05/1990|');
  });

  test('a separator does not complete a zero, an empty field or a year', () => {
    expect(type('0/')).toBe('0|');
    expect(type('/')).toBe('|');
    expect(type('01//')).toBe('01/|');
    expect(type('199-', parseFormat('yyyy-MM-dd'))).toBe('199|');
    expect(type('01/01/2026/')).toBe('01/01/2026|');
  });

  test('other characters are ignored', () => {
    expect(type('2a4é1٣')).toBe('24/1|');
    expect(apply('24/|12/2026', 'x')).toBe('24/|12/2026');
  });

  test('works with long separators and without separators', () => {
    expect(type('20261224', parseFormat('yyyy. MM. dd'))).toBe('2026. 12. 24|');
    expect(type('24122026', parseFormat('ddMMyyyy'))).toBe('24122026|');
  });
});

describe('typing in the middle', () => {
  test.each([
    ['1|0/05/1990', '2', '12|/05/1990'],
    ['|10/05/1990', '2', '2|0/05/1990'],
    ['10|/05/1990', '1', '10/1|5/1990'],
    ['10/|05/1990', '1', '10/1|5/1990'],
    ['10/05/19|90', '8', '10/05/198|0'],
    ['1|/05/1990', '2', '12|/05/1990'],
    ['|/05/1990', '2', '2|/05/1990'],
    ['10/05/1990|', '8', '10/05/1990|'],
    ['1|0/05/1990', '/', '1|0/05/1990'],
    ['10|/05/1990', '/', '10/|05/1990'],
    ['10/|05/1990', '/', '10/|05/1990'],
  ])('%s with %s gives %s', (before, key, result) => {
    expect(apply(before, key)).toBe(result);
  });

  test('a selection is replaced', () => {
    expect(apply('10/[0]5/1990', '1')).toBe('10/1|5/1990');
    expect(apply('10/[05]/1990', '1')).toBe('10/1|/1990');
    expect(apply('[10/05/1990]', '3')).toBe('3|');
    expect(apply('10[/]05/1990', '1')).toBe('10/1|5/1990');
  });
});

describe('erasing', () => {
  test.each([
    ['24/12/2026|', 'Backspace', '24/12/202|'],
    ['24/1|', 'Backspace', '24|'],
    ['24/|12/2026', 'Backspace', '2|/12/2026'],
    ['24|/12/2026', 'Delete', '24/|2/2026'],
    ['|24/12/2026', 'Delete', '|4/12/2026'],
    ['24/1|2/2026', 'Backspace', '24/|2/2026'],
    ['01/|', 'Backspace', '0|'],
    ['|/12/2026', 'Backspace', '|/12/2026'],
    ['2|/12/2026', 'Backspace', '|/12/2026'],
    ['/|12/2026', 'Backspace', '|/12/2026'],
    ['24/12/2026|', 'Delete', '24/12/2026|'],
    ['24/|/2026', 'Delete', '24//|026'],
    ['24|/', 'Delete', '24|'],
    ['24/[12]/2026', 'Backspace', '24/|/2026'],
    ['2[4/1]2/2026', 'Backspace', '2|/2/2026'],
    ['[24/12/2026]', 'Delete', '|'],
    ['2|', 'Backspace', '|'],
  ])('%s with %s gives %s', (before, key, result) => {
    expect(apply(before, key)).toBe(result);
  });

  test('skips every character of a long separator', () => {
    const fields = parseFormat('yyyy. MM. dd');
    expect(apply('2026. |12. 24', 'Backspace', fields)).toBe('202|. 12. 24');
    expect(apply('2026|. 12. 24', 'Delete', fields)).toBe('2026. |2. 24');
  });
});

describe('pasting', () => {
  test.each([
    ['|', '24/12/2026', '24/12/2026|'],
    ['|', '24122026', '24/12/2026|'],
    ['|', ' 24.12.2026\n', '24/12/2026|'],
    ['|', '5/3/2026', '05/03/2026|'],
    ['01/01/2000|', '24/12/2026', '24/12/2026|'],
    ['01/|01/2000', '2026-12-24', '24/12/2026|'],
    ['|', '2026-12-24', '24/12/2026|'],
    ['[10/05/1990]', '1990-05-10', '10/05/1990|'],
    ['[10/05/1990]', '1/2/1991', '01/02/1991|'],
    ['|', ' 2026-12-24 ', '24/12/2026|'],
    ['|', '2026-02-30', '30/02/2026|'],
    ['|', '12/24/2026', '12/24/2026|'],
    ['|', '24/12', '24/12|'],
    ['|', 'hello', '|'],
    ['10/|05/1990', '12', '10/12|/1990'],
  ])('%s with %j gives %s', (before, pasted, result) => {
    expect(apply(before, pasted)).toBe(result);
  });

  test('the international format is used with any field order and year size', () => {
    expect(apply('|', '2026-12-24', parseFormat('MM/dd/yyyy'))).toBe('12/24/2026|');
    expect(apply('|', '2026-12-24', parseFormat('yyyy-MM-dd'))).toBe('2026-12-24|');
    expect(
      apply(
        '|',
        '2026-12-24',
        parseFormat('dd/MM/yy', (year) => year),
      ),
    ).toBe('24/12/26|');
  });
});

test('the cursor stays in the middle of a date in the international format', () => {
  const fields = parseFormat('yyyy-MM-dd');
  expect(apply('2026-1|2-24', '1', fields)).toBe('2026-11|-24');
});

test('a change that does not match the cursor replaces the whole text', () => {
  expect(editText('01/01/2000', '24/12/2026', 3, slashes, false)).toEqual({
    text: '24/12/2026',
    caret: 10,
  });
});
