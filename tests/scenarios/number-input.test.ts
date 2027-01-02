import axe from 'axe-core';
import { expect, test, vi } from 'vitest';
import { clearButton } from '../../src/addons/index';
import { createNumberInput } from '../../src/number-input/number-field';
import { inEveryTarget, inSource, settle } from './entry-run';
import '../../src/styles/date-input.css';
import '../../src/styles/number-input.css';
import '@angular/compiler';
import { createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { userEvent } from 'vitest/browser';
import * as library from '../../output/react/src/index';

const weight = { locale: 'pt-BR', unit: 'kg', decimals: 1 };
const price = { locale: 'pt-BR', currency: 'BRL' };
const nbsp = (text: string) => text.replaceAll('\u00a0', ' ');

inEveryTarget('a number input', 'NumberInput', (open) => {
  test('shows, takes and sends a number', async () => {
    const screen = await open({ ...price, value: '1234.56' });
    expect(screen.field.value).toBe('1.234,56');
    await screen.set({ value: '2000' });
    expect(screen.field.value).toBe('2.000');
    screen.field.focus();
    screen.field.select();
    await screen.press('99,9');
    await screen.leave();
    expect(screen.last().value).toBe('99.9');
    expect(screen.sent()).toEqual(['99.9']);
    expect(screen.events.onChange).toHaveLength(1);
    expect(nbsp(screen.find('.lu-number-input__unit').textContent!)).toBe('R$');
  });
});

inSource('typing a number', 'NumberInput', (open) => {
  test('takes either separator once, and never rounds', async () => {
    const screen = await open(weight);
    expect(screen.field.inputMode).toBe('decimal');
    await screen.press('72.5');
    expect(screen.field.value).toBe('72,5');
    expect(screen.last()).toEqual({ value: '72.5', reason: null, text: '72,5' });
    // With the separator of the region, what is beyond the places is only refused.
    screen.field.select();
    await screen.press('72,59');
    expect(screen.field.value).toBe('72,5');
    expect(screen.field.selectionStart).toBe(4);
    const unit = screen.find('.lu-number-input__unit');
    expect(unit.textContent).toBe('kg');
    expect(screen.field.getAttribute('aria-describedby')).toBe(unit.id);
  });

  test('keeps the text while it is not a number, and sends nothing for an empty one', async () => {
    const screen = await open({ locale: 'en-US', negative: true });
    expect(screen.field.inputMode).toBe('text');
    expect(screen.sent()).toEqual(['']);
    await screen.press('-');
    expect(screen.last()).toEqual({ value: null, reason: 'incomplete', text: '-' });
    expect(screen.field.hasAttribute('aria-invalid')).toBe(false);
    await screen.press('0');
    expect(screen.last().reason).toBe('incomplete');
    await screen.press('.5');
    expect(screen.last().value).toBe('-0.5');
    await screen.press('{Backspace}{Backspace}{Backspace}{Backspace}');
    expect(screen.field.value).toBe('');
    expect(screen.last()).toEqual({ value: null, reason: null, text: '' });
    await screen.press('007');
    await screen.leave();
    expect(screen.field.value).toBe('7');
    expect(screen.sent()).toEqual(['7']);
  });

  test('keeps the cursor between the same digits when the separators leave', async () => {
    const screen = await open({ ...price, value: '1234567.5' });
    expect(screen.field.value).toBe('1.234.567,5');
    screen.field.setSelectionRange(5, 5);
    screen.field.focus();
    await settle();
    expect(screen.field.value).toBe('1234567,5');
    expect(screen.field.selectionStart).toBe(4);
    await screen.press('{Delete}');
    expect(screen.field.value).toBe('123467,5');
    await screen.leave();
    expect(screen.field.value).toBe('123.467,5');
    // Coming by Tab, everything stays selected.
    screen.field.select();
    await settle();
    expect(screen.field.value).toBe('123467,5');
    expect([screen.field.selectionStart, screen.field.selectionEnd]).toEqual([0, 8]);
  });

  test('reports a pasted number that has two readings, or none', async () => {
    const screen = await open(weight);
    await screen.paste('1.234');
    expect(screen.last()).toEqual({ value: null, reason: 'ambiguous', text: '1.234' });
    expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    await screen.leave();
    expect(screen.field.value).toBe('1.234');
    screen.field.focus();
    // Nothing is added to it: "1.2345" or "5" would be other numbers.
    await screen.press('{End}5');
    await screen.paste(',50');
    expect(screen.field.value).toBe('1.234');
    expect(screen.last().reason).toBe('ambiguous');
    screen.field.select();
    await screen.press('5');
    expect(screen.last().value).toBe('5');
    screen.field.select();
    await screen.paste('1e5');
    expect(screen.last().reason).toBe('unreadable');
    await screen.press('{End}{Backspace}');
    expect(screen.field.value).toBe('');
    await screen.paste('12,55');
    expect(screen.field.value).toBe('12,55');
    expect(screen.last().reason).toBe('too-precise');
    await screen.press('{End}{Backspace}');
    expect(screen.last().value).toBe('12.5');
    screen.field.select();
    await screen.paste('-3 kg');
    expect(screen.last().reason).toBe('unreadable');
    screen.field.select();
    await screen.paste('80 kg');
    expect(screen.last().value).toBe('80');
  });

  test('applies the limits, and keeps what is outside them', async () => {
    const screen = await open({ min: 10, max: '300' });
    await screen.press('7');
    expect(screen.last().reason).toBe('below-min');
    expect(screen.field.hasAttribute('aria-invalid')).toBe(false);
    await screen.press('25');
    expect(screen.field.value).toBe('725');
    expect(screen.last()).toEqual({ value: null, reason: 'above-max', text: '725' });
    expect(screen.field.validationMessage).toBe('This number is above the maximum.');
    await screen.set({ max: 1000 });
    expect(screen.field.validationMessage).toBe('');
    expect(screen.sent()).toEqual(['725']);
    await screen.set({ messages: { 'above-max': 'Too much.' }, max: 100 });
    expect(screen.field.validationMessage).toBe('Too much.');
  });

  test('adds the step with the arrows only when there is one', async () => {
    const screen = await open({ value: '5' });
    await screen.press('{ArrowUp}');
    expect(screen.field.value).toBe('5');
    await screen.set({ step: '0.5', min: 1, max: 6 });
    await screen.press('{ArrowUp}{ArrowUp}{ArrowUp}');
    expect(screen.field.value).toBe('6');
    await screen.press('{ArrowDown}');
    expect(screen.last().value).toBe('5.5');
    expect(screen.events.onChange).toHaveLength(0);
    await screen.press('{Enter}');
    expect(screen.events.onChange).toHaveLength(1);
    await screen.set({ value: '', min: 2 });
    await screen.press('{ArrowUp}');
    expect(screen.field.value).toBe('2');
    await screen.set({ value: null, min: undefined });
    await screen.press('{ArrowDown}');
    expect(screen.field.value).toBe('0');
    await screen.set({ readOnly: true });
    await screen.press('{ArrowUp}{Shift>}{ArrowUp}{/Shift}');
    expect(screen.field.value).toBe('0');
  });

  test('takes the digits from the smallest place', async () => {
    const screen = await open({ ...price, fromSmallest: true, negative: true });
    await screen.press('123456');
    expect(screen.field.value).toBe('1.234,56');
    expect(screen.last().value).toBe('1234.56');
    await screen.press('-');
    expect(screen.field.value).toBe('-1.234,56');
    await screen.press('7');
    expect(screen.last().value).toBe('-12345.67');
    await screen.press('-{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}');
    expect(screen.field.value).toBe('0,01');
    await screen.press('{Backspace}');
    expect(screen.field.value).toBe('');
    await screen.press('0');
    expect(screen.field.value).toBe('0,00');
    screen.field.select();
    await screen.paste('R$ 1.000,5');
    expect(screen.field.value).toBe('1.000,50');
    await screen.leave();
    expect(screen.field.value).toBe('1.000,50');
  });

  test('keeps every digit, and delivers a number when asked', async () => {
    const screen = await open({ decimals: 2 });
    await screen.press('12345678901234567.89');
    expect(screen.last().value).toBe('12345678901234567.89');
    await screen.set({ deliver: 'number', value: 2.5 });
    expect(screen.field.value).toBe('2.5');
    screen.field.select();
    await screen.press('3');
    expect(screen.last().value).toBe(3);
  });

  test('shows the number in the region, and a saved one as it is', async () => {
    const screen = await open({ value: '1234.5', thousands: true });
    expect(screen.field.value).toBe('1,234.5');
    await screen.set({ locale: 'pt-BR' });
    expect(screen.field.value).toBe('1.234,5');
    await screen.set({ value: '1.234,5' });
    expect(screen.field.value).toBe('1.234,5');
    expect(screen.field.validationMessage).toBe('Este não é um número que se possa ler.');
    await screen.set({ value: '1.005', decimals: 2 });
    expect(screen.field.value).toBe('1,005');
    expect(screen.field.validationMessage).toContain('casas decimais');
    await screen.set({ currency: 'EUR', locale: 'de-DE', value: '5' });
    expect(screen.field.nextElementSibling).not.toBeNull();
    expect(screen.root.hasAttribute('data-unit-before')).toBe(false);
    await screen.set({ currency: undefined, unit: undefined });
    expect(screen.find('.lu-number-input__unit')).toBeNull();
  });

  test('works with the clear button and with a reset of the form', async () => {
    const screen = await open({ value: '8', addons: [clearButton()], decimals: 0 });
    expect(screen.field.inputMode).toBe('numeric');
    // The separator of the region stays, and no decimal place follows it.
    await screen.press('{End}.5');
    expect(screen.field.value).toBe('8.');
    await screen.click('button');
    expect(screen.last()).toEqual({ value: null, reason: null, text: '' });
    screen.form.reset();
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
    expect(screen.field.value).toBe('8');
    expect(screen.last().value).toBe('8');
  });

  test('never reads another number into what is corrected or could not be read', async () => {
    const screen = await open({ locale: 'pt-BR', negative: true });
    // The application writes back a number, which has no zeros at the end.
    await screen.press('72,05');
    await screen.set({ value: 72.05 });
    await screen.press('{Backspace}');
    await screen.set({ value: 72 });
    await screen.press('8');
    expect(screen.field.value).toBe('72,08');
    // Typed over what could not be read, a separator or a minus is not lost.
    await screen.set({ value: 'abc' });
    screen.field.select();
    await screen.press(',5');
    expect(screen.last().value).toBe('0.5');
    await screen.set({ value: 'x' });
    screen.field.select();
    await screen.press('-5');
    expect(screen.last().value).toBe('-5');
    screen.field.select();
    await screen.paste('1e5');
    screen.field.select();
    await screen.paste('1.500,5');
    expect(screen.last().value).toBe('1500.5');
    await screen.set({ value: '1.5,' });
    screen.field.select();
    await screen.press('1');
    expect(screen.field.value).toBe('1');
    // Neither the arrows nor a letter replace it.
    await screen.set({ value: 'x1', step: 1 });
    await screen.press('{ArrowUp}');
    await screen.press('{End}x');
    expect(screen.field.value).toBe('x1');
    // Without negative numbers, the arrows stop at zero.
    await screen.set({ negative: false, value: -5 });
    await screen.press('{ArrowUp}');
    expect(screen.field.value).toBe('0');
    await screen.set({ negative: true });
    screen.field.select();
    await screen.press('\u22123');
    expect(screen.last().value).toBe('-3');
  });

  test('takes no decimal place in a whole number, and does not join what is around it', async () => {
    const screen = await open({ locale: 'pt-BR', decimals: 0 });
    await screen.press('72,5');
    expect(screen.field.value).toBe('72,');
    expect(screen.last().value).toBe('72');
  });

  test('never reads a separator of thousands as the decimal one', async () => {
    const screen = await open(price);
    const money = { currency: 'BRL', decimals: undefined };
    const whole = { currency: undefined, decimals: 0 };
    const free = { currency: undefined, decimals: undefined };
    const us = { locale: 'en-US', decimals: 2 };
    // Options, what is typed, what the field shows, and the value, which is `null` in doubt.
    for (const [options, typed, shown, value] of [
      [money, '1.500', '1.500', null],
      [money, '36.8', '36,8', '36.8'],
      [money, '72,5', '72,5', '72.5'],
      [money, '1500', '1500', '1500'],
      [money, '1.500,00', '1.500,00', null],
      [money, '1.234.567', '1.234.567', null],
      // The 4 is refused, as always after the separator of the region.
      [money, '1,234.56', '1,23.56', null],
      [{ currency: undefined, decimals: 1 }, '36.85', '36.85', null],
      [whole, '72.5', '72.5', null],
      [whole, '1.500', '1.500', null],
      [free, '1.500', '1.500', null],
      [free, '1.5000', '1,5000', '1.5000'],
      [free, '0.125', '0,125', '0.125'],
      [us, '1,500', '1,500', null],
      [us, '1,500.00', '1,500.00', null],
      [us, '36,8', '36.8', '36.8'],
    ] as const) {
      await screen.set(options);
      screen.field.select();
      await screen.press(typed);
      expect([screen.field.value, screen.last().value], typed).toEqual([shown, value]);
      expect(screen.last().reason, typed).toBe(value === null ? 'ambiguous' : null);
      expect(screen.sent(), typed).toEqual([value ?? '']);
    }
  });

  test('keeps a number in doubt until it is corrected', async () => {
    const screen = await open({ ...price, step: 1 });
    await screen.press('1.500');
    await screen.press('{ArrowUp}');
    await screen.leave();
    expect(screen.field.value).toBe('1.500');
    expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    screen.field.focus();
    // Typing goes on in the text, and erasing leaves the doubt.
    await screen.press('{End}0');
    expect(screen.field.value).toBe('1.5000');
    await screen.press('{Backspace}{Backspace}');
    expect(screen.field.value).toBe('1,50');
    expect(screen.last()).toEqual({ value: '1.50', reason: null, text: '1,50' });
    // Still the separator of the keypad.
    await screen.press('0');
    expect(screen.field.value).toBe('1.500');
    // A separator put in the middle of a number.
    screen.field.select();
    await screen.press('1500');
    screen.select(1);
    await screen.press('.');
    expect(screen.field.value).toBe('1.500');
    expect(screen.field.selectionStart).toBe(2);
    expect(screen.last().reason).toBe('ambiguous');
    await screen.press('{Backspace}');
    expect(screen.last().value).toBe('1500');
  });

  test('drops nothing that is written with a number', async () => {
    const screen = await open(price);
    const money = { currency: 'BRL', unit: undefined, decimals: undefined };
    const height = { currency: undefined, unit: 'm', decimals: 2 };
    const whole = { currency: undefined, unit: undefined, decimals: 0 };
    // Options, how it arrives, what is written, and the value or why there is none.
    for (const [options, way, written, result] of [
      [money, 'press', '72 5', 'unreadable'],
      [money, 'press', '120/80', 'unreadable'],
      [money, 'press', '1e5', 'unreadable'],
      [money, 'press', '1-2', 'unreadable'],
      [money, 'press', '-5', 'unreadable'],
      [money, 'press', '1500 120', 'unreadable'],
      [money, 'press', '72,5,', 'ambiguous'],
      [whole, 'press', '72 5', 'unreadable'],
      [money, 'press', ' 72 ', '72'],
      [money, 'press', 'R$ 1500', '1500'],
      [money, 'press', '1 500', '1500'],
      [height, 'press', '1,8 m', '1.8'],
      [height, 'press', '1m80', 'unreadable'],
      [height, 'paste', '1m80', 'unreadable'],
      [height, 'paste', '1,80 m', '1.80'],
      [money, 'paste', '1500 120', 'unreadable'],
      [money, 'paste', '120/80', 'unreadable'],
      [money, 'paste', 'R$ 5', '5'],
    ] as const) {
      await screen.set(options);
      screen.field.select();
      await screen[way](written);
      const value = /\d/.test(result) ? result : null;
      // An accepted paste is written as the number it is.
      const shown = way === 'paste' && value ? value.replace('.', ',') : written;
      expect(screen.field.value, written).toBe(shown);
      expect([screen.last().value, screen.last().reason], written).toEqual([
        value,
        value ? null : result,
      ]);
    }
  });

  test('joins a paste to what was typed as typing would', async () => {
    const screen = await open(price);
    // What is typed, pasted after it, shown, and the value or why there is none.
    for (const [typed, pasted, shown, result] of [
      ['1.', '500', '1.500', 'ambiguous'],
      ['1,', '500', '1,500', 'too-precise'],
      ['1', '500', '1500', '1500'],
      ['72 ', '5', '72 5', 'unreadable'],
    ]) {
      screen.field.select();
      await screen.press(typed);
      await screen.paste(pasted);
      const { value, reason } = screen.last();
      expect([screen.field.value, value ?? reason], typed).toEqual([shown, result]);
    }
    // Pasted over everything, it is read as a whole.
    await screen.set({ currency: undefined, decimals: 1 });
    screen.field.select();
    await screen.press('1,5');
    screen.field.select();
    await screen.paste('1,55');
    expect([screen.field.value, screen.last().reason]).toEqual(['1,55', 'too-precise']);
    // A line break copied with the number, as from a spreadsheet, is not part of it.
    screen.field.value = '1.234,5';
    const copied = { inputType: 'insertFromPaste', data: '1.234,5\r\n' };
    screen.field.dispatchEvent(new InputEvent('input', copied));
    expect(screen.last().value).toBe('1234.5');
  });

  test('drops no separator in the entry from the smallest place', async () => {
    const screen = await open({ ...price, fromSmallest: true });
    // What is typed, and the value or why there is none. The text stays as written.
    for (const [typed, result] of [
      ['36,8', 'ambiguous'],
      ['36.8', 'ambiguous'],
      ['1.500', 'ambiguous'],
      ['12,345', 'ambiguous'],
      ['72 5', 'unreadable'],
      ['120/80', 'unreadable'],
      ['-5', 'unreadable'],
    ]) {
      screen.field.select();
      await screen.press(typed);
      const { value, reason } = screen.last();
      expect([screen.field.value, value, reason], typed).toEqual([typed, null, result]);
    }
    for (const [typed, shown, value] of [
      ['12,34', '12,34', '12.34'],
      ['36.80', '36.80', '36.80'],
      ['1.234,56', '1.234,56', '1234.56'],
      ['0,50', '0,50', '0.50'],
    ]) {
      screen.field.select();
      await screen.press(typed);
      expect([screen.field.value, screen.last().value], typed).toEqual([shown, value]);
    }
    // Leaving writes it as the entry does, and digits enter from the smallest place again.
    screen.field.select();
    await screen.press('36.80');
    await screen.leave();
    expect(screen.field.value).toBe('36,80');
    screen.field.focus();
    await screen.press('{End}5');
    expect(screen.field.value).toBe('368,05');
  });

  test('lets the doubt be erased in the entry from the smallest place', async () => {
    const screen = await open({ ...price, fromSmallest: true, negative: true });
    await screen.press('1234,');
    expect([screen.field.value, screen.last().reason]).toEqual(['1234,', 'ambiguous']);
    await screen.press('{Backspace}');
    expect([screen.field.value, screen.last().value]).toEqual(['12,34', '12.34']);
    screen.field.select();
    await screen.press('36,8{Backspace}{Backspace}');
    expect([screen.field.value, screen.last().value]).toEqual(['0,36', '0.36']);
    screen.field.select();
    await screen.press('1.');
    await screen.paste('500');
    expect([screen.field.value, screen.last().reason]).toEqual(['1.500', 'ambiguous']);
    screen.field.select();
    await screen.press('-,50');
    expect(screen.last().value).toBe('-0.50');
    // A paste among digits that has a separator does not replace them.
    screen.field.select();
    await screen.press('36');
    screen.field.value = '0,36,8';
    const pasted = { inputType: 'insertFromPaste', data: ',8' };
    screen.field.dispatchEvent(new InputEvent('input', pasted));
    expect([screen.field.value, screen.last().value]).toEqual(['36,8', null]);
  });

  test('never takes a minus between digits for the sign, unless it is typed', async () => {
    const screen = await open({ ...price, fromSmallest: true, negative: true });
    const shows = () => [screen.field.value, screen.last().value, screen.last().reason];
    const erase = async () => {
      screen.field.select();
      await screen.press('{Backspace}');
    };
    await screen.paste('120-80');
    expect(shows()).toEqual(['120-80', null, 'unreadable']);
    // An undo brings the text back without saying what it is.
    await erase();
    await screen.press('{Control>}z{/Control}');
    expect(shows()).toEqual(['120-80', null, 'unreadable']);
    // Nor is it said by every drop or correction of a browser.
    await erase();
    screen.field.value = '120-80';
    screen.field.dispatchEvent(new InputEvent('input', { inputType: 'insertFromDrop' }));
    expect(shows()).toEqual(['120-80', null, 'unreadable']);
    // What an undo brings back is judged as written by hand, and a number enters as before.
    await erase();
    await screen.press('36,8');
    await erase();
    await screen.press('{Control>}z{/Control}');
    expect(shows()).toEqual(['36,8', null, 'ambiguous']);
    await erase();
    await screen.paste('12,34');
    await erase();
    await screen.press('{Control>}z{/Control}');
    await screen.press('{End}5');
    expect(shows()).toEqual(['123,45', '123.45', null]);
  });

  test('judges what an undo or a redo brings back as typed', async () => {
    const screen = await open(price);
    const shows = () => [screen.field.value, screen.last().value, screen.last().reason];
    await screen.press('1.500');
    screen.field.select();
    await screen.press('{Backspace}');
    await screen.press('{Control>}z{/Control}');
    expect(shows()).toEqual(['1.500', null, 'ambiguous']);
    screen.field.select();
    await screen.press('{Backspace}');
    screen.field.value = '1.500';
    screen.field.dispatchEvent(new InputEvent('input', { inputType: 'historyRedo' }));
    expect(shows()).toEqual(['1.500', null, 'ambiguous']);
  });

  test('reads a whole value written by an extra of the application', async () => {
    const screen = await open({ locale: 'pt-BR', decimals: 1 });
    await screen.press('1');
    screen.field.value = '1,25';
    screen.field.dispatchEvent(new Event('input'));
    expect(screen.last()).toEqual({ value: null, reason: 'too-precise', text: '1,25' });
    // A change that cannot be placed at the cursor is read whole.
    screen.field.value = '30,5';
    screen.field.setSelectionRange(0, 0);
    screen.field.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    expect(screen.last().value).toBe('30.5');
  });

  test('sends every digit when it delivers a number', async () => {
    const screen = await open({ deliver: 'number' });
    await screen.press('12345678901234567.89');
    expect(screen.sent()).toEqual(['12345678901234567.89']);
  });

  test('keeps the minus and the zero typed from the smallest place', async () => {
    const screen = await open({ ...price, fromSmallest: true, negative: true });
    await screen.press('-');
    expect(screen.last()).toEqual({ value: null, reason: 'incomplete', text: '-' });
    await screen.press('05');
    expect(screen.last().value).toBe('-0.05');
    screen.field.select();
    await screen.press('-');
    expect(screen.field.value).toBe('-');
    await screen.press('-');
    expect(screen.field.value).toBe('');
    await screen.press('5');
    screen.field.select();
    await screen.press('0');
    expect(screen.last().value).toBe('0.00');
    await screen.press('5');
    screen.field.select();
    await screen.press('x');
    expect(screen.field.value).toBe('x');
    expect(screen.last()).toEqual({ value: null, reason: 'unreadable', text: 'x' });
  });

  test('reads a whole number pasted or written into the entry from the smallest place', async () => {
    const screen = await open({ ...price, fromSmallest: true });
    await screen.press('1234');
    for (const [pasted, shown] of [
      ['9,5', '9,50'],
      ['100,5', '100,50'],
    ]) {
      screen.field.select();
      await screen.paste(pasted);
      expect(screen.field.value).toBe(shown);
    }
    // What a browser says of a paste without separators.
    screen.field.value = '1500';
    const pasted = { inputType: 'insertFromPaste', data: '1500' };
    screen.field.dispatchEvent(new InputEvent('input', pasted));
    expect(screen.field.value).toBe('1.500,00');
    // A key may write two digits at once, which are typed ones.
    await screen.paste('00');
    expect(screen.field.value).toBe('150.000,00');
    // An extra of the application.
    screen.field.value = '12,5';
    screen.field.dispatchEvent(new Event('input'));
    expect(screen.field.value).toBe('12,50');
    // A saved negative number keeps its sign, even where no minus can be typed.
    await screen.set({ value: -5 });
    await screen.press('{End}3');
    expect(screen.field.value).toBe('-50,03');
  });

  test('does not shift the digits of a number with more places than it writes', async () => {
    const screen = await open({ ...price, fromSmallest: true, value: '1.005' });
    expect(screen.field.value).toBe('1,005');
    await screen.press('{End}6');
    expect(screen.field.value).toBe('0,06');
    await screen.set({ value: 'abc' });
    await screen.press('{End}1');
    expect(screen.field.value).toBe('abc');
    screen.field.select();
    await screen.press('1');
    expect(screen.field.value).toBe('0,01');
  });

  test('keeps the digits of a composition from the smallest place', async () => {
    const screen = await open({ ...price, fromSmallest: true });
    await screen.press('12');
    screen.field.value = '0,1256';
    screen.field.dispatchEvent(new InputEvent('input', { isComposing: true }));
    screen.field.dispatchEvent(new CompositionEvent('compositionend', { data: '56' }));
    expect(screen.field.value).toBe('12,56');
    // Firefox sends one more event after the composition.
    const last = { inputType: 'insertCompositionText', data: '56' };
    screen.field.dispatchEvent(new InputEvent('input', last));
    expect(screen.field.value).toBe('12,56');
    // Without a currency there are two places, and what could not be read is erased whole.
    await screen.set({ currency: undefined, value: null });
    screen.field.select();
    await screen.press('1234');
    expect(screen.field.value).toBe('12,34');
    // Nothing was given at first, so a reset empties the field.
    screen.form.reset();
    await screen.settle();
    expect(screen.field.value).toBe('');
    await screen.set({ value: 'abc' });
    expect(screen.field.value).toBe('abc');
    await screen.press('{End}{Backspace}');
    expect(screen.field.value).toBe('');
  });

  test('joins the unit to the field from right to left', async () => {
    const screen = await open(weight);
    screen.form.dir = 'rtl';
    const corners = (element: Element) => {
      const style = getComputedStyle(element);
      return [style.borderTopLeftRadius, style.borderTopRightRadius].map((size) => size !== '0px');
    };
    // The unit is on the left, and the corners that touch are square.
    const unit = screen.find('.lu-number-input__unit');
    expect([corners(unit), corners(screen.field)]).toEqual([
      [true, false],
      [false, true],
    ]);
    await screen.set({ unit: undefined, currency: 'BRL' });
    const sign = screen.find('.lu-number-input__unit');
    expect([corners(sign), corners(screen.field)]).toEqual([
      [false, true],
      [true, false],
    ]);
  });

  test('never moves what is pasted or typed over a part from the smallest place', async () => {
    const screen = await open({ ...price, fromSmallest: true, value: '12.34' });
    // Where, how, what is written, what the field shows, and the value, which is `null` in doubt.
    for (const [from, to, way, written, shown, value] of [
      [3, 5, 'paste', '5,00', '12,5,00', null],
      [0, 0, 'paste', '50,00', '50,0012,34', null],
      [5, 5, 'paste', '5,00', '12,345,00', null],
      [3, 5, 'paste', '5', '12,5', null],
      [3, 5, 'paste', '56', '12,56', '12.56'],
      [3, 5, 'press', ',00', '12,,00', null],
      [2, 5, 'press', ',00', '12,00', '12.00'],
      [1, 1, 'press', ',', '1,2,34', null],
    ] as const) {
      await screen.set({ value: null });
      await screen.set({ value: '12.34' });
      screen.select(from, to);
      await settle();
      // What a browser says of a paste.
      if (way === 'paste') {
        screen.field.setRangeText(written, from, to, 'end');
        const event = { inputType: 'insertFromPaste', data: written };
        screen.field.dispatchEvent(new InputEvent('input', event));
      } else await screen.press(written);
      expect([screen.field.value, screen.last().value], written).toEqual([shown, value]);
    }
    screen.field.select();
    await screen.press('-');
    screen.field.value = '-500';
    const event = { inputType: 'insertFromPaste', data: '500' };
    screen.field.dispatchEvent(new InputEvent('input', event));
    expect(screen.field.value).toBe('-500');
    expect(screen.last().reason).toBe('unreadable');
  });

  test('takes a decimals of null as none, and leaves out zeros beyond the places', async () => {
    const screen = await open({ locale: 'pt-BR', decimals: null });
    await screen.press('72,5');
    expect(screen.last().value).toBe('72.5');
    await screen.set({ decimals: 1, value: '72.50' });
    expect([screen.field.value, screen.field.validationMessage]).toEqual(['72,5', '']);
    expect(screen.sent()).toEqual(['72.5']);
    await screen.set({ decimals: 0, value: '8.00' });
    expect(screen.field.value).toBe('8');
  });

  // What the forms of Angular use.
  test('takes a value written by a form over what was typed', () => {
    const root = document.body.appendChild(document.createElement('div'));
    const field = root.appendChild(document.createElement('input'));
    const controller = createNumberInput(root, field);
    controller.update({ locale: 'pt-BR' });
    controller.write('2.5');
    expect(field.value).toBe('2,5');
    controller.write(null);
    expect(field.value).toBe('');
    controller.destroy();
  });

  test('has no accessibility violation', async () => {
    const screen = await open({ ...weight, inputId: 'weight' });
    const label = document.createElement('label');
    label.htmlFor = 'weight';
    label.textContent = 'Weight';
    screen.form.prepend(label);
    const rules = { rules: { region: { enabled: false } } };
    expect((await axe.run(screen.form, rules)).violations).toEqual([]);
  });
});

test('a render on focus keeps what Tab selected, so typing replaces it', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  // An application that shows a hint while the field is used.
  function App() {
    const [hint, setHint] = useState(false);
    return createElement(library.NumberInput as (props: object) => never, {
      locale: 'en-US',
      thousands: true,
      value: '1234567',
      onFocus: () => setHint(true),
      onBlur: () => setHint(false),
      describedBy: hint ? 'hint' : undefined,
    });
  }
  root.render(createElement(App));
  await settle();
  const field = host.querySelector<HTMLInputElement>('.lu-date-input__field')!;
  await vi.waitFor(() => expect(field.value).toBe('1,234,567'));
  // As Tab does: everything is selected when the field takes the focus.
  field.select();
  field.focus();
  await settle();
  await userEvent.keyboard('5');
  await settle();
  const shown = field.value;
  root.unmount();
  host.remove();
  expect(shown).toBe('5');
});

test('an arrow that cannot move past a limit reports no change', async () => {
  const root = document.body.appendChild(document.createElement('div'));
  const field = root.appendChild(document.createElement('input'));
  const controller = createNumberInput(root, field);
  const changes: unknown[] = [];
  const finished: unknown[] = [];
  controller.update({
    value: '6',
    max: 6,
    step: 1,
    onValueChange: (change) => changes.push(change),
    onChange: (change) => finished.push(change),
  });
  field.focus();
  await userEvent.keyboard('{ArrowUp}{Enter}');
  controller.destroy();
  root.remove();
  expect([changes, finished]).toEqual([[], []]);
});

inSource('the number around the typing', 'NumberInput', (open) => {
  test('is written from left to right, on the side of the page or of its unit', async () => {
    const screen = await open({ locale: 'en-US', value: '-5' });
    screen.form.dir = 'rtl';
    const align = () => getComputedStyle(screen.field).textAlign;
    expect([screen.field.dir, align()]).toEqual(['ltr', 'right']);
    await screen.set({ unit: 'kg' });
    expect(align()).toBe('left');
  });

  test('takes the separators out only after a selection being dragged', async () => {
    const screen = await open({ locale: 'en-US', thousands: true, value: '123456789' });
    let during = '';
    screen.field.addEventListener('pointerup', () => (during = screen.field.value));
    const places = { sourcePosition: { x: 16, y: 10 }, targetPosition: { x: 70, y: 10 } };
    await userEvent.dragAndDrop(screen.field, screen.field, { ...places, steps: 20 } as never);
    await screen.settle();
    expect([during, screen.field.value]).toEqual(['123,456,789', '123456789']);
    expect(screen.field.selectionEnd).toBeGreaterThan(screen.field.selectionStart!);
  });

  test('says what the arrows made of the number', async () => {
    const screen = await open({ locale: 'en-US', value: '1', step: 1 });
    await screen.press('{ArrowUp}');
    expect(screen.find('[role="status"]').textContent).toBe('2');
    await screen.leave();
    expect(screen.find('[role="status"]').textContent).toBe('');
  });
});
