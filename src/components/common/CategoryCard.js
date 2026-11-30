// Category Card Component (The 4 Core Emergency Pillars)
// Governed by AGENTS.md & GEMINI.md - High Contrast, 48dp+ Ergonomics, Zero Emojis

import React, { useMemo } from 'react';
import { Pressable, View, Text, StyleSheet } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useLocalization } from '../../context/LocalizationContext';

export const CategoryCard = ({
  title,
  subtitle,
  badgeText,
  icon: IconComponent,
  onPress,
  isEmergency = false,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { isRTL } = useLocalization();
  const ActionChevron = isRTL ? ChevronLeft : ChevronRight;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        isEmergency && styles.emergencyCard,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.contentRow}>
        {IconComponent ? (
          <View
            style={[
              styles.iconWrapper,
              isEmergency && styles.emergencyIconWrapper,
            ]}
          >
            <IconComponent
              size={22}
              color={isEmergency ? colors.status.emergency : colors.primary}
              strokeWidth={2.2}
            />
          </View>
        ) : null}

        <View style={styles.textColumn}>
          <View style={styles.titleRow}>
            <Text
              style={[
                styles.title,
                isEmergency && styles.emergencyTitle,
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
            {badgeText ? (
              <View
                style={[
                  styles.badge,
                  isEmergency && styles.emergencyBadge,
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    isEmergency && styles.emergencyBadgeText,
                  ]}
                >
                  {badgeText}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        </View>

        <View style={styles.actionChevronWrapper}>
          <ActionChevron size={18} color={colors.textMuted} strokeWidth={2.2} />
        </View>
      </View>
    </Pressable>
  );
};

const createStyles = (colors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.cardPadding,
    marginBottom: spacing.md,
    minHeight: spacing.minTouchTarget + 20,
    justifyContent: 'center',
  },
  emergencyCard: {
    borderColor: colors.status.emergencyBorder,
    backgroundColor: colors.surfaceClean,
  },
  cardPressed: {
    backgroundColor: colors.surfaceSubtle,
    borderColor: colors.borderStrong,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  emergencyIconWrapper: {
    backgroundColor: colors.status.emergencyBg,
  },
  textColumn: {
    flex: 1,
    paddingHorizontal: spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
    flex: 1,
  },
  emergencyTitle: {
    color: colors.status.emergency,
  },
  badge: {
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
    borderWidth: 1,
    borderColor: colors.border,
    marginLeft: spacing.xs,
  },
  emergencyBadge: {
    backgroundColor: colors.status.emergencyBg,
    borderColor: colors.status.emergencyBorder,
  },
  badgeText: {
    ...typography.badge,
    color: colors.textSecondary,
    fontSize: 10,
  },
  emergencyBadgeText: {
    color: colors.status.emergency,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  actionChevronWrapper: {
    minWidth: spacing.minTouchTarget,
    minHeight: spacing.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
});
