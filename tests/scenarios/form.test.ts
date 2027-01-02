import '@angular/compiler';
import { Component, createComponent, signal, type Type } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { createApplication } from '@angular/platform-browser';
import { userEvent } from 'vitest/browser';
import {
  DateInput as NgDateInput,
  DateInputForms,
  DateRangeInput as NgDateRangeInput,
  DateRangeInputForms,
  DateTimeInput as NgDateTimeInput,
  DateTimeInputForms,
  TimeInput as NgTimeInput,
  TimeInputForms,
  TimeSelect as NgTimeSelect,
  TimeSelectForms,
  Lookup as NgLookup,
  LookupForms,
  MaskedInput as NgMaskedInput,
  MaskedInputForms,
  NumberInput as NgNumberInput,
  NumberInputForms,
  TagInput as NgTagInput,
  TagInputForms,
} from '../../output/angular-compiled/packages/angular/src/index.js';
import { settle as frames } from './entry-run';
import { expect, test, vi } from 'vitest';
import { calendar } from '../../src/pickers/index';
import { inReact } from './run';

inReact('form', (open) => {
  const sent = (form: HTMLFormElement) => new FormData(form).get('birth');

  test('the form sends the date and not the text', async () => {
    const screen = await open({ name: 'birth' });
    await screen.press('10051990');
    expect(sent(screen.form)).toBe('1990-05-10');
    await screen.press('{Backspace}');
    expect(sent(screen.form)).toBe('');
  });

  test('without a name nothing is sent', async () => {
    const screen = await open({ value: '1990-05-10' });
    expect([...new FormData(screen.form)]).toEqual([]);
  });

  test('a required input must be filled in', async () => {
    const screen = await open({ required: true });
    expect(screen.field.validity.valueMissing).toBe(true);
    await screen.press('10051990');
    expect(screen.form.checkValidity()).toBe(true);
  });

  test('a date that cannot be used blocks the form and says why', async () => {
    const screen = await open();
    await screen.press('3002');
    expect(screen.field.validationMessage).toBe('Complete the date.');
    await screen.press('2026');
    expect(screen.field.validationMessage).toBe('This date does not exist.');
    expect(screen.form.checkValidity()).toBe(false);
    screen.select(0, 10);
    await screen.press('{Delete}');
    expect(screen.form.checkValidity()).toBe(true);
  });

  test('a rule of the application that fails is reported, and nothing is delivered', async () => {
    const onError = vi.fn();
    const fail = () => {
      throw new Error('holidays not loaded');
    };
    const screen = await open({ name: 'birth', onError, isUnavailable: fail });
    await screen.press('24122026');
    expect(screen.field.value).toBe('24/12/2026');
    expect(screen.last()).toMatchObject({ value: null, reason: 'failed' });
    expect(sent(screen.form)).toBe('');
    expect(onError).toHaveBeenCalled();
    // Checked again, without typing, once the function works.
    await screen.set({ isUnavailable: () => false });
    expect(screen.last()?.value).toBe('2026-12-24');
    // Also when the date was refused before the function started to fail.
    await screen.set({ isUnavailable: () => true });
    screen.select(0, 10);
    await screen.press('25122026');
    await screen.set({ isUnavailable: fail });
    expect(screen.last()?.reason).toBe('failed');
    onError.mockClear();
    await screen.set({ value: '2026-12-31', onError: undefined });
    expect(sent(screen.form)).toBe('');
    await screen.set({ value: '2026-12-30', onError });
    expect(onError).toHaveBeenCalled();
    screen.select(0, 10);
    await screen.set({ onError: undefined });
    await screen.press('01012027');
    expect(screen.last()?.reason).toBe('failed');
    // The calendar is drawn all the same, with every day refused.
    await screen.set({ picker: calendar() });
    screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
    await screen.settle();
    const days = [...screen.root.querySelectorAll('.lu-calendar__day')];
    expect(days.every((day) => day.getAttribute('aria-disabled') === 'true')).toBe(true);
    expect(days.length).toBeGreaterThan(0);
  });

  test('a year rule that fails refuses the date and keeps the field', async () => {
    const onError = vi.fn();
    const fail = () => {
      throw new Error('no century');
    };
    const screen = await open({
      format: 'dd/MM/yy',
      resolveYear: fail,
      onError,
      picker: calendar(),
    });
    await screen.press('241226');
    expect(screen.last()).toMatchObject({ value: null, reason: 'failed' });
    expect(onError).toHaveBeenCalled();
    screen.field.select();
    await screen.paste('2026-12-25');
    expect(screen.field.value).toBe('25/12/26');
    await screen.set({ resolveYear: (year: number) => 2000 + year });
    expect(screen.last()?.value).toBe('2026-12-25');
  });

  test('a new typing format does not turn a refused day into another one', async () => {
    const screen = await open({ max: '2026-01-01' });
    await screen.press('05062026');
    await screen.set({ format: 'MM/dd/yyyy', max: '2027-01-01' });
    expect(screen.field.value).toBe('06/05/2026');
    expect(screen.last()?.value).toBe('2026-06-05');
    // Also while the rule still refuses it.
    await screen.set({ max: '2026-01-01' });
    screen.select(0, 10);
    await screen.press('05062027');
    await screen.set({ format: 'dd/MM/yyyy' });
    expect(screen.field.value).toBe('06/05/2027');
    expect(screen.last()?.reason).toBe('after-max');
  });

  test('messages can be replaced', async () => {
    const screen = await open({ messages: { incomplete: 'Falta o ano' } });
    await screen.press('2412');
    expect(screen.field.validationMessage).toBe('Falta o ano');
    await screen.set({ messages: { incomplete: 'Data incompleta' } });
    expect(screen.field.validationMessage).toBe('Data incompleta');
    expect(screen.field.value).toBe('24/12');
    await screen.press('0000');
    expect(screen.field.validationMessage).toBe('This date does not exist.');
  });

  test('resetting the form restores the initial value and tells the application', async () => {
    const screen = await open({ value: '1990-05-10', name: 'birth' });
    screen.select(10);
    await screen.press('{Backspace}');
    screen.form.reset();
    await screen.settle();
    expect(screen.field.value).toBe('10/05/1990');
    expect(sent(screen.form)).toBe('1990-05-10');
    expect(screen.last()?.value).toBe('1990-05-10');
  });

  test('resetting an input that started empty clears it', async () => {
    const screen = await open();
    await screen.press('24/1');
    screen.form.reset();
    await screen.settle();
    expect(screen.field.value).toBe('');
    expect(screen.last()).toEqual({ value: null, reason: null, text: '' });
  });

  test('a prevented reset and the reset of another form change nothing', async () => {
    const screen = await open();
    await screen.press('24/1');
    const other = document.createElement('form');
    document.body.append(other);
    other.reset();
    screen.form.addEventListener('reset', (event) => event.preventDefault());
    screen.form.reset();
    await screen.settle();
    expect(screen.field.value).toBe('24/1');
  });

  test('nothing is left behind after the input is removed', async () => {
    const screen = await open({ value: '1990-05-10' });
    screen.form.reset();
    screen.remove();
    screen.form.reset();
    await screen.settle();
    expect(screen.changes).toEqual([]);
  });

  test('a disabled input is not used or sent', async () => {
    const screen = await open({ value: '1990-05-10', name: 'birth', disabled: true });
    expect(screen.field.disabled).toBe(true);
    expect(sent(screen.form)).toBeNull();
    expect(screen.root.hasAttribute('data-disabled')).toBe(true);
    await screen.set({ disabled: false });
    expect(screen.field.disabled).toBe(false);
    expect(sent(screen.form)).toBe('1990-05-10');
  });

  test('a read-only input is sent and cannot be changed', async () => {
    const screen = await open({ value: '1990-05-10', name: 'birth', readOnly: true });
    screen.select(9);
    // Not Backspace: WebKit on Windows goes back one page in any read-only input.
    await screen.press('8{Delete}');
    expect(screen.field.value).toBe('10/05/1990');
    expect(screen.root.hasAttribute('data-readonly')).toBe(true);
    expect(sent(screen.form)).toBe('1990-05-10');
  });
});

inReact('what the form sends', (start) => {
  test('a new output format changes what the form sends', async () => {
    const screen = await start({ value: '2026-12-24', name: 'day' });
    const outputFormat = { read: () => null, write: () => 'other' };
    await screen.set({ outputFormat });
    expect(new FormData(screen.form).get('day')).toBe('other');
  });
});

/** An Angular application with one component, and a wait for it to show what changed. */
async function angularApp<Made>(type: Type<Made>) {
  const app = await createApplication();
  const host = document.body.appendChild(document.createElement('div'));
  const component = createComponent(type, { environmentInjector: app.injector, hostElement: host });
  app.attachView(component.hostView);
  const settle = async () => {
    component.changeDetectorRef.detectChanges();
    await app.whenStable();
    await frames();
  };
  await settle();
  return {
    instance: component.instance,
    // This page also has the Web Components of the same names: Angular's fields are the last ones.
    fields: () => Array.from(host.querySelectorAll<HTMLInputElement>('.lu-date-input__field')),
    host,
    settle,
    remove() {
      app.destroy();
      host.remove();
    },
  };
}

@Component({
  selector: 'test-limited-date',
  imports: [NgDateInput, DateInputForms, ReactiveFormsModule],
  template: '<lu-date-input [formControl]="date" [min]="min()" format="dd/MM/yyyy" />',
})
class Limited {
  date = new FormControl<string | null>('2026-12-24');
  min = signal('2020-01-01');
}

@Component({
  selector: 'test-resettable',
  imports: [
    NgMaskedInput,
    NgNumberInput,
    NgLookup,
    NgTagInput,
    MaskedInputForms,
    NumberInputForms,
    LookupForms,
    TagInputForms,
    ReactiveFormsModule,
  ],
  template: `<form [formGroup]="form">
    <lu-masked-input formControlName="code" mask="000" />
    <lu-number-input formControlName="quantity" locale="en-US" />
    <lu-lookup formControlName="one" [options]="options" />
    <lu-tag-input formControlName="many" allow="words" />
    <button type="reset">Reset</button>
  </form>`,
})
class Resettable {
  options = [{ id: 1, name: 'Ana' }];
  form = new FormGroup({
    code: new FormControl('123', { nonNullable: true }),
    quantity: new FormControl('5', { nonNullable: true }),
    one: new FormControl(1, { nonNullable: true }),
    many: new FormControl(['bee'], { nonNullable: true }),
  });
}

test('an Angular form control follows a limit that changes', async () => {
  const screen = await angularApp(Limited);
  screen.instance.min.set('2027-01-01');
  await screen.settle();
  const message = screen.fields().at(-1)!.validationMessage;
  const { errors } = screen.instance.date;
  screen.remove();
  expect(message).toBe('This date is too early.');
  expect(errors).toEqual({ date: 'before-min' });
});

test('the reset button of an Angular form leaves the defaults of the controls', async () => {
  const screen = await angularApp(Resettable);
  const { form } = screen.instance;
  const defaults = form.getRawValue();
  const [code, quantity] = ['lu-masked-input', 'lu-number-input'].map((tag) =>
    [...screen.host.querySelectorAll<HTMLInputElement>(`${tag} .lu-date-input__field`)].at(-1)!,
  );
  code.focus();
  code.select();
  await userEvent.keyboard('456');
  quantity.focus();
  await userEvent.keyboard('{End}0');
  await screen.settle();
  expect(form.getRawValue()).toMatchObject({ code: '456', quantity: '50' });
  await userEvent.click(screen.host.querySelector('button[type=reset]')!);
  await screen.settle();
  const seen = [form.getRawValue(), code.value, quantity.value];
  screen.remove();
  expect(seen).toEqual([defaults, '123', '5']);
});

@Component({
  selector: 'test-resettable-times',
  imports: [
    NgDateInput,
    NgDateTimeInput,
    NgTimeInput,
    NgTimeSelect,
    NgDateRangeInput,
    DateInputForms,
    DateTimeInputForms,
    TimeInputForms,
    TimeSelectForms,
    DateRangeInputForms,
    ReactiveFormsModule,
  ],
  template: `<form [formGroup]="form">
    <lu-date-input formControlName="date" format="dd/MM/yyyy" />
    <lu-date-time-input formControlName="moment" format="dd/MM/yyyy HH:mm" displayZone="UTC" />
    <lu-time-input formControlName="time" format="HH:mm" />
    <lu-time-select formControlName="slot" format="HH:mm" />
    <lu-date-range-input formControlName="period" format="dd/MM/yyyy" />
    <button type="reset">Reset</button>
  </form>`,
})
class ResettableTimes {
  form = new FormGroup({
    date: new FormControl('2026-12-24', { nonNullable: true }),
    moment: new FormControl('2026-12-24T17:30:00Z', { nonNullable: true }),
    time: new FormControl('09:30', { nonNullable: true }),
    slot: new FormControl('09:00', { nonNullable: true }),
    period: new FormControl({ start: '2026-12-01', end: '2026-12-05' }, { nonNullable: true }),
  });
}

test('the reset button of an Angular form leaves the defaults of the dates and times', async () => {
  const screen = await angularApp(ResettableTimes);
  const { form } = screen.instance;
  const defaults = form.getRawValue();
  const click = async () => {
    await userEvent.click(screen.host.querySelector('button[type=reset]')!);
    await screen.settle();
  };
  // The Web Components of other tests may draw a field of their own over these tags.
  const fields = () =>
    ['date', 'date-time', 'time', 'time-select', 'date-range'].flatMap((name) => {
      const found = screen.host.querySelectorAll<HTMLInputElement>(
        `lu-${name === 'time-select' ? name : name + '-input'} .lu-date-input__field`,
      );
      return [...found].slice(name === 'date-range' ? -2 : -1);
    });
  const shown = () => fields().map((field) => field.value);
  const before = shown();
  await click();
  const untouched = [form.getRawValue(), shown()];
  const [date, , time] = fields();
  for (const [field, digits] of [
    [date, '01012027'],
    [time, '1145'],
  ] as const) {
    field.focus();
    field.select();
    await userEvent.keyboard(digits);
  }
  await screen.settle();
  expect(form.getRawValue()).toMatchObject({ date: '2027-01-01', time: '11:45' });
  await click();
  const changed = [form.getRawValue(), shown()];
  screen.remove();
  expect(untouched).toEqual([defaults, before]);
  expect(changed).toEqual([defaults, before]);
});
