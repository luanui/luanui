/** CSS declarations, as text or as an object such as `{ borderRadius: 8 }`. */
export type Style = string | Record<string, string | number>;

export const joinClasses = (own: string, added?: string): string =>
  added ? `${own} ${added}` : own;

/** Applied through the element, because each framework writes styles in its own way. */
export function applyStyle(element: HTMLElement | null | undefined, style?: Style): void {
  if (!element) return;
  const { style: target } = element;
  target.cssText = typeof style === 'string' ? style : '';
  if (typeof style !== 'object') return;
  for (const [key, value] of Object.entries(style)) {
    const name = key.startsWith('--') ? key : key.replace(/[A-Z]/g, '-$&').toLowerCase();
    target.setProperty(name, String(value));
    // The browser refuses a number without a unit where a length is expected.
    if (typeof value === 'number' && !target.getPropertyValue(name)) {
      target.setProperty(name, `${value}px`);
    }
  }
}
