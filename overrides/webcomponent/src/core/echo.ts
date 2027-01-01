// The Web Components ignore late values before a component receives them. See src/core/element.ts.
export function noteSent(): void {}

export function isLate(): boolean {
  return false;
}

export function forgetSent(): void {}
