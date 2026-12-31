import type { Style } from '../core/style';

export type { Style };

/** A point of a line, in a space of 600 by 240 units, whatever the size on the screen. */
export type SignaturePoint = [x: number, y: number];

export type SignatureLine = SignaturePoint[];

export type SignatureMethod = 'drawn' | 'typed';

export interface SignatureValue {
  /** The address of the image. What is made here is a PNG data address. */
  image: string;
  method: SignatureMethod;
  /** The typed name, when `method` is `typed`. */
  name?: string;
  /** The lines that were drawn, when `lines` is on. */
  lines?: SignatureLine[];
}

export type SignatureReason = 'required';

export interface SignatureInputChange {
  /**
   * The signature, or `null` while there is none. A saved one comes back as it was given, which may
   * be an address, only when the form is reset.
   */
  value: SignatureValue | string | null;
  reason: SignatureReason | null;
}

export interface SignatureTexts {
  /** Name of the component, when the field has no label. */
  signature: string;
  empty: string;
  signed: string;
  undo: string;
  clear: string;
  /** The button that changes to typing, and the field where the name is typed. */
  type: string;
  /** The button that changes back to drawing. */
  draw: string;
  /** Shown on the empty area, and as the message of a missing signature. */
  required: string;
}

export interface SignatureInputProps {
  /** A saved signature: the object delivered before, or the address of its image. */
  value?: SignatureValue | string | null;
  /** Lets the person type their name instead of drawing. */
  allowTyping?: boolean;
  /** Also delivers the lines that were drawn. */
  lines?: boolean;
  /** Length the lines need to be a signature, in the units of the lines. 60 by default. */
  minLength?: number;
  name?: string;
  inputId?: string;
  describedBy?: string;
  locale?: string;
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  invalid?: boolean;
  rootClass?: string;
  rootStyle?: Style;
  texts?: Partial<SignatureTexts>;
  onValueChange?: (change: SignatureInputChange) => void;
  onChange?: (change: SignatureInputChange) => void;
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
  onError?: (error: unknown) => void;
}
