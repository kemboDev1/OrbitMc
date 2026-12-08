import { ChevronDown, Globe } from 'lucide-react';
import { language, useI18n } from '../i18n';
import { SUPPORTED_LANGUAGES, type Lang } from '../i18n/languages';

export function LanguageSelect({ variant = 'pill', compact = false }: { variant?: 'pill' | 'settings'; compact?: boolean }) {
  const { t, lang } = useI18n();

  return (
    <label className={`lang-select-wrap lang-select-${variant}${compact ? ' lang-select-compact' : ''}`} aria-label={t('landingLanguage')}>
      <Globe size={variant === 'settings' ? 15 : 13} />
      {compact && <span className="lang-select-compact-code" aria-hidden="true">{lang.toUpperCase()}</span>}
      <select
        className={`lang-select${compact ? ' lang-select-native-compact' : ''}`}
        aria-label={t('landingLanguage')}
        value={lang}
        onChange={(e) => language.set(e.target.value as Lang)}
      >
        {SUPPORTED_LANGUAGES.map((item) => (
          <option key={item.code} value={item.code}>
            {variant === 'settings' ? `${item.label} (${item.short})` : `${item.short} · ${item.label}`}
          </option>
        ))}
      </select>
      {compact && <ChevronDown className="lang-select-compact-chevron" size={14} aria-hidden="true" />}
    </label>
  );
}
