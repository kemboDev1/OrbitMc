export const SUPPORTED_LANGUAGES = [
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'uz', short: 'UZ', label: 'O‘zbekcha' },
  { code: 'ru', short: 'RU', label: 'Русский' },
  { code: 'es', short: 'ES', label: 'Español' },
  { code: 'fr', short: 'FR', label: 'Français' },
  { code: 'de', short: 'DE', label: 'Deutsch' },
  { code: 'tr', short: 'TR', label: 'Türkçe' },
  { code: 'ar', short: 'AR', label: 'العربية' },
  { code: 'zh', short: 'ZH', label: '中文' },
  { code: 'ja', short: 'JA', label: '日本語' },
  { code: 'ko', short: 'KO', label: '한국어' },
  { code: 'pt', short: 'PT', label: 'Português' },
] as const;

export type Lang = (typeof SUPPORTED_LANGUAGES)[number]['code'];

const LANG_SET = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && LANG_SET.has(value);
}
