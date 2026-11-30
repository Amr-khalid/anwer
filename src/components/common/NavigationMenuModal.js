// Navigation Menu Modal - Executive Access to All Platform Sections
// Matching Web App Navbar Navigation Modes
// Governed by AGENTS.md & GEMINI.md - 48dp Touch Targets, Zero Hardcoded Strings, Zero Emojis, Zero Raw Colors

import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import {
  X,
  Radio,
  Heart,
  LayoutDashboard,
  MapPin,
  UserCheck,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
} from 'lucide-react-native';

const iconDim = 40;

export const NavigationMenuModal = ({
  visible,
  onClose,
  navigation,
  onOpenSos,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();

  if (!visible) return null;

  const handleNavigate = (screenName) => {
    onClose();
    if (navigation && screenName) {
      navigation.navigate(screenName);
    }
  };

  const menuItems = [
    {
      id: 'messages',
      titleKey: 'chatsInbox.menuItemTitle',
      descKey: 'chatsInbox.menuItemDesc',
      icon: MessageCircle,
      iconColor: colors.primary,
      iconBg: colors.primaryBg,
      onPress: () => handleNavigate('Messages'),
    },
    {
      id: 'marketplace',
      titleKey: 'navigationMenu.itemMarketplace',
      descKey: 'navigationMenu.itemMarketplaceDesc',
      icon: Radio,
      iconColor: colors.brandPurple,
      iconBg: colors.brandPurpleBg,
      onPress: () => handleNavigate('RadarOffers'),
    },
    {
      id: 'volunteer',
      titleKey: 'navigationMenu.itemVolunteer',
      descKey: 'navigationMenu.itemVolunteerDesc',
      icon: Heart,
      iconColor: colors.status.emergency,
      iconBg: colors.status.emergencyBg,
      onPress: () => handleNavigate('VolunteerCenters'),
    },
    {
      id: 'dashboard',
      titleKey: 'navigationMenu.itemDashboard',
      descKey: 'navigationMenu.itemDashboardDesc',
      icon: LayoutDashboard,
      iconColor: colors.brandBlue,
      iconBg: colors.brandBlueBg,
      onPress: () => handleNavigate('OrderHistory'),
    },
    {
      id: 'map',
      titleKey: 'navigationMenu.itemMap',
      descKey: 'navigationMenu.itemMapDesc',
      icon: MapPin,
      iconColor: colors.status.success,
      iconBg: colors.status.successBg,
      onPress: () => handleNavigate('Map'),
    },
    {
      id: 'profile',
      titleKey: 'navigationMenu.itemProfile',
      descKey: 'navigationMenu.itemProfileDesc',
      icon: UserCheck,
      iconColor: colors.primary,
      iconBg: colors.surfaceSubtle,
      onPress: () => handleNavigate('UserProfile'),
    },
    {
      id: 'sos',
      titleKey: 'navigationMenu.itemSos',
      descKey: 'navigationMenu.itemSosDesc',
      icon: AlertTriangle,
      iconColor: colors.status.emergency,
      iconBg: colors.status.emergencyBg,
      onPress: () => {
        onClose();
        if (onOpenSos) onOpenSos();
      },
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          <View style={styles.dragHandle} />

          {/* Header */}
          <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.headerTextWrap, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
              <Text style={[styles.headerTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('navigationMenu.modalTitle')}
              </Text>
              <Text style={[styles.headerSubtitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('navigationMenu.modalSubtitle')}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('orderDetails.closeBtn')}
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={20} color={colors.textSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          {/* Menu Items List */}
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {menuItems.map((item) => {
              const IconComp = item.icon;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={t(item.titleKey)}
                  onPress={item.onPress}
                  style={({ pressed }) => [
                    styles.menuRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    pressed && styles.menuRowPressed,
                  ]}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: item.iconBg },
                    ]}
                  >
                    <IconComp
                      size={20}
                      color={item.iconColor}
                      strokeWidth={2.2}
                    />
                  </View>

                  <View style={[styles.menuTextWrap, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                    <Text style={[styles.menuTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {t(item.titleKey)}
                    </Text>
                    <Text style={[styles.menuDesc, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {t(item.descKey)}
                    </Text>
                  </View>

                  {isRTL ? (
                    <ChevronLeft size={18} color={colors.textMuted} strokeWidth={2.2} />
                  ) : (
                    <ChevronRight size={18} color={colors.textMuted} strokeWidth={2.2} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '85%',
    paddingBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dragHandle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceSubtle,
  },
  headerTextWrap: {
    flex: 1,
    marginEnd: spacing.sm,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.xs,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  menuRowPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  iconCircle: {
    width: iconDim,
    height: iconDim,
    borderRadius: iconDim / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextWrap: {
    flex: 1,
    gap: 2,
  },
  menuTitle: {
    ...typography.subtitle2,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  menuDesc: {
    ...typography.overline,
    color: colors.textSecondary,
    lineHeight: 16,
  },
});

