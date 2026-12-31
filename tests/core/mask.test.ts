import { describe, expect, test } from 'vitest';
import {
  edit,
  example,
  parseShapes,
  readRaw,
  readSaved,
  shapeOf,
  take,
  write,
} from '../../src/masked-input/mask';

const cpf = parseShapes('000.000.000-00');
const phone = parseShapes(['(00) 0000-0000', '(00) 00000-0000']);
const document = parseShapes(['000.000.000-00', '**.***.***/****-00']);
const abroad = parseShapes('+55 (00) 0000');

const written = (raw: string, shapes = cpf) => write(raw, shapeOf(raw, shapes));

describe('shapes', () => {
  test('write the fixed characters with the next one, and the last ones when complete', () => {
    expect(written('529')).toBe('529');
    expect(written('5299')).toBe('529.9');
    expect(written('1', parseShapes('(0)'))).toBe('(1)');
    expect(written('12', parseShapes('\\A-00'))).toBe('A-12');
    expect(example('\\A-00')).toBe('A-00');
    expect(() => parseShapes('--')).toThrow('no position');
    expect(written('1', parseShapes('0\\'))).toBe('1');
  });

  test('take only what fits, in the shape the text asks for', () => {
    expect(take('', '5a2', cpf)).toBe('52');
    expect(take('', '１２3', cpf)).toBe('3');
    expect(take('', '12abc345000199', document, undefined, true)).toBe('12ABC345000199');
    expect(take('', '1'.repeat(20), phone)).toHaveLength(11);
    expect(written('1198765432', phone)).toBe('(11) 9876-5432');
    expect(written('11987654321', phone)).toBe('(11) 98765-4321');
    expect(shapeOf('1', phone, () => 1)).toBe(phone[1]);
    expect(shapeOf('1', phone, () => 7)).toBe(phone[0]);
  });

  test('read a whole text with or without its fixed characters', () => {
    expect(readRaw(' 529.982.247-25 ', cpf)).toBe('52998224725');
    expect(readRaw('+55 (11) 9876', abroad)).toBe('119876');
    expect(readRaw('119876', abroad)).toBe('119876');
    expect(readRaw('55 11 9876', abroad)).toBe('119876');
    expect(readSaved('119876', abroad)).toBe('119876');
    expect(readSaved('+55 (11) 9876', abroad)).toBe('119876');
    expect(readSaved('ab-12', parseShapes('AA-00'), undefined, true)).toBe('AB12');
    expect(readSaved('529982247251', cpf)).toBeNull();
    expect(readSaved('529/982', cpf)).toBeNull();
    expect(readSaved('', cpf)).toBe('');
  });
});

describe('editing', () => {
  const change = (raw: string, value: string, caret: number, forward = false, shapes = cpf) =>
    edit({ raw, text: written(raw, shapes), value, caret, forward }, shapes);

  test('keeps the cursor where the edit was made', () => {
    // "529.982" with "0" typed after "52".
    expect(change('529982', '5209.982', 3)).toEqual({
      raw: '5209982',
      text: '520.998.2',
      caret: 3,
    });
    expect(change('52998224725', '529.182.247-25', 5).raw).toBe('52918224725');
  });

  test('takes the typed character beside an erased fixed one', () => {
    // "529.9" with the dot erased: with Backspace the "9" before it goes, with Delete the one after.
    expect(change('5299', '5299', 3)).toEqual({ raw: '529', text: '529', caret: 2 });
    expect(change('5299', '5299', 3, true)).toEqual({ raw: '529', text: '529', caret: 3 });
    expect(change('1', '1)', 0, false, parseShapes('(0)')).raw).toBe('1');
  });

  test('reads a paste over everything and a change that is not at the cursor', () => {
    expect(change('', '529.982.247-25', 14).raw).toBe('52998224725');
    expect(change('52', '999', 0).raw).toBe('999');
    // The browser keeps what is the same at the start, which holds a fixed "55" of its own.
    expect(change('111111', '+55 (55) 1234', 13, false, abroad).raw).toBe('551234');
    expect(change('111111', '+55 (+55 (22) 33', 16, false, abroad).raw).toBe('2233');
  });

  test('changes nothing for what does not fit, keeping the cursor and the selection', () => {
    const same = { raw: '52998224725', text: '529.982.247-25' };
    // A letter over the selected "982", and after a dot.
    expect(change('52998224725', '529.a.247-25', 5)).toEqual({ ...same, caret: 4, end: 7 });
    expect(change('52998224725', '529.a982.247-25', 5)).toEqual({ ...same, caret: 4, end: 4 });
    expect(take('', 'ßa', parseShapes('AA'), undefined, true)).toBe('A');
  });

  test('does not erase what follows along with one character', () => {
    const plate = parseShapes('AAA-0000');
    const same = { raw: 'ABC1234', text: 'ABC-1234' };
    // Without the "B", the digits would fall on places of letters and be lost.
    expect(change('ABC1234', 'AC-1234', 1, false, plate)).toEqual({ ...same, caret: 1, end: 1 });
    expect(change('ABC1234', 'AC-1234', 1, true, plate)).toEqual({ ...same, caret: 2, end: 2 });
    expect(change('ABC1234', 'A-1234', 1, false, plate)).toEqual({ ...same, caret: 1, end: 3 });
    expect(change('ABC1234', 'ABC-124', 6, false, plate).raw).toBe('ABC124');
  });

  test('edits a saved text that does not fit from what can be read of it', () => {
    const saved = (value: string, caret = value.length) =>
      edit({ raw: '', text: '529982247251999', value, caret, forward: false }, cpf);
    expect(saved('52998224725199').text).toBe('529.982.247-25');
    expect(saved('52998224725199').caret).toBe(14);
    // Backspace in the middle.
    expect(saved('52982247251999', 3).caret).toBe(3);
    expect(saved('5299822472519991').text).toBe('529982247251999');
    expect(saved('5299a82247251999', 5)).toMatchObject({ raw: '', caret: 4 });
    expect(saved('').text).toBe('');
  });
});
