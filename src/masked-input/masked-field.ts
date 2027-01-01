// The Masked Input: typing in a shape, its rules and its value.
import { createEntry, createReport, createSync } from '../core/entry';
import { erasesForward, isFinished, isOn, keepSelection } from '../core/field';
import { languageOf } from '../core/language';
import { edit, example, fits, parseShapes, readSaved, type Shape, shapeOf, write } from './mask';
import type { MaskedInputChange, MaskedInputProps, MaskedReason } from './types';

const texts = {
  en: {
    incomplete: 'Complete the field.',
    refused: 'This value is not valid.',
    unreadable: 'The saved value could not be read.',
    failed: 'This value could not be checked.',
  },
  pt: {
    incomplete: 'Complete o campo.',
    refused: 'Este valor não é válido.',
    unreadable: 'Não foi possível ler o valor salvo.',
    failed: 'Não foi possível verificar este valor.',
  },
  es: {
    incomplete: 'Complete el campo.',
    refused: 'Este valor no es válido.',
    unreadable: 'No se pudo leer el valor guardado.',
    failed: 'No se pudo verificar este valor.',
  },
};

/** What the component hands to the controller. */
export interface MaskedConfig extends MaskedInputProps {
  /** Told the reason, for the forms of Angular. */
  report?: (reason: string) => void;
}

export function createMaskedInput(container: HTMLElement, field: HTMLInputElement) {
  let config: MaskedConfig = { mask: '' };
  let shapes: Shape[] = [];
  let shaped = '';
  let raw = '';
  // The masked text, which the field may hide.
  let text = '';
  let reason: MaskedReason | '' = '';
  let refusal = '';
  // The text of the field when a keyboard started to compose in it.
  let composing: string | undefined;
  // What each function of the application failed with.
  const failures: Record<string, string> = {};

  const report = createReport<MaskedInputChange>(() => ({
    onValueChange: config.onValueChange,
    // As it is when the person finishes: a new shape may have read the text again since the last key.
    onChange: () => config.onChange?.(change()),
  }));

  /** Once for each content, not on every drawing: an application that draws again would not stop. */
  function fail(source: string, content: string, error: unknown): void {
    if (failures[source] === content) return;
    failures[source] = content;
    config.onError?.(error);
  }

  const delivered = (): string | null => {
    if (reason || !raw) return null;
    return config.deliver === 'masked' ? text : raw;
  };

  /** Says why the text is refused. */
  function check(): void {
    reason = '';
    refusal = '';
    if (!raw) return;
    if (raw.length !== shapeOf(raw, shapes, config.shape).slots.length) {
      reason = 'incomplete';
      return;
    }
    try {
      const answer = config.validate?.(raw);
      if (answer === false || typeof answer === 'string') {
        reason = 'refused';
        refusal = answer || '';
      }
    } catch (error) {
      reason = 'failed';
      fail('validate', raw, error);
    }
  }

  function shown(): string {
    // Also while incomplete or refused, as a document with a mistake is as private.
    const hides = config.displayFormat && !entry.isInside() && raw && reason !== 'unreadable';
    if (!hides) return text;
    try {
      return config.displayFormat!(text, raw);
    } catch (error) {
      fail('displayFormat', text, error);
      return text;
    }
  }

  function paint(): void {
    const value = shown();
    // Writing the same text would move the cursor, and writing over what a keyboard is composing
    // would lose it. A new value of the application is still shown.
    if (field.value !== value && value !== composing) field.value = value;
    const message = reason
      ? config.messages?.[reason] || refusal || texts[languageOf(config.locale)][reason]
      : '';
    entry.apply(config, {
      submitted: delivered() ?? '',
      message,
      unfinished: reason === 'incomplete',
    });
    config.report?.(reason);
  }

  function change(): MaskedInputChange {
    return { value: delivered(), reason: reason || null, text };
  }

  /** Reads a whole text in the current shapes. */
  function load(given: string): void {
    // A form may write before the component has its shape, and the text is read once it arrives.
    const read = shapes.length
      ? readSaved(given, shapes, config.shape, isOn(config.uppercase))
      : null;
    if (read === null) {
      // Shown as it is: cutting it would hide what was saved.
      raw = '';
      text = given;
      reason = given ? 'unreadable' : '';
    } else {
      raw = read;
      text = write(raw, shapeOf(raw, shapes, config.shape));
      check();
    }
  }

  /** A value of the application. */
  function set(value: unknown): void {
    report.forget();
    load(value === null || value === undefined ? '' : String(value));
  }

  const sync = createSync(set, delivered, container);

  const entry = createEntry(container, field, {
    focus: () => keepSelection(field, paint),
    leave() {
      report.commit();
      paint();
    },
    reset() {
      sync.write(sync.initial() ?? '');
      paint();
      report.change(change());
      report.commit();
    },
  });

  const removed = new AbortController();
  const listening = { signal: removed.signal };
  field.addEventListener(
    'input',
    (event) => {
      // The same text is no change, such as when a keyboard only lets go of what it was composing.
      if ((event as InputEvent).isComposing || !shapes.length || field.value === text) return;
      const next = edit(
        {
          raw,
          text,
          value: field.value,
          caret: field.selectionStart!,
          forward: erasesForward(event),
          typed: (event as InputEvent).data?.length,
        },
        shapes,
        config.shape,
        isOn(config.uppercase),
      );
      field.value = next.text;
      field.setSelectionRange(next.caret, next.end ?? next.caret);
      // A change that is not accepted leaves everything as it was, with its reason.
      if (next.raw === raw && next.text === text) return paint();
      sync.edited();
      raw = next.raw;
      text = next.text;
      check();
      paint();
      report.change(change());
      if (isFinished(event, field)) report.commit();
    },
    listening,
  );
  field.addEventListener('compositionstart', () => (composing = field.value), listening);
  field.addEventListener(
    'compositionend',
    () => {
      composing = undefined;
      field.dispatchEvent(new Event('input'));
    },
    listening,
  );
  field.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Enter') report.commit();
    },
    listening,
  );

  return {
    write(value: unknown): void {
      sync.write(value ?? '');
      paint();
    },
    update(next: MaskedConfig): void {
      // A Web Component is on the page before its properties are set.
      // Nor is an empty list of shapes, such as one still loading.
      if (!next.mask?.length) return;
      config = next;
      const key = JSON.stringify([next.mask, isOn(next.uppercase)]);
      const reshaped = key !== shaped;
      if (reshaped) {
        shaped = key;
        shapes = parseShapes(next.mask);
      }
      field.placeholder = next.placeholder ?? example(next.mask);
      field.inputMode = /[A*]/.test(([] as string[]).concat(next.mask).join('').replace(/\\./g, ''))
        ? 'text'
        : 'numeric';
      // What is there is read again in a new shape or under a rule that no longer holds it, and
      // kept as it is when it does not fit.
      const unreadable = reason === 'unreadable';
      if (text && (reshaped || unreadable || !fits(shapeOf(raw, shapes, next.shape), raw)))
        load(unreadable ? text : raw);
      sync.update(next.value);
      if (reason !== 'unreadable') {
        // A new rule may choose another shape, or accept or refuse what is there.
        text = write(raw, shapeOf(raw, shapes, next.shape));
        check();
      }
      paint();
    },
    destroy(): void {
      removed.abort();
      entry.destroy();
    },
  };
}

export interface MaskedLink {
  controller?: ReturnType<typeof createMaskedInput>;
}

// The component reaches its controller through these: some targets lose the type of the link.
export function mountMaskedInput(
  link: MaskedLink,
  container: HTMLElement,
  field: HTMLInputElement,
): void {
  link.controller = createMaskedInput(container, field);
}

export function updateMaskedInput(link: MaskedLink, config: MaskedConfig): void {
  link.controller?.update(config);
}

export function unmountMaskedInput(link: MaskedLink): void {
  link.controller?.destroy();
  link.controller = undefined;
}
