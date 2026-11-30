// App Navigator - Mobile Navigation Stack (6 Complete Executive Screens)
// Governed by AGENTS.md & GEMINI.md - Screen Flow Management

import React from 'react';
import { Platform } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors as defaultColors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import { HomeScreen } from '../screens/HomeScreen';
import { RequestEmergencyScreen } from '../screens/RequestEmergencyScreen';
import { RadarOffersScreen } from '../screens/RadarOffersScreen';
import { MapScreen } from '../screens/MapScreen';
import { ActiveOrderScreen } from '../screens/ActiveOrderScreen';
import { OrderHistoryScreen } from '../screens/OrderHistoryScreen';
import { UserProfileScreen } from '../screens/UserProfileScreen';
import { VolunteerCentersScreen } from '../screens/VolunteerCentersScreen';
import { MessagesScreen } from '../screens/MessagesScreen';

const Stack = createNativeStackNavigator();

export const getInitialRoute = () => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const pathname = (window.location.pathname || '').toLowerCase();
    const hash = (window.location.hash || '').toLowerCase();
    const search = (window.location.search || '').toLowerCase();

    if (pathname.includes('/map') || hash.includes('map') || search.includes('screen=map')) {
      return 'Map';
    }
    if (
      pathname.includes('/profile') ||
      hash.includes('profile') ||
      pathname.includes('/user') ||
      search.includes('screen=profile')
    ) {
      return 'UserProfile';
    }
    if (
      pathname.includes('/orders') ||
      pathname.includes('/order-history') ||
      hash.includes('order') ||
      search.includes('screen=orders')
    ) {
      return 'OrderHistory';
    }
    if (pathname.includes('/active') || hash.includes('active') || search.includes('screen=active')) {
      return 'ActiveOrder';
    }
    if (pathname.includes('/radar') || hash.includes('radar') || search.includes('screen=radar')) {
      return 'RadarOffers';
    }
    if (pathname.includes('/messages') || pathname.includes('/chats') || hash.includes('messages') || search.includes('screen=messages')) {
      return 'Messages';
    }
    if (pathname.includes('/volunteer') || hash.includes('volunteer') || search.includes('screen=volunteer')) {
      return 'VolunteerCenters';
    }
    if (pathname.includes('/request') || hash.includes('request') || search.includes('screen=request')) {
      return 'RequestEmergency';
    }

    try {
      const savedScreen = window.sessionStorage?.getItem('khadamat_last_screen');
      if (
        savedScreen &&
        ['Map', 'Messages', 'UserProfile', 'OrderHistory', 'ActiveOrder', 'RadarOffers', 'VolunteerCenters', 'RequestEmergency'].includes(
          savedScreen
        )
      ) {
        return savedScreen;
      }
    } catch (_) {}
  }
  return 'Home';
};

export const AppNavigator = ({ initialRoute }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const initialRouteName = initialRoute || getInitialRoute();

  return (
    <Stack.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {/* 1. Dashboard & Core Pillars */}
      <Stack.Screen name="Home" component={HomeScreen} />

      {/* 2. Full-Screen Interactive City Radar Map */}
      <Stack.Screen name="Map" component={MapScreen} />

      {/* 3. Emergency Customization & Dispatch */}
      <Stack.Screen name="RequestEmergency" component={RequestEmergencyScreen} />

      {/* 4. Nearby Responders Radar & Live Offers */}
      <Stack.Screen name="RadarOffers" component={RadarOffersScreen} />

      {/* 5. Active Live Tracking & NLP Chat */}
      <Stack.Screen name="ActiveOrder" component={ActiveOrderScreen} />

      {/* 6. Order History & Official Invoices */}
      <Stack.Screen name="OrderHistory" component={OrderHistoryScreen} />

      {/* 7. User Profile, KYC Verification & Emergency SOS */}
      <Stack.Screen name="UserProfile" component={UserProfileScreen} />

      {/* 8. Volunteer & Charity Centers Directory (Matching Web App /volunteer) */}
      <Stack.Screen name="VolunteerCenters" component={VolunteerCentersScreen} />

      {/* 9. Conversations & Direct Chat Inbox */}
      <Stack.Screen name="Messages" component={MessagesScreen} />
    </Stack.Navigator>
  );
};
