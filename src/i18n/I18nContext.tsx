import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { AppLanguage } from '../types/game';
import { getLanguageMeta, getUiStrings, type LanguageMeta, type UiStrings } from './index';

export interface I18nContextValue {
  language: AppLanguage;
  meta: LanguageMeta;
  dir: 'rtl' | 'ltr';
  isRtl: boolean;
  ui: UiStrings;
  /** Translate a known UI phrase key, falling back gracefully to the provided Persian text. */
  tKey: (key: keyof UiStrings) => string;
  /** Format numbers using localized digits when appropriate (Persian/Arabic use native digits). */
  fmtNum: (n: number) => string;
  /** Set app language immediately and persist. */
  setLanguage?: (lang: AppLanguage) => void;
}

const DEFAULT_VALUE: I18nContextValue = {
  language: 'fa',
  meta: getLanguageMeta('fa'),
  dir: 'rtl',
  isRtl: true,
  ui: getUiStrings('fa'),
  tKey: (key) => getUiStrings('fa')[key],
  fmtNum: (n) => Math.round(n).toLocaleString('fa-IR'),
};

const I18nContext = createContext<I18nContextValue>(DEFAULT_VALUE);

export interface I18nProviderProps {
  language: AppLanguage;
  onChangeLanguage?: (lang: AppLanguage) => void;
  children: ReactNode;
}

export function I18nProvider({ language, onChangeLanguage, children }: I18nProviderProps) {
  const value = useMemo<I18nContextValue>(() => {
    const safeLang: AppLanguage = language || 'fa';
    const meta = getLanguageMeta(safeLang);
    const ui = getUiStrings(safeLang);
    const localeMap: Record<AppLanguage, string> = {
      fa: 'fa-IR',
      en: 'en-US',
      ar: 'ar-SA',
      tr: 'tr-TR',
      fr: 'fr-FR',
      de: 'de-DE',
      es: 'es-ES',
      ru: 'ru-RU',
      zh: 'zh-CN',
      ja: 'ja-JP',
      ko: 'ko-KR',
      hi: 'hi-IN',
    };
    const locale = localeMap[safeLang] || 'fa-IR';
    return {
      language: safeLang,
      meta,
      dir: meta.dir,
      isRtl: meta.dir === 'rtl',
      ui,
      tKey: (key) => ui[key],
      fmtNum: (n) => {
        try {
          return Math.round(n).toLocaleString(locale);
        } catch {
          return String(Math.round(n));
        }
      },
      setLanguage: onChangeLanguage,
    };
  }, [language, onChangeLanguage]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
