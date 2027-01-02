import type { EntryProps } from '../core/entry';
import type { Addon } from '../core/picker';
import type { Style } from '../core/style';
import type { AttachmentTexts } from './texts';

export type { Addon, AttachmentTexts, Style };

/** A file the application already has. */
export interface SavedFile {
  id: string | number;
  name: string;
  size?: number;
  type?: string;
  /** Where it can be opened. Images are previewed from it. */
  url?: string;
  /** `false` keeps the person from removing it. */
  removable?: boolean;
}

export type AttachmentStatus = 'waiting' | 'sending' | 'ready' | 'failed' | 'canceled';

/** A new or a saved file of the list. */
export interface Attachment {
  id: string | number;
  name: string;
  size?: number;
  type: string;
  status: AttachmentStatus;
  /** From 0 to 1, while it is sent. */
  progress: number;
  /** The file chosen now. */
  file?: File;
  /** The description of a file the application already had. */
  saved?: SavedFile;
  /** What the upload function returned. */
  result?: unknown;
  /** The image was made smaller before being taken. */
  reduced?: boolean;
}

export type RefusalReason =
  'type' | 'size' | 'total' | 'count' | 'empty' | 'folder' | 'repeated' | 'content' | 'photo';

export interface Refusal {
  name: string;
  file?: File;
  reason: RefusalReason;
  message: string;
}

/** Why the content is not ready to be sent. */
export type AttachmentReason = 'required' | 'sending' | 'failed';

export interface AttachmentChange {
  /** The files, or `null` while they are not ready to be sent. */
  value: Attachment[] | null;
  /** The files of the list, in any state. */
  files: Attachment[];
  reason: AttachmentReason | null;
}

export interface UploadControl {
  /** Tells how much was sent, from 0 to 1. */
  progress(fraction: number): void;
  signal: AbortSignal;
}

/** What `photo()` gives: the camera and the treatment of images. */
export interface PhotoHandling {
  /** Adds what is needed to the page, and gives the function that removes it. */
  attach(parts: PhotoParts): () => void;
  prepare(file: File): Promise<{ file: File; reduced: boolean }>;
}

export interface PhotoParts {
  container: HTMLElement;
  field: HTMLInputElement;
  zone: HTMLElement;
  label: string;
  take(files: File[]): void;
}

export interface AttachmentView {
  files: Attachment[];
  remove(file: Attachment): void;
  retry(file: Attachment): void;
  cancel(file: Attachment): void;
}

export interface AttachmentInputProps extends Omit<
  EntryProps,
  'placeholder' | 'fieldClass' | 'fieldStyle' | 'addons'
> {
  /** The files already saved. */
  value?: (SavedFile | Attachment)[] | null;
  /** When it changes, the input is emptied, as with `value = null`. */
  resetKey?: string | number;
  multiple?: boolean;
  /** As in the native input, such as `image/*,.pdf`. */
  accept?: string;
  /** Limits, in bytes. */
  maxSize?: number;
  maxTotalSize?: number;
  maxFiles?: number;
  /** Sends one file. Without it, the files go with the form. */
  upload?: (file: File, control: UploadControl) => Promise<unknown>;
  /** Looks at the content of a file. A text refuses it with that message, and `false` refuses it. */
  check?: (file: File) => boolean | string | void | Promise<boolean | string | void>;
  /** Says whether two files are the same. By default: name, size and date. */
  same?: (one: File, other: File) => boolean;
  /** Accepts a file that is already in the list. */
  allowRepeated?: boolean;
  /** Asked before a file is removed. `false` keeps it. */
  beforeRemove?: (file: Attachment) => boolean | void | Promise<boolean | void>;
  photo?: PhotoHandling;
  /** Content of each file of the list. */
  renderItem?: (file: Attachment, state: { status: AttachmentStatus }) => Node | string;
  /** Replaces the whole list. */
  renderList?: (view: AttachmentView) => Node;
  texts?: Partial<AttachmentTexts>;
  onValueChange?: (change: AttachmentChange) => void;
  onChange?: (change: AttachmentChange) => void;
  onRefuse?: (refusal: Refusal) => void;
}
