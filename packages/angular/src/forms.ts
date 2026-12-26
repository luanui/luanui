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

// Read only when Angular asks, after the class exists.
const itself = forwardRef(() => DateInputForms);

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
  private readonly input = inject(DateInput, { self: true });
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
