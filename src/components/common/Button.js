// Executive Mobile Button Component
// Governed by AGENTS.md & GEMINI.md - 48x48dp Minimum Touch Target & Strict Zero Emojis

import React, { useMemo } from 'react';
import { Pressable, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';

export const Button = ({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  textStyle,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        styles[variant] || styles.primary,
        pressed && styles[`${variant}Pressed`],
        disabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' || variant === 'secondary' ? colors.primary : colors.textInverse}
        />
      ) : (
        <Text
          style={[
            styles.label,
            styles[`${variant}Label`],
            disabled && styles.disabledLabel,
            textStyle,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
};

const createStyles = (colors) => StyleSheet.create({
  base: {
    minHeight: spacing.minTouchTarget,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  label: {
    ...typography.button,
  },

  // Primary & Brand Variant (Lamar Violet Authority)
  primary: {
    backgroundColor: colors.brandPurple,
  },
  primaryPressed: {
    backgroundColor: colors.brandPurpleDark,
  },
  primaryLabel: {
    color: colors.textInverse,
  },

  brand: {
    backgroundColor: colors.brandPurple,
  },
  brandPressed: {
    backgroundColor: colors.brandPurpleDark,
  },
  brandLabel: {
    color: colors.textInverse,
  },

  // Emergency Variant (Alert Red - Immediate Action)
  emergency: {
    backgroundColor: colors.status.emergency,
  },
  emergencyPressed: {
    backgroundColor: colors.status.emergencyDark,
  },
  emergencyLabel: {
    color: colors.textInverse,
  },

  // Secondary Variant (Subtle Slate Fill)
  secondary: {
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryPressed: {
    backgroundColor: colors.border,
  },
  secondaryLabel: {
    color: colors.textPrimary,
  },

  // Outline Variant
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  outlinePressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  outlineLabel: {
    color: colors.primary,
  },

  // Disabled State
  disabled: {
    backgroundColor: colors.surfaceSubtle,
    borderColor: colors.border,
    opacity: 0.6,
  },
  disabledLabel: {
    color: colors.textMuted,
  },
});

