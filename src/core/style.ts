/** CSS declarations, as text or as an object such as `{ borderRadius: 8 }`. */
export type Style = string | Record<string, string | number>;

export const joinClasses = (own: string, added?: string): string =>
  added ? `${own} ${added}` : own;

/** Applied through the element, because each framework writes styles in its own way. */
export function applyStyle(element: HTMLElement | null | undefined, style?: Style): void {
  const target = element?.style;
  if (!target) return;
  target.cssText = typeof style === 'string' ? style : '';
  if (typeof style !== 'object') return;
  for (const [key, value] of Object.entries(style)) {
    const name = key.startsWith('--') ? key : key.replace(/[A-Z]/g, '-$&').toLowerCase();
    // Read as a style sheet would, so that `!important` is understood.
    target.cssText += `;${name}:${value}`;
    // The browser refuses a number without a unit where a length is expected.
    if (value === +value && !target.getPropertyValue(name)) {
      target.setProperty(name, value + 'px');
    }
  }
}
