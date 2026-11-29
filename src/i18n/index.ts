import { useCallback, useEffect } from 'react';
import en from './en';
import ru from './ru';
import uz from './uz';
import { EXTRA_LOCALES } from './locales';
import { isLang, type Lang } from './languages';
import { createStore } from '../lib/store';

export const language = createStore<Lang>('en', 'sado:lang', isLang);

type Widen<T> = T extends string ? string : T extends object ? { [K in keyof T]: Widen<T[K]> } : T;
type Strings = Widen<typeof en>;
export type Key = keyof Strings;

function lookupKey(source: unknown, key: string): string | undefined {
  let value: unknown = source;
  for (const part of key.split('.')) {
    if (!value || typeof value !== 'object') return undefined;
    value = (value as Record<string, unknown>)[part];
  }
  return typeof value === 'string' ? value : undefined;
}

export function useI18n() {
  const lang = language.use();
  const dict: unknown = lang === 'ru' ? ru : lang === 'uz' ? uz : lang === 'en' ? en : (EXTRA_LOCALES[lang] ?? en);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const t = useCallback((key: string, values?: Record<string, string | number>): string => {
    const raw = lookupKey(dict, key) ?? lookupKey(en, key);
    if (typeof raw !== 'string') return key;
    return raw.replace(/\{([\w]+)\}/g, (_match, name: string) => String(values?.[name] ?? `{${name}}`));
  }, [dict]);
  return { t, lang, setLanguage: language.set };
}
