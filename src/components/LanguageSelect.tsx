import { Globe } from 'lucide-react';
import { language, useI18n } from '../i18n';
import { SUPPORTED_LANGUAGES, type Lang } from '../i18n/languages';

export function LanguageSelect({ variant = 'pill' }: { variant?: 'pill' | 'settings' }) {
  const { t, lang } = useI18n();

  return (
    <label className={`lang-select-wrap lang-select-${variant}`} aria-label={t('landingLanguage')}>
      <Globe size={variant === 'settings' ? 15 : 13} />
      <select
        className="lang-select"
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
    </label>
  );
}
