// Centralized Localization Context
// Governed by AGENTS.md & GEMINI.md - Instant Bilingual Switching (AR / EN)
// LocalStorage & AsyncStorage Persistence for User Language Selection

import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import { strings } from '../locales/strings';

const STORAGE_KEY = '@khadamat_user_locale';

/**
 * Universal Storage Helper: Synchronous check for Web localStorage
 */
const getInitialLocale = () => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved =
        window.localStorage.getItem(STORAGE_KEY) ||
        window.localStorage.getItem('user_locale') ||
        window.localStorage.getItem('locale') ||
        window.localStorage.getItem('language');
      if (saved && (saved === 'ar' || saved === 'en')) {
        return saved;
      }
    }
  } catch (e) {}
  return 'ar';
};

/**
 * Universal Storage Helper: Persistent write to localStorage & AsyncStorage
 */
const persistLocale = async (newLocale) => {
  // 1. Web LocalStorage (Synchronous & Immediate)
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, newLocale);
      window.localStorage.setItem('user_locale', newLocale);
      window.localStorage.setItem('locale', newLocale);
      window.localStorage.setItem('language', newLocale);
    }
  } catch (e) {}

  // 2. React Native AsyncStorage (Native iOS / Android)
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    if (AsyncStorage && AsyncStorage.setItem) {
      await AsyncStorage.setItem(STORAGE_KEY, newLocale);
    }
  } catch (e) {}
};

/**
 * Universal Storage Helper: Asynchronous read for Native environments
 */
const readNativeLocale = async () => {
  try {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    if (AsyncStorage && AsyncStorage.getItem) {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved && (saved === 'ar' || saved === 'en')) {
        return saved;
      }
    }
  } catch (e) {}
  return null;
};

const LocalizationContext = createContext({
  locale: 'ar',
  isRTL: true,
  t: (key) => key,
  toggleLocale: () => {},
  setLocale: () => {},
});

export const LocalizationProvider = ({ children }) => {
  const [locale, setLocaleState] = useState(getInitialLocale);

  // Hydrate from native storage if initial was default
  useEffect(() => {
    let isMounted = true;
    async function hydrate() {
      const nativeSaved = await readNativeLocale();
      if (isMounted && nativeSaved && nativeSaved !== locale) {
        setLocaleState(nativeSaved);
      }
    }
    hydrate();
    return () => {
      isMounted = false;
    };
  }, []);

  const setLocale = useCallback((newLocale) => {
    if (strings[newLocale]) {
      setLocaleState(newLocale);
      persistLocale(newLocale);
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next = prev === 'ar' ? 'en' : 'ar';
      persistLocale(next);
      return next;
    });
  }, []);

  const isRTL = locale === 'ar';

  const t = useCallback(
    (keyPath) => {
      const keys = keyPath.split('.');
      let result = strings[locale];
      for (const k of keys) {
        if (!result || result[k] === undefined) {
          // Fallback to Arabic if missing in current locale
          let fallback = strings.ar;
          for (const fbKey of keys) {
            if (!fallback || fallback[fbKey] === undefined) {
              return keyPath;
            }
            fallback = fallback[fbKey];
          }
          return fallback;
        }
        result = result[k];
      }
      return result;
    },
    [locale]
  );

  const value = useMemo(
    () => ({
      locale,
      isRTL,
      t,
      toggleLocale,
      setLocale,
    }),
    [locale, isRTL, t, toggleLocale, setLocale]
  );

  return (
    <LocalizationContext.Provider value={value}>
      {children}
    </LocalizationContext.Provider>
  );
};

export const useLocalization = () => useContext(LocalizationContext);
