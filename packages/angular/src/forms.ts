// The generator does not create what Angular forms need from a control. See research R9.
import { ChangeDetectorRef, Directive, ElementRef, forwardRef, inject } from '@angular/core';
import {
  type ControlValueAccessor,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  type ValidationErrors,
  type Validator,
} from '@angular/forms';
import AttachmentInput from '../../../output/angular/src/attachment-input/attachment-input';
import TimeRange from '../../../output/angular/src/time-range/time-range';
import SignatureInput from '../../../output/angular/src/signature-input/signature-input';
import DateInput from '../../../output/angular/src/date-input/date-input';
import DateRangeInput from '../../../output/angular/src/date-range-input/date-range-input';
import DateTimeInput from '../../../output/angular/src/date-time-input/date-time-input';
import Lookup from '../../../output/angular/src/lookup/lookup';
import MaskedInput from '../../../output/angular/src/masked-input/masked-input';
import NumberInput from '../../../output/angular/src/number-input/number-input';
import TagInput from '../../../output/angular/src/tag-input/tag-input';
import TimeInput from '../../../output/angular/src/time-input/time-input';
import TimeSelect from '../../../output/angular/src/time-select/time-select';

// Read only when Angular asks, after the classes exist. Each call is marked as free of effects, or an
// application that imports one component would keep all of them.
const itself = /* @__PURE__ */ forwardRef(() => DateInputForms);
const itselfWithTime = /* @__PURE__ */ forwardRef(() => DateTimeInputForms);

const itselfForTime = /* @__PURE__ */ forwardRef(() => TimeInputForms);

const itselfForSelect = /* @__PURE__ */ forwardRef(() => TimeSelectForms);

const itselfForRange = /* @__PURE__ */ forwardRef(() => DateRangeInputForms);

const itselfForLookup = /* @__PURE__ */ forwardRef(() => LookupForms);

const itselfForTags = /* @__PURE__ */ forwardRef(() => TagInputForms);

const itselfForMask = /* @__PURE__ */ forwardRef(() => MaskedInputForms);
const itselfForNumber = /* @__PURE__ */ forwardRef(() => NumberInputForms);
const itselfForFiles = /* @__PURE__ */ forwardRef(() => AttachmentInputForms);
const itselfForSignatureInput = /* @__PURE__ */ forwardRef(() => SignatureInputForms);
const itselfForTimeRange = /* @__PURE__ */ forwardRef(() => TimeRangeForms);

// A text the input never holds, so the next value is always taken as new.
const FORGOTTEN = '\u0000';

/**
 * Validates again when the reason changes without the form writing, as when a limit changes or a
 * record is found missing.
 */
function watchReason(input: { reason: string }, revalidate: () => void): void {
  let { reason } = input;
  Object.defineProperty(input, 'reason', {
    get: () => reason,
    set: (next: string) => {
      if (next === reason) return;
      reason = next;
      queueMicrotask(revalidate);
    },
  });
}

/**
 * What the dates and times have in common. It names no component: each one is asked for only by its own
 * directive, or an application that uses one in a form would receive all of them.
 */
@Directive()
abstract class DateForms implements ControlValueAccessor, Validator {
  protected abstract readonly input:
    DateInput | DateTimeInput | TimeInput | TimeSelect | DateRangeInput;
  private readonly view = inject(ChangeDetectorRef);

  writeValue(value: unknown): void {
    // A form writes only what the application asks for, such as a reset over an unfinished date.
    this.input.sent = '';
    this.input.received = this.input.known = FORGOTTEN;
    this.input.value = value;
    this.refresh();
    // The text the component made of it. A reset of the form goes back to it.
    const { known, link } = this.input;
    (link as { written?: unknown }).written = known;
  }

  registerOnChange(report: (value: unknown) => void): void {
    this.input.onValueChange.subscribe((change: { value: unknown }) => report(change.value));
  }

  registerOnTouched(touch: () => void): void {
    this.input.onBlur.subscribe(() => touch());
  }

  registerOnValidatorChange(revalidate: () => void): void {
    watchReason(this.input, revalidate);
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

/** Connects the Date Input to `ngModel` and to reactive forms. */
@Directive({
  selector: 'lu-date-input[ngModel], lu-date-input[formControl], lu-date-input[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itself, multi: true },
    { provide: NG_VALIDATORS, useExisting: itself, multi: true },
  ],
})
export class DateInputForms extends DateForms {
  protected readonly input = inject(DateInput, { self: true });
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
export class DateTimeInputForms extends DateForms {
  protected readonly input = inject(DateTimeInput, { self: true });
}

/** The same for the Time Input. */
@Directive({
  selector: 'lu-time-input[ngModel], lu-time-input[formControl], lu-time-input[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForTime, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForTime, multi: true },
  ],
})
export class TimeInputForms extends DateForms {
  protected readonly input = inject(TimeInput, { self: true });
}

/** The same for the Time Select. */
@Directive({
  selector: 'lu-time-select[ngModel], lu-time-select[formControl], lu-time-select[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForSelect, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForSelect, multi: true },
  ],
})
export class TimeSelectForms extends DateForms {
  protected readonly input = inject(TimeSelect, { self: true });
}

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
export class DateRangeInputForms extends DateForms {
  protected readonly input = inject(DateRangeInput, { self: true });
}

/** What the forms need from the other components. */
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

/** What the others have in common, without naming any of them, as above. */
@Directive()
abstract class ChooserForms implements ControlValueAccessor, Validator {
  /** Name of the error of the control. */
  protected readonly error: string = 'lookup';
  protected abstract readonly input: Chooser;
  private readonly view = inject(ChangeDetectorRef);
  private resetting = false;
  private readonly host = inject(ElementRef).nativeElement as HTMLElement;
  private root: Node = this.host;
  /** The last reset of a form around the control. */
  private reset?: Event;
  private readonly hear = (event: Event) => (this.reset = event);

  // A reset is heard where the control is: inside a shadow root, `window.event` does not tell of it.
  // Capturing, it comes before the listener of the form, which writes the values.
  ngAfterViewChecked(): void {
    // The page of a server has no `getRootNode`, and no reset either.
    const root = this.host.getRootNode?.();
    if (!root || root === this.root) return;
    this.ngOnDestroy();
    this.root = root;
    root.addEventListener('reset', this.hear, true);
  }

  ngOnDestroy(): void {
    this.root.removeEventListener('reset', this.hear, true);
  }

  writeValue(value: unknown): void {
    // After the reset button of the form, the component resets itself too, and what it then reports
    // is what the form has just written: not something the person did.
    // The event has a phase only while it is being dispatched.
    if (this.reset?.eventPhase) {
      this.resetting = true;
      // After the one the component waits for.
      setTimeout(() => setTimeout(() => (this.resetting = false)));
    }
    this.input.value = value;
    write(this.input, value);
    this.view.markForCheck();
  }

  registerOnChange(report: (value: unknown) => void): void {
    this.input.onValueChange.subscribe((change) => {
      if (!this.resetting) report(change.value);
    });
  }

  registerOnTouched(touch: () => void): void {
    this.input.onBlur.subscribe(() => touch());
  }

  registerOnValidatorChange(revalidate: () => void): void {
    watchReason(this.input, revalidate);
  }

  setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
    this.input.ngOnChanges({});
    this.view.markForCheck();
  }

  validate(): ValidationErrors | null {
    return this.input.reason ? { [this.error]: this.input.reason } : null;
  }
}

/** Connects the Lookup to `ngModel` and to reactive forms. */
@Directive({
  selector: 'lu-lookup[ngModel], lu-lookup[formControl], lu-lookup[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForLookup, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForLookup, multi: true },
  ],
})
export class LookupForms extends ChooserForms {
  protected readonly input = inject(Lookup, { self: true }) as unknown as Chooser;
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
export class TagInputForms extends ChooserForms {
  protected readonly input = inject(TagInput, { self: true }) as unknown as Chooser;
}

/** The same for the Masked Input. */
@Directive({
  selector:
    'lu-masked-input[ngModel], lu-masked-input[formControl], lu-masked-input[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForMask, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForMask, multi: true },
  ],
})
export class MaskedInputForms extends ChooserForms {
  protected readonly input = inject(MaskedInput, { self: true }) as unknown as Chooser;
  protected override readonly error = 'mask';
}
/** The same for the Number Input. */
@Directive({
  selector:
    'lu-number-input[ngModel], lu-number-input[formControl], lu-number-input[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForNumber, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForNumber, multi: true },
  ],
})
export class NumberInputForms extends ChooserForms {
  protected readonly input = inject(NumberInput, { self: true }) as unknown as Chooser;
  protected override readonly error = 'number';
}
/** The same for the Attachment Input. */
@Directive({
  selector:
    'lu-attachment-input[ngModel], lu-attachment-input[formControl], lu-attachment-input[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForFiles, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForFiles, multi: true },
  ],
})
export class AttachmentInputForms extends ChooserForms {
  protected readonly input = inject(AttachmentInput, { self: true }) as unknown as Chooser;
  protected override readonly error = 'attachment';
}
/** The same for the Time Range. */
@Directive({
  selector: 'lu-time-range[ngModel], lu-time-range[formControl], lu-time-range[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForTimeRange, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForTimeRange, multi: true },
  ],
})
export class TimeRangeForms extends ChooserForms {
  protected readonly input = inject(TimeRange, { self: true }) as unknown as Chooser;
  protected override readonly error = 'time';
}

/** The same for the Signature Input. */
@Directive({
  selector:
    'lu-signature-input[ngModel], lu-signature-input[formControl], lu-signature-input[formControlName]',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: itselfForSignatureInput, multi: true },
    { provide: NG_VALIDATORS, useExisting: itselfForSignatureInput, multi: true },
  ],
})
export class SignatureInputForms extends ChooserForms {
  protected readonly input = inject(SignatureInput, { self: true }) as unknown as Chooser;
  protected override readonly error = 'signature';
}
