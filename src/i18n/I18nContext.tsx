import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  UI_STRINGS,
  detectInitialLocale,
  formatTemplate,
  type TranslationKey,
} from './translations';
import type { Locale } from './types';

const STORAGE_KEY = 'ddchess_lang_v1';

function isValidLocale(value: unknown): value is Locale {
  return value === 'ru' || value === 'uk' || value === 'en' || value === 'tok';
}

function loadInitialLocale(): Locale {
  if (typeof localStorage !== 'undefined') {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isValidLocale(saved)) return saved;
    } catch {
      // Ignore storage access errors
    }
  }
  const navLang =
    typeof navigator !== 'undefined' ? navigator.language : undefined;
  return detectInitialLocale(navLang);
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(loadInitialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>): string => {
      const dict = UI_STRINGS[locale];
      const raw = dict[key] ?? UI_STRINGS.ru[key];
      return formatTemplate(raw, vars);
    },
    [locale]
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      document.title = t('app.pageTitle');
    }
  }, [locale, t]);

  const value = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
