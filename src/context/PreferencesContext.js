// Centralized User Preferences Context (Persisted Visibility Controls)
// Governed by AGENTS.md & GEMINI.md - Zero Raw Colors, Zero Emojis

import React, {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
} from 'react';

const MAP_VISIBILITY_KEY = '@khadamat_pref_show_own_on_map';
const FEED_VISIBILITY_KEY = '@khadamat_pref_show_own_in_feed';

function readStoredBool(key, fallback = false) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const val = window.localStorage.getItem(key);
      if (val === 'true') return true;
      if (val === 'false') return false;
    }
  } catch (_) {}
  return fallback;
}

function writeStoredBool(key, value) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value ? 'true' : 'false');
    }
  } catch (_) {}
}

const PreferencesContext = createContext({
  showMyRequestsOnMap: false,
  showMyRequestsInFeed: false,
  setShowMyRequestsOnMap: () => {},
  setShowMyRequestsInFeed: () => {},
});

export const PreferencesProvider = ({ children }) => {
  const [showMyRequestsOnMap, setMapState] = useState(() =>
    readStoredBool(MAP_VISIBILITY_KEY, false)
  );
  const [showMyRequestsInFeed, setFeedState] = useState(() =>
    readStoredBool(FEED_VISIBILITY_KEY, false)
  );

  const setShowMyRequestsOnMap = useCallback((nextVal) => {
    const boolVal = Boolean(nextVal);
    setMapState(boolVal);
    writeStoredBool(MAP_VISIBILITY_KEY, boolVal);
  }, []);

  const setShowMyRequestsInFeed = useCallback((nextVal) => {
    const boolVal = Boolean(nextVal);
    setFeedState(boolVal);
    writeStoredBool(FEED_VISIBILITY_KEY, boolVal);
  }, []);

  const value = useMemo(
    () => ({
      showMyRequestsOnMap,
      showMyRequestsInFeed,
      setShowMyRequestsOnMap,
      setShowMyRequestsInFeed,
    }),
    [
      showMyRequestsOnMap,
      showMyRequestsInFeed,
      setShowMyRequestsOnMap,
      setShowMyRequestsInFeed,
    ]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => useContext(PreferencesContext);
