// Angular's own packages are finished by the compiler when the Angular CLI is not used.
import '@angular/compiler';
import { ChangeDetectorRef, Component, createComponent, inject, type Type } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { createApplication } from '@angular/platform-browser';
import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  DateInput,
  DateInputForms,
  DateRangeInput,
  DateRangeInputForms,
  DateTimeInput,
  DateTimeInputForms,
  TimeInput,
  TimeInputForms,
  TimeSelect,
  TimeSelectForms,
} from '../../../output/angular-compiled/packages/angular/src/index.js';

let destroy = () => {};

afterEach(() => {
  destroy();
  document.body.replaceChildren();
});

async function open<Host>(type: Type<Host>) {
  const app = await createApplication();
  const hostElement = document.body.appendChild(document.createElement('div'));
  const component = createComponent(type, { environmentInjector: app.injector, hostElement });
  app.attachView(component.hostView);
  destroy = () => app.destroy();
  const settle = async () => {
    component.changeDetectorRef.detectChanges();
    await app.whenStable();
  };
  await settle();
  const field = hostElement.querySelector<HTMLInputElement>('.lu-date-input__field')!;
  const press = async (keys: string) => {
    field.focus();
    await userEvent.keyboard(keys);
    await settle();
  };
  return { host: component.instance, field, press, settle };
}

@Component({
  selector: 'test-reactive',
  imports: [DateInput, DateInputForms, ReactiveFormsModule],
  template: '<lu-date-input [formControl]="date" format="dd/MM/yyyy" min="2020-01-01" />',
})
class Reactive {
  date = new FormControl<string | null>('2026-12-24');
}

@Component({
  selector: 'test-template',
  imports: [DateInput, DateInputForms, FormsModule],
  template: '<lu-date-input [(ngModel)]="date" format="dd/MM/yyyy" />',
})
class Template {
  readonly view = inject(ChangeDetectorRef);
  date: string | null = '2026-12-24';
}

test('a form control gives the value and follows the user', async () => {
  const { host, field, press, settle } = await open(Reactive);
  expect(field.value).toBe('24/12/2026');
  field.select();
  await press('01022027');
  expect(host.date.value).toBe('2027-02-01');
  expect(host.date.dirty).toBe(true);
  expect(host.date.touched).toBe(false);
  field.blur();
  await settle();
  expect(host.date.touched).toBe(true);
});

test('a form control is invalid with a date the input refuses', async () => {
  const { host, field, press, settle } = await open(Reactive);
  expect(host.date.valid).toBe(true);
  field.select();
  await press('01022000');
  expect(host.date.errors).toEqual({ date: 'before-min' });
  host.date.setValue('2019-01-01');
  await settle();
  expect(host.date.errors).toEqual({ date: 'before-min' });
  host.date.setValue('2025-01-01');
  await settle();
  expect(host.date.errors).toBeNull();
});

test('resetting a form control empties what was typed, even unfinished', async () => {
  const { host, field, press, settle } = await open(Reactive);
  host.date.reset();
  await settle();
  expect(field.value).toBe('');
  await press('24');
  host.date.reset();
  await settle();
  expect(field.value).toBe('');
  field.select();
  await press('24122026');
  host.date.reset();
  await settle();
  expect(field.value).toBe('');
});

test('a disabled form control disables the input', async () => {
  const { host, field, settle } = await open(Reactive);
  host.date.disable();
  await settle();
  expect(field.disabled).toBe(true);
  host.date.enable();
  await settle();
  expect(field.disabled).toBe(false);
});

test('ngModel binds both ways', async () => {
  const { host, field, press, settle } = await open(Template);
  expect(field.value).toBe('24/12/2026');
  field.select();
  await press('01022027');
  expect(host.date).toBe('2027-02-01');
  host.date = '2025-05-10';
  host.view.markForCheck();
  await settle();
  await settle();
  expect(field.value).toBe('10/05/2025');
});

@Component({
  selector: 'test-time',
  imports: [DateTimeInput, DateTimeInputForms, ReactiveFormsModule],
  template: '<lu-date-time-input [formControl]="at" format="dd/MM/yyyy HH:mm" displayZone="UTC" />',
})
class Timed {
  at = new FormControl<string | null>('2026-12-24T17:30:00Z');
}

test('a form control works with the Date Time Input', async () => {
  const { host, field, press, settle } = await open(Timed);
  expect(field.value).toBe('24/12/2026 17:30');
  field.select();
  await press('010220270800');
  expect(host.at.value).toBe('2027-02-01T08:00:00Z');
  host.at.reset();
  await settle();
  expect(field.value).toBe('');
});

@Component({
  selector: 'test-hour',
  imports: [TimeInput, TimeInputForms, ReactiveFormsModule],
  template: '<lu-time-input [formControl]="at" format="HH:mm" />',
})
class Hour {
  at = new FormControl<string | null>('14:30');
}

test('a form control works with the Time Input', async () => {
  const { host, field, press, settle } = await open(Hour);
  expect(field.value).toBe('14:30');
  field.select();
  await press('0800');
  expect(host.at.value).toBe('08:00');
  host.at.reset();
  await settle();
  expect(field.value).toBe('');
});

@Component({
  selector: 'test-slot',
  imports: [TimeSelect, TimeSelectForms, ReactiveFormsModule],
  template: '<lu-time-select [formControl]="at" format="HH:mm" />',
})
class Slot {
  at = new FormControl<string | null>('09:00');
}

test('a form control works with the Time Select', async () => {
  const { host, field, press, settle } = await open(Slot);
  expect(field.value).toBe('09:00');
  await press('{ArrowDown}{ArrowDown}{Enter}');
  expect(host.at.value).toBe('09:30');
  host.at.reset();
  await settle();
  expect(field.value).toBe('');
});

@Component({
  selector: 'test-stay',
  imports: [DateRangeInput, DateRangeInputForms, ReactiveFormsModule],
  template: '<lu-date-range-input [formControl]="stay" format="dd/MM/yyyy" />',
})
class Stay {
  stay = new FormControl<{ start: string; end: string } | null>({
    start: '2026-01-01',
    end: '2026-01-05',
  });
}

test('a form control works with the Date Range Input', async () => {
  const { host, field, press, settle } = await open(Stay);
  expect(field.value).toBe('01/01/2026');
  field.select();
  await press('02012026');
  expect(host.stay.value).toEqual({ start: '2026-01-02', end: '2026-01-05' });
  field.select();
  await press('09012026');
  expect(host.stay.errors).toEqual({ date: 'wrong-order' });
  host.stay.reset();
  await settle();
  expect(field.value).toBe('');
});
