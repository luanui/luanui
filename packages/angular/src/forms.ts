// The generator does not create what Angular forms need from a control. See research R9.
import { ChangeDetectorRef, Directive, forwardRef, inject } from '@angular/core';
import {
  type ControlValueAccessor,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  type ValidationErrors,
  type Validator,
} from '@angular/forms';
import DateInput from '../../../output/angular/src/date-input/date-input';
import DateRangeInput from '../../../output/angular/src/date-range-input/date-range-input';
import DateTimeInput from '../../../output/angular/src/date-time-input/date-time-input';
import Lookup from '../../../output/angular/src/lookup/lookup';
import TagInput from '../../../output/angular/src/tag-input/tag-input';
import TimeInput from '../../../output/angular/src/time-input/time-input';
import TimeSelect from '../../../output/angular/src/time-select/time-select';

// Read only when Angular asks, after the classes exist.
const itself = forwardRef(() => DateInputForms);
const itselfWithTime = forwardRef(() => DateTimeInputForms);

const itselfForTime = forwardRef(() => TimeInputForms);

const itselfForSelect = forwardRef(() => TimeSelectForms);

const itselfForRange = forwardRef(() => DateRangeInputForms);

const itselfForLookup = forwardRef(() => LookupForms);

const itselfForTags = forwardRef(() => TagInputForms);

// A text the input never holds, so the next value is always taken as new.
const FORGOTTEN = '\u0000';

@Directive({
  selector: 'lu-date-input[ngModel], lu-date-input[formControl], lu-date-input[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itself, multi: true },
    { provide: NG_VALIDATORS, useExisting: itself, multi: true },
  ],
})
export class DateInputForms implements ControlValueAccessor, Validator {
  protected readonly input: DateInput | DateTimeInput | TimeInput | TimeSelect | DateRangeInput =
    inject(DateInput, { self: true, optional: true }) ??
    inject(DateTimeInput, { self: true, optional: true }) ??
    inject(TimeInput, { self: true, optional: true }) ??
    inject(TimeSelect, { self: true, optional: true }) ??
    inject(DateRangeInput, { self: true });
  private readonly view = inject(ChangeDetectorRef);
  private revalidate?: () => void;

  writeValue(value: unknown): void {
    // A form writes only what the application asks for, such as a reset over an unfinished date.
    this.input.sent = '';
    this.input.received = this.input.known = FORGOTTEN;
    this.input.value = value;
    this.refresh();
    this.revalidate?.();
  }

  registerOnChange(report: (value: unknown) => void): void {
    this.input.onValueChange.subscribe((change: { value: unknown }) => report(change.value));
  }

  registerOnTouched(touch: () => void): void {
    this.input.onBlur.subscribe(() => touch());
  }

  registerOnValidatorChange(revalidate: () => void): void {
    this.revalidate = revalidate;
  }

  setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
    this.refresh();
  }

  validate(): ValidationErrors | null {
    return this.input.reason ? { date: this.input.reason } : null;
  }

  private refresh(): void {
    this.input.ngOnChanges({});
    this.view.markForCheck();
  }
}

/** The same for the Date Time Input. */
@Directive({
  selector:
    'lu-date-time-input[ngModel], lu-date-time-input[formControl], lu-date-time-input[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfWithTime, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfWithTime, multi: true },
  ],
})
export class DateTimeInputForms extends DateInputForms {}

/** The same for the Time Input. */
@Directive({
  selector: 'lu-time-input[ngModel], lu-time-input[formControl], lu-time-input[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForTime, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForTime, multi: true },
  ],
})
export class TimeInputForms extends DateInputForms {}

/** The same for the Time Select. */
@Directive({
  selector: 'lu-time-select[ngModel], lu-time-select[formControl], lu-time-select[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForSelect, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForSelect, multi: true },
  ],
})
export class TimeSelectForms extends DateInputForms {}

/** The same for the Date Range Input. */
@Directive({
  selector:
    'lu-date-range-input[ngModel], lu-date-range-input[formControl], lu-date-range-input[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForRange, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForRange, multi: true },
  ],
})
export class DateRangeInputForms extends DateInputForms {}

/** What the forms need from a Lookup or a Tag Input. */
interface Chooser {
  value: unknown;
  disabled: boolean;
  reason: string;
  onValueChange: { subscribe(listener: (change: { value: unknown }) => void): unknown };
  onBlur: { subscribe(listener: () => void): unknown };
  ngOnChanges(changes: object): void;
}

/** A value written by the form replaces what the person had chosen, even an equal one. */
const write = (input: Chooser, value: unknown) => {
  const { link } = input as unknown as { link: { controller?: { write(value: unknown): void } } };
  link.controller?.write(value);
};

@Directive({
  selector: 'lu-lookup[ngModel], lu-lookup[formControl], lu-lookup[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForLookup, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForLookup, multi: true },
  ],
})
export class LookupForms implements ControlValueAccessor, Validator {
  protected readonly input = (inject(Lookup, { self: true, optional: true }) ??
    inject(TagInput, { self: true })) as unknown as Chooser;
  private readonly view = inject(ChangeDetectorRef);

  writeValue(value: unknown): void {
    this.input.value = value;
    write(this.input, value);
    this.view.markForCheck();
  }

  registerOnChange(report: (value: unknown) => void): void {
    this.input.onValueChange.subscribe((change) => report(change.value));
  }

  registerOnTouched(touch: () => void): void {
    this.input.onBlur.subscribe(() => touch());
  }

  registerOnValidatorChange(revalidate: () => void): void {
    // A record may be found missing after the value was written.
    let { reason } = this.input;
    Object.defineProperty(this.input, 'reason', {
      get: () => reason,
      set: (next: string) => {
        if (next === reason) return;
        reason = next;
        queueMicrotask(revalidate);
      },
    });
  }

  setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
    this.input.ngOnChanges({});
    this.view.markForCheck();
  }

  validate(): ValidationErrors | null {
    return this.input.reason ? { lookup: this.input.reason } : null;
  }
}

/** The same for the Tag Input. */
@Directive({
  selector: 'lu-tag-input[ngModel], lu-tag-input[formControl], lu-tag-input[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForTags, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForTags, multi: true },
  ],
})
export class TagInputForms extends LookupForms {}
