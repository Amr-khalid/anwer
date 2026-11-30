// Language Switch Button Component
// Governed by AGENTS.md & GEMINI.md - 48x48dp Touch Target, Zero Hardcoded Strings, Zero Emojis

import React, { useMemo } from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useLocalization } from '../../context/LocalizationContext';

export const LanguageSwitchButton = ({ style }) => {
  const { toggleLocale, t } = useLocalization();
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('languageName')}
      onPress={toggleLocale}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.buttonPressed,
        style,
      ]}
    >
      <Text style={styles.text}>{t('languageToggleLabel')}</Text>
    </Pressable>
  );
};

const createStyles = (colors) =>
  StyleSheet.create({
  button: {
    minWidth: spacing.minTouchTarget,
    minHeight: spacing.minTouchTarget,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    backgroundColor: colors.border,
  },
  text: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.primary,
  },
});

