// App Entry Point (Pure JavaScript React Native)
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis
// Fully synced dynamic design tokens & Centralized Authentication

import React, { useMemo } from 'react';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  NavigationContainer,
  createNavigationContainerRef,
  DefaultTheme,
  DarkTheme,
} from '@react-navigation/native';
import { LocalizationProvider } from './src/context/LocalizationContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { PreferencesProvider } from './src/context/PreferencesContext';
import { THEME_CONFIG } from './src/theme/colors';
import { AuthProvider } from './src/context/AuthContext';
import { AppNavigator, getInitialRoute } from './src/navigation/AppNavigator';
import { AuthDropdownSheet } from './src/components/common/AuthDropdownSheet';
import { ErrorBoundary } from './src/components/common/ErrorBoundary';
import { LiveToastBanner } from './src/components/common/LiveToastBanner';

const navigationRef = createNavigationContainerRef();

function NavigationWithDynamicTheme() {
  const { colors, isDark, themeMode } = useTheme();

  const navTheme = useMemo(() => {
    const baseTheme = isDark ? DarkTheme : DefaultTheme;
    return {
      ...baseTheme,
      dark: isDark,
      colors: {
        ...baseTheme.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.textPrimary,
        border: colors.border,
        notification: colors.status.emergency,
      },
    };
  }, [colors, isDark]);

  const linking = useMemo(
    () => ({
      prefixes: ['/', 'http://localhost:8081', 'https://khadamat.app'],
      config: {
        screens: {
          Home: '',
          Map: 'map',
          RequestEmergency: 'request-emergency',
          RadarOffers: 'radar-offers',
          ActiveOrder: 'active-order',
          OrderHistory: 'order-history',
          UserProfile: 'profile',
          VolunteerCenters: 'volunteer',
          Messages: 'messages',
        },
      },
    }),
    []
  );

  const handleStateChange = (state) => {
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && state) {
        const route = state.routes[state.index];
        if (route?.name) {
          window.sessionStorage?.setItem('khadamat_last_screen', route.name);
          const screenPaths = {
            Home: '/',
            Map: '/map',
            RequestEmergency: '/request-emergency',
            RadarOffers: '/radar-offers',
            ActiveOrder: '/active-order',
            OrderHistory: '/order-history',
            UserProfile: '/profile',
            VolunteerCenters: '/volunteer',
            Messages: '/messages',
          };
          const newPath = screenPaths[route.name] || '/';
          if (window.location.pathname !== newPath) {
            window.history.replaceState(null, '', newPath);
          }
        }
      }
    } catch (_) {}
  };

  const initialRoute = useMemo(() => getInitialRoute(), []);

  return (
    <>
      <StatusBar style={THEME_CONFIG.statusBar[themeMode] || THEME_CONFIG.statusBar.light} />
      <NavigationContainer
        ref={navigationRef}
        theme={navTheme}
        linking={Platform.OS === 'web' ? linking : undefined}
        onStateChange={handleStateChange}
      >
        <AppNavigator initialRoute={initialRoute} />
      </NavigationContainer>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider>
          <LocalizationProvider>
            <PreferencesProvider>
              <AuthProvider>
                <NavigationWithDynamicTheme />
                <LiveToastBanner navigationRef={navigationRef} />
                <AuthDropdownSheet />
              </AuthProvider>
            </PreferencesProvider>
          </LocalizationProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
