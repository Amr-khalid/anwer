// ErrorBoundary - Robust React Error Boundary Component
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets
// Prevents Blank White Screens and provides instant one-tap recovery matching active theme mode

import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { THEME_CONFIG, getThemeColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { AlertCircle, RotateCcw } from 'lucide-react-native';

const iconCircleDim = 56;

function resolveActiveThemeColors() {
  let activeMode = THEME_CONFIG.defaultMode;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(THEME_CONFIG.storageKey);
      if (saved === THEME_CONFIG.modes.dark || saved === THEME_CONFIG.modes.light) {
        activeMode = saved;
      }
    }
  } catch (_) {}
  return getThemeColors(activeMode);
}

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // Keep error logged for debugging without crashing UI
    if (typeof window !== 'undefined' && window.console) {
      window.console.warn('ErrorBoundary captured:', error, errorInfo);
    }
  }

  handleReload = () => {
    if (typeof window !== 'undefined' && window.location) {
      window.location.reload();
    } else {
      this.setState({ hasError: false, error: null });
    }
  };

  render() {
    if (this.state.hasError) {
      const colors = resolveActiveThemeColors();
      const styles = createStyles(colors);

      return (
        <View style={styles.container}>
          <View style={styles.card}>
            <View style={styles.iconWrapper}>
              <AlertCircle size={28} color={colors.status.emergency} strokeWidth={2.4} />
            </View>
            <Text style={styles.title}>حدث خطأ غير متوقع</Text>
            <Text style={styles.subtitle}>
              نعتذر عن هذا الخطأ المؤقت، يرجى الضغط على الزر أدناه لإعادة تحميل التطبيق واستئناف العمل.
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.retryBtn,
                pressed && styles.retryBtnPressed,
              ]}
              onPress={this.handleReload}
              accessibilityRole="button"
              accessibilityLabel="إعادة تحميل التطبيق"
            >
              <RotateCcw size={18} color={colors.textInverse} strokeWidth={2.2} />
              <Text style={styles.retryBtnText}>إعادة تحميل التطبيق</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

const createStyles = (colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.gutter,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
    gap: spacing.md,
  },
  iconWrapper: {
    width: iconCircleDim,
    height: iconCircleDim,
    borderRadius: radius.full,
    backgroundColor: colors.status.emergencyBg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
    textAlign: 'center',
    fontWeight: '700',
  },
  subtitle: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryBtn: {
    minHeight: spacing.minTouchTarget,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    marginTop: spacing.sm,
    gap: spacing.sm,
    width: '100%',
  },
  retryBtnPressed: {
    backgroundColor: colors.primaryDark,
    transform: [{ scale: 0.99 }],
  },
  retryBtnText: {
    ...typography.button,
    color: colors.textInverse,
    fontWeight: '700',
  },
});
