import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Language, LocalizedText } from '../types/lab';
import {
  TranslationKey,
  TranslationVars,
  localize,
  translate,
} from './translations';
import {
  getSafeLocalStorage,
  safeStorageGet,
  safeStorageSet,
} from '../utils/safeStorage';
import { stopNarration } from '../utils/voiceNarrator';

const LANG_STORAGE_KEY = 'labcraft_lang_v1';

interface I18nContextValue {
  lang: Language;
  dir: 'rtl' | 'ltr';
  isRtl: boolean;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (key: TranslationKey, vars?: TranslationVars) => string;
  loc: (text: LocalizedText) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

interface I18nProviderProps {
  initialLang?: Language | null;
  children: React.ReactNode;
}

function resolveInitialLanguage(urlLang?: Language | null): Language {
  if (urlLang === 'ar' || urlLang === 'en') {
    return urlLang;
  }
  const saved = safeStorageGet(getSafeLocalStorage(), LANG_STORAGE_KEY);
  if (saved === 'ar' || saved === 'en') {
    return saved;
  }
  // Arabic RTL is the default language
  return 'ar';
}

export function I18nProvider({ initialLang, children }: I18nProviderProps) {
  const [lang, setLangState] = useState<Language>(() =>
    resolveInitialLanguage(initialLang)
  );

  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr';
  const isRtl = lang === 'ar';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    safeStorageSet(getSafeLocalStorage(), LANG_STORAGE_KEY, lang);
  }, [lang, dir]);

  const setLang = useCallback((nextLang: Language) => {
    stopNarration();
    setLangState(nextLang);
  }, []);

  const toggleLang = useCallback(() => {
    stopNarration();
    setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: TranslationVars) =>
      translate(lang, key, vars),
    [lang]
  );

  const loc = useCallback(
    (text: LocalizedText) => localize(text, lang),
    [lang]
  );

  const value = useMemo<I18nContextValue>(
    () => ({ lang, dir, isRtl, setLang, toggleLang, t, loc }),
    [lang, dir, isRtl, setLang, toggleLang, t, loc]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
