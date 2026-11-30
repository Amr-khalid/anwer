// BottomTabBar - Executive Floating Dock Navigation Bar
// Governed by AGENTS.md & GEMINI.md - 48dp Minimum Touch Targets, Zero Raw Hex, Zero Emojis, Zero Hardcoded Strings
// Balanced 5-Destination Executive Architecture: Home | Map | Orders | Messages (with Live Badge) | Account

import React, { useMemo, useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  Home,
  Compass,
  ClipboardList,
  MessageCircle,
  User,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useLocalization } from '../../context/LocalizationContext';
import { messageService } from '../../services/messageService';

const TAB_ITEMS = [
  { id: 'Home', labelKey: 'premiumHome.navHome', Icon: Home },
  { id: 'Map', labelKey: 'premiumHome.navMap', Icon: Compass },
  { id: 'OrderHistory', labelKey: 'premiumHome.navOrders', Icon: ClipboardList },
  { id: 'Messages', labelKey: 'chatsInbox.screenTitle', Icon: MessageCircle },
  { id: 'UserProfile', labelKey: 'premiumHome.navAccount', Icon: User },
];

// Single shared poller across all mounted BottomTabBar instances so tabs never flood the API
const unreadSubscribers = new Set();
let sharedUnreadTimer = null;
let sharedUnreadUserId = null;
let cachedUnreadCount = 0;

function ensureUnreadPoller(uid) {
  if (!uid) {
    cachedUnreadCount = 0;
    sharedUnreadUserId = null;
    if (sharedUnreadTimer) {
      clearInterval(sharedUnreadTimer);
      sharedUnreadTimer = null;
    }
    unreadSubscribers.forEach((cb) => cb(0));
    return;
  }

  const runFetch = async () => {
    try {
      if (typeof document !== 'undefined' && document.hidden) return;
      const total = await messageService.getUnreadCount(sharedUnreadUserId);
      cachedUnreadCount = total;
      unreadSubscribers.forEach((cb) => cb(total));
    } catch (_) {}
  };

  if (sharedUnreadUserId !== uid) {
    sharedUnreadUserId = uid;
    runFetch();
  }

  if (!sharedUnreadTimer) {
    sharedUnreadTimer = setInterval(runFetch, 10000);
  }
}

export const BottomTabBar = ({ activeTab = 'Home', onSelectTab }) => {
  const { t, isRTL } = useLocalization();
  const { colors: themeColors } = useTheme();
  const { user } = useAuth();
  const currentColors = themeColors || defaultColors;
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(currentColors), [currentColors]);

  let navigation = null;
  try {
    navigation = useNavigation();
  } catch (_) {}

  const [unreadChatsCount, setUnreadChatsCount] = useState(cachedUnreadCount);

  useEffect(() => {
    const uid = user?._id || user?.id || null;
    const listener = (val) => setUnreadChatsCount(val);
    unreadSubscribers.add(listener);
    ensureUnreadPoller(uid ? String(uid) : null);

    return () => {
      unreadSubscribers.delete(listener);
      if (unreadSubscribers.size === 0 && sharedUnreadTimer) {
        clearInterval(sharedUnreadTimer);
        sharedUnreadTimer = null;
      }
    };
  }, [user?._id, user?.id]);

  const safeBottom = Math.max(insets.bottom, Platform.OS === 'ios' ? 12 : 10);

  const handleTabPress = (tabId) => {
    if (tabId === activeTab) return;
    if (typeof onSelectTab === 'function') {
      onSelectTab(tabId);
      return;
    }
    if (navigation && typeof navigation.navigate === 'function') {
      navigation.navigate(tabId);
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.outerWrap, { paddingBottom: safeBottom }]}
    >
      <View
        style={[
          styles.floatingDock,
          { flexDirection: isRTL ? 'row-reverse' : 'row' },
        ]}
      >
        {TAB_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const IconComponent = item.Icon;
          const iconColor = isActive
            ? currentColors.primary
            : currentColors.textSecondary;
          const labelText = t(item.labelKey);
          const showUnreadBadge =
            item.id === 'Messages' && unreadChatsCount > 0;

          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={labelText}
              accessibilityState={{ selected: isActive }}
              onPress={() => handleTabPress(item.id)}
              style={({ pressed }) => [
                styles.tabItem,
                isActive && styles.tabItemActive,
                pressed && styles.tabItemPressed,
              ]}
            >
              <View style={styles.iconContainer}>
                <IconComponent
                  size={20}
                  color={iconColor}
                  strokeWidth={isActive ? 2.3 : 1.85}
                />
                {showUnreadBadge ? (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadBadgeText}>
                      {unreadChatsCount > 9 ? '9+' : String(unreadChatsCount)}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  isActive && styles.tabLabelActive,
                ]}
              >
                {labelText}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const createStyles = (colors) =>
  StyleSheet.create({
    outerWrap: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.xs,
      backgroundColor: 'transparent',
    },
    floatingDock: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: radius.xxl,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 6,
      paddingVertical: 6,
      gap: 4,
      shadowColor: colors.shadowDark,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: colors.isDark ? 0.45 : 0.12,
      shadowRadius: 16,
      elevation: 10,
    },
    tabItem: {
      flex: 1,
      minHeight: 48,
      minWidth: 48,
      borderRadius: radius.xl,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 6,
      paddingHorizontal: 4,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    tabItemActive: {
      backgroundColor: colors.primaryBg,
      borderColor: colors.primaryBorder,
    },
    tabItemPressed: {
      opacity: 0.78,
      transform: [{ scale: 0.96 }],
    },
    iconContainer: {
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 3,
    },
    unreadBadge: {
      position: 'absolute',
      top: -5,
      right: -10,
      minWidth: 16,
      height: 16,
      borderRadius: radius.full,
      backgroundColor: colors.primary,
      borderWidth: 1.5,
      borderColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 3,
    },
    unreadBadgeText: {
      fontSize: 9,
      lineHeight: 11,
      fontWeight: '800',
      color: colors.textInverse,
    },
    tabLabel: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
      textAlign: 'center',
    },
    tabLabelActive: {
      color: colors.isDark ? colors.primaryLight : colors.primaryDark,
      fontWeight: '800',
    },
  });
