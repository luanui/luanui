/** Languages with built-in texts. */
export type Language = 'en' | 'pt' | 'es';

/** The language of a locale, or of the browser without one. English when there are no texts for it. */
export function languageOf(locale?: string): Language {
  const code = (locale || navigator.language).slice(0, 2).toLowerCase();
  return code === 'pt' || code === 'es' ? code : 'en';
}
