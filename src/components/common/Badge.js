// Executive Badge Component
// Governed by AGENTS.md & GEMINI.md - Zero Emojis & Strict Verification Clarity

import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';

export const Badge = ({ label, variant = 'specialist', style, textStyle }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[styles.base, styles[variant], style]}>
      <Text style={[styles.text, styles[`${variant}Text`], textStyle]}>
        {label}
      </Text>
    </View>
  );
};

const createStyles = (colors) =>
  StyleSheet.create({
  base: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.xs,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...typography.badge,
  },

  // Specialist Badge (Authoritative Slate)
  specialist: {
    backgroundColor: colors.archetype.specialistBg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  specialistText: {
    color: colors.archetype.specialist,
  },

  // Community Helper Badge (Support Blue)
  community: {
    backgroundColor: colors.archetype.communityBg,
    borderWidth: 1,
    borderColor: colors.archetype.communityBorder,
  },
  communityText: {
    color: colors.archetype.community,
  },

  // Success / Verified
  verified: {
    backgroundColor: colors.status.successBg,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
  },
  verifiedText: {
    color: colors.status.success,
  },

  // Lamar Purple / Category Variant
  purple: {
    backgroundColor: colors.tagCategoryBg,
    borderWidth: 1,
    borderColor: colors.brandPurpleBorder,
  },
  purpleText: {
    color: colors.tagCategoryText,
  },

  // Emergency Alert Badge
  emergency: {
    backgroundColor: colors.status.emergencyBg,
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
  },
  emergencyText: {
    color: colors.status.emergency,
  },
});

