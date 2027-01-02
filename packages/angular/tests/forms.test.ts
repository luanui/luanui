// Angular's own packages are finished by the compiler when the Angular CLI is not used.
import '@angular/compiler';
import {
  ChangeDetectorRef,
  Component,
  createComponent,
  inject,
  type Type,
  ViewEncapsulation,
} from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { createApplication } from '@angular/platform-browser';
import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  AttachmentInput,
  AttachmentInputForms,
  DateInput,
  DateInputForms,
  DateRangeInput,
  DateRangeInputForms,
  DateTimeInput,
  DateTimeInputForms,
  Lookup,
  LookupForms,
  MaskedInput,
  MaskedInputForms,
  NumberInput,
  NumberInputForms,
  SignatureInput,
  SignatureInputForms,
  TimeRange,
  TimeRangeForms,
  TagInput,
  TagInputForms,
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
  const view: ParentNode = hostElement.shadowRoot || hostElement;
  const field = view.querySelector<HTMLInputElement>('.lu-date-input__field')!;
  const press = async (keys: string) => {
    field.focus();
    await userEvent.keyboard(keys);
    await settle();
  };
  return { host: component.instance, view, field, press, settle };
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

const options = [
  { id: 1, name: 'One' },
  { id: 2, name: 'Two' },
];

@Component({
  selector: 'test-chooser',
  imports: [Lookup, LookupForms, ReactiveFormsModule],
  template: '<lu-lookup [formControl]="record" [options]="options" />',
})
class Chosen {
  options = options;
  record = new FormControl<number | null>(1);
}

test('a form control works with the Lookup', async () => {
  const { host, settle } = await open(Chosen);
  const field = document.querySelector<HTMLInputElement>('.lu-lookup__field')!;
  const clear = document.querySelector<HTMLButtonElement>('.lu-lookup__clear')!;
  expect(field.value).toBe('One');
  clear.click();
  await settle();
  expect(host.record.value).toBeNull();
  host.record.setValue(2);
  await settle();
  expect(field.value).toBe('Two');
  // Equal to the last one written, after the person chose something else.
  clear.click();
  await settle();
  host.record.setValue(2);
  await settle();
  expect(field.value).toBe('Two');
  host.record.reset();
  await settle();
  expect(field.value).toBe('');
  expect(host.record.errors).toBeNull();
  host.record.setValue(7);
  await settle();
  expect(host.record.errors).toEqual({ lookup: 'unavailable' });
  host.record.disable();
  await settle();
  expect(field.disabled).toBe(true);
  field.focus();
  field.blur();
  await settle();
  expect(host.record.touched).toBe(true);
});

@Component({
  selector: 'test-tags',
  imports: [TagInput, TagInputForms, ReactiveFormsModule],
  template: '<lu-tag-input [formControl]="records" [options]="options" />',
})
class Tagged {
  options = options;
  records = new FormControl<number[] | null>([1, 2]);
}

test('a form control works with the Tag Input', async () => {
  const { host, settle } = await open(Tagged);
  const tags = () => document.querySelectorAll('.lu-tag').length;
  expect(tags()).toBe(2);
  document.querySelector<HTMLButtonElement>('.lu-tag__remove')!.click();
  await settle();
  expect(host.records.value).toEqual([2]);
  host.records.reset();
  await settle();
  expect(tags()).toBe(0);
});

@Component({
  selector: 'test-entry',
  imports: [
    MaskedInput,
    MaskedInputForms,
    NumberInput,
    NumberInputForms,
    SignatureInput,
    SignatureInputForms,
    TimeRange,
    TimeRangeForms,
    AttachmentInput,
    AttachmentInputForms,
    ReactiveFormsModule,
  ],
  template: `<lu-masked-input [formControl]="plate" mask="AAA-0000" />
    <lu-number-input [formControl]="weight" locale="en-US" />
    <lu-attachment-input [formControl]="files" [required]="true" />`,
})
class Entered {
  plate = new FormControl<string | null>('ABC1234');
  weight = new FormControl<string | null>('72.5');
  files = new FormControl<unknown[] | null>([{ id: 1, name: 'exam.pdf' }]);
}

test('a form control works with the Masked, Number and Attachment Inputs', async () => {
  const { host, settle } = await open(Entered);
  const [plate, weight] = Array.from(
    document.querySelectorAll<HTMLInputElement>('.lu-date-input__field'),
  );
  expect(plate.value).toBe('ABC-1234');
  expect(weight.value).toBe('72.5');
  host.plate.setValue('XY');
  host.weight.setValue('x');
  await settle();
  expect(host.plate.errors).toEqual({ mask: 'incomplete' });
  expect(host.weight.errors).toEqual({ number: 'unreadable' });
  expect(host.files.errors).toBeNull();
  document.querySelector<HTMLButtonElement>('[aria-label="Remove: exam.pdf"]')!.click();
  await settle();
  await settle();
  // Beside the error of Angular's own `required`.
  expect(host.files.errors).toMatchObject({ attachment: 'required' });
});
@Component({
  selector: 'test-screen',
  imports: [TimeRange, TimeRangeForms, SignatureInput, SignatureInputForms, ReactiveFormsModule],
  template: `<lu-time-range [formControl]="hours" format="HH:mm" />
    <lu-signature-input [formControl]="signed" [required]="true" />`,
})
class Screened {
  hours = new FormControl<unknown>({ start: '08:00', end: '12:00' });
  signed = new FormControl<unknown>('/saved.png');
}

test('a form control works with the Time Range and the Signature Input', async () => {
  const { host, settle } = await open(Screened);
  const [start] = Array.from(document.querySelectorAll<HTMLInputElement>('.lu-date-input__field'));
  expect(start.value).toBe('08:00');
  expect(host.signed.errors).toBeNull();
  host.hours.setValue({ start: '13:00', end: '12:00' });
  await settle();
  expect(host.hours.errors).toEqual({ time: 'wrong-order' });
  document.querySelector<HTMLButtonElement>('.lu-signature-input__clear')!.click();
  await settle();
  await settle();
  expect(host.signed.value).toBeNull();
  // Beside the error of Angular's own `required`.
  expect(host.signed.errors).toMatchObject({ signature: 'required' });
});

const buttoned = {
  imports: [
    MaskedInput,
    MaskedInputForms,
    NumberInput,
    NumberInputForms,
    Lookup,
    LookupForms,
    TagInput,
    TagInputForms,
    AttachmentInput,
    AttachmentInputForms,
    ReactiveFormsModule,
  ],
  template: `<form [formGroup]="group">
    <lu-masked-input formControlName="mask" mask="000" />
    <lu-number-input formControlName="number" locale="en-US" />
    <lu-lookup formControlName="lookup" [options]="options" />
    <lu-tag-input formControlName="tags" [options]="options" />
    <lu-attachment-input formControlName="files" />
    <button type="reset">reset</button>
  </form>`,
};

@Component({ selector: 'test-button', ...buttoned })
class Buttoned {
  options = options;
  group = new FormGroup({
    mask: new FormControl('123'),
    number: new FormControl('72.50'),
    lookup: new FormControl(1),
    tags: new FormControl([1]),
    files: new FormControl([{ id: 1, name: 'a.pdf' }]),
  });
}

@Component({
  selector: 'test-shadow',
  encapsulation: ViewEncapsulation.ShadowDom,
  ...buttoned,
})
class Shadowed extends Buttoned {}

test.each([
  ['', Buttoned],
  [' inside a shadow root', Shadowed],
])('the reset button of a form%s leaves the controls untouched', async (_where, type) => {
  const { host, view, field, press, settle } = await open(type);
  const reset = async () => {
    view.querySelector<HTMLButtonElement>('button[type=reset]')!.click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    await settle();
    return Object.values(host.group.controls).filter((control) => control.dirty).length;
  };
  expect(await reset()).toBe(0);
  field.select();
  await press('456');
  expect(host.group.controls.mask.dirty).toBe(true);
  expect(await reset()).toBe(0);
  // What is typed afterwards is still told to the form.
  field.select();
  await press('789');
  expect(host.group.controls.mask.value).toBe('789');
});

@Component({
  selector: 'test-records',
  imports: [AttachmentInput, AttachmentInputForms, ReactiveFormsModule],
  template: '<lu-attachment-input [formControl]="files" [resetKey]="record" />',
})
class Records {
  readonly view = inject(ChangeDetectorRef);
  record = 1;
  files = new FormControl([{ id: 1, name: 'a.pdf' }]);
}

test('a form control keeps the files it is given together with another resetKey', async () => {
  const { host, view, settle } = await open(Records);
  const names = () =>
    Array.from(view.querySelectorAll('.lu-attachment-input__name'), (node) => node.textContent);
  host.files.setValue([{ id: 2, name: 'b.pdf' }]);
  host.record = 2;
  await settle();
  expect(names()).toEqual(['b.pdf']);
  expect(host.files.value).toEqual([{ id: 2, name: 'b.pdf' }]);
  // Later, the key alone empties the input, and the control hears of it.
  await new Promise((resolve) => setTimeout(resolve, 20));
  host.record = 3;
  host.view.markForCheck();
  await settle();
  await new Promise((resolve) => setTimeout(resolve));
  expect(names()).toEqual([]);
  expect(host.files.value).toEqual([]);
});
