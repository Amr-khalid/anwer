// Centralized Authentication Context
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis
// Supports Guest Browsing Mode & Action Interception (Publish / Offer)

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
} from 'react';
import { authService } from '../services/authService';
import { api } from '../services/api';

const USER_STORAGE_KEY = '@khadamat_auth_user';
const TOKEN_STORAGE_KEY = '@khadamat_auth_token';

const AuthContext = createContext({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  isAuthModalVisible: false,
  authModalReason: 'publish',
  requireAuth: () => {},
  showAuthModal: () => {},
  hideAuthModal: () => {},
  login: async () => {},
  register: async () => {},
  logout: () => {},
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);
  const [authModalReason, setAuthModalReason] = useState('publish');

  // Callback to execute after successful authentication
  const pendingActionRef = useRef(null);

  // Load persisted session on initial mount
  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const savedToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
        const savedUser = window.localStorage.getItem(USER_STORAGE_KEY);
        if (savedToken) {
          setToken(savedToken);
          api.setToken(savedToken);
        }
        if (savedUser) {
          setUser(JSON.parse(savedUser));
        }
      }
    } catch (e) {}
  }, []);

  const saveSession = (userData, userToken) => {
    setUser(userData);
    setToken(userToken);
    if (userToken) {
      api.setToken(userToken);
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        if (userToken) {
          window.localStorage.setItem(TOKEN_STORAGE_KEY, userToken);
        }
        if (userData) {
          window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
        }
      }
    } catch (e) {}
  };

  const clearSession = () => {
    setUser(null);
    setToken(null);
    api.setToken(null);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.localStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch (e) {}
  };

  /**
   * Action Interceptor: If user is authenticated, executes action immediately.
   * Otherwise, opens the top dropdown auth sheet with blur backdrop.
   */
  const requireAuth = useCallback(
    (actionCallback, reason = 'publish') => {
      if (user && token) {
        if (actionCallback) actionCallback();
        return true;
      }
      pendingActionRef.current = actionCallback || null;
      setAuthModalReason(reason);
      setIsAuthModalVisible(true);
      return false;
    },
    [user, token]
  );

  const showAuthModal = useCallback((onSuccess, reason = 'publish') => {
    pendingActionRef.current = onSuccess || null;
    setAuthModalReason(reason);
    setIsAuthModalVisible(true);
  }, []);

  const hideAuthModal = useCallback(() => {
    setIsAuthModalVisible(false);
    pendingActionRef.current = null;
  }, []);

  const login = useCallback(
    async (identifier, password) => {
      setIsLoading(true);
      try {
        const res = await authService.login(identifier, password);
        if (res?.success) {
          saveSession(res.data, res.token);
          setIsAuthModalVisible(false);

          if (pendingActionRef.current) {
            const cb = pendingActionRef.current;
            pendingActionRef.current = null;
            setTimeout(() => {
              cb(res.data);
            }, 300);
          }
          return { success: true, user: res.data };
        }
        return { success: false, error: res?.error || 'فشل تسجيل الدخول' };
      } catch (err) {
        return {
          success: false,
          error: err.message || 'بيانات الدخول غير صحيحة، يرجى المحاولة ثانية',
        };
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const register = useCallback(
    async (userData) => {
      setIsLoading(true);
      try {
        const res = await authService.register(userData);
        if (res?.success) {
          saveSession(res.data, res.token);
          setIsAuthModalVisible(false);

          if (pendingActionRef.current) {
            const cb = pendingActionRef.current;
            pendingActionRef.current = null;
            setTimeout(() => {
              cb(res.data);
            }, 300);
          }
          return { success: true, user: res.data };
        }
        return { success: false, error: res?.error || 'فشل إنشاء الحساب' };
      } catch (err) {
        return {
          success: false,
          error: err.message || 'فشل إنشاء الحساب، يرجى المحاولة ثانية',
        };
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const updateUser = useCallback((updatedUserData) => {
    setUser((prev) => {
      const merged = { ...(prev || {}), ...updatedUserData };
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(merged));
        }
      } catch (e) {}
      return merged;
    });
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isLoading,
        isAuthModalVisible,
        authModalReason,
        requireAuth,
        showAuthModal,
        hideAuthModal,
        login,
        register,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

