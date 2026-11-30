// Centralized Dynamic Theme Context (Light / Dark Mode + Persistence)
// Driven 100% by src/theme/colors.js (THEME_CONFIG, THEMES, getThemeColors)

import React, {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
} from 'react';
import {
  colors,
  THEME_CONFIG,
  THEMES,
  getThemeColors,
} from '../theme/colors';

function getInitialThemeMode() {
  const { dark, light } = THEME_CONFIG.modes;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(THEME_CONFIG.storageKey);
      if (saved === dark || saved === light) {
        return saved;
      }
    }
  } catch (_) {}
  return THEME_CONFIG.defaultMode;
}

const initialMode = THEME_CONFIG.defaultMode;
const initialIsDark = initialMode === THEME_CONFIG.modes.dark;

const ThemeContext = createContext({
  colors,
  palette: THEMES[initialMode] || THEMES[THEME_CONFIG.modes.light],
  themeConfig: THEME_CONFIG,
  themeMode: initialMode,
  isDark: initialIsDark,
  setThemeMode: () => {},
  toggleTheme: () => {},
  setPalette: () => {},
});

export const ThemeProvider = ({ children }) => {
  const [themeMode, setThemeModeState] = useState(getInitialThemeMode);
  const [customBrandOverrides, setCustomBrandOverrides] = useState(null);

  const isDark = themeMode === THEME_CONFIG.modes.dark;

  const persistMode = (nextMode) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(THEME_CONFIG.storageKey, nextMode);
      }
    } catch (_) {}
  };

  const setThemeMode = useCallback((nextMode) => {
    const { dark, light } = THEME_CONFIG.modes;
    const normalized = nextMode === dark ? dark : light;
    setThemeModeState(normalized);
    persistMode(normalized);
  }, []);

  const toggleTheme = useCallback(() => {
    const { dark, light } = THEME_CONFIG.modes;
    setThemeModeState((prev) => {
      const next = prev === dark ? light : dark;
      persistMode(next);
      return next;
    });
  }, []);

  const currentPalette = useMemo(() => {
    const base = THEMES[themeMode] || THEMES[THEME_CONFIG.defaultMode];
    return customBrandOverrides ? { ...base, ...customBrandOverrides } : base;
  }, [themeMode, customBrandOverrides]);

  const dynamicColors = useMemo(() => {
    return getThemeColors(themeMode, customBrandOverrides);
  }, [themeMode, customBrandOverrides]);

  useEffect(() => {
    try {
      if (typeof document !== 'undefined' && document.body) {
        document.body.style.backgroundColor = dynamicColors.background;
      }
    } catch (_) {}
  }, [dynamicColors.background]);

  const value = useMemo(
    () => ({
      colors: dynamicColors,
      palette: currentPalette,
      themeConfig: THEME_CONFIG,
      themeMode,
      isDark,
      setThemeMode,
      toggleTheme,
      setPalette: setCustomBrandOverrides,
    }),
    [dynamicColors, currentPalette, themeMode, isDark, setThemeMode, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
