export type ToastKind = 'success' | 'info' | 'warning' | 'error';

export interface ToastOptions {
  text?: string;
  title?: string;
  kind?: ToastKind;
  /** Milliseconds on the screen. `0` keeps it until closed, as errors and messages with an action are. */
  duration?: number;
  action?: { label: string; run(): void };
  /** Anything the template of the application needs. */
  data?: unknown;
}

/** A message on the screen or waiting its turn. */
export interface ToastMessage extends ToastOptions {
  id: number;
  kind: ToastKind;
  text: string;
  /** How many times the same message was shown. */
  count: number;
}

export interface ToastHandle {
  update(next: ToastOptions): void;
  close(): void;
}

export interface ToasterProps {
  position?: 'top' | 'top-start' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end';
  /** Messages shown at the same time. The others wait. */
  limit?: number;
  /** Time of the messages that do not say their own. */
  duration?: number;
  /** Content of each message. */
  renderMessage?: (message: ToastMessage) => Node | string;
  locale?: string;
  /** Replaces the built-in texts. */
  texts?: Partial<Record<ToastKind | 'close' | 'messages', string>>;
  rootClass?: string;
}
