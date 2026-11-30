// Safety & Anti-Exploitation Policy Modal
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Emojis, Zero Raw Colors

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, ScrollView } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { Button } from './Button';
import { ShieldCheck, UserCheck, DollarSign, Activity } from 'lucide-react-native';

export const SafetyModal = ({ visible, onClose }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useLocalization();

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerIconWrapper}>
              <ShieldCheck size={24} color={colors.status.success} strokeWidth={2.4} />
            </View>
            <Text style={styles.headerTitle}>{t('safetyModal.title')}</Text>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* Point 1: KYC */}
            <View style={styles.policyItem}>
              <View style={styles.policyIconWrapper}>
                <UserCheck size={18} color={colors.accent} strokeWidth={2.2} />
              </View>
              <View style={styles.policyTextWrapper}>
                <Text style={styles.policyItemTitle}>{t('safetyModal.point1Title')}</Text>
                <Text style={styles.policyItemDesc}>{t('safetyModal.point1Desc')}</Text>
              </View>
            </View>

            {/* Point 2: Fixed Pricing */}
            <View style={styles.policyItem}>
              <View style={styles.policyIconWrapper}>
                <DollarSign size={18} color={colors.accent} strokeWidth={2.2} />
              </View>
              <View style={styles.policyTextWrapper}>
                <Text style={styles.policyItemTitle}>{t('safetyModal.point2Title')}</Text>
                <Text style={styles.policyItemDesc}>{t('safetyModal.point2Desc')}</Text>
              </View>
            </View>

            {/* Point 3: Continuous Tech Oversight */}
            <View style={styles.policyItem}>
              <View style={styles.policyIconWrapper}>
                <Activity size={18} color={colors.accent} strokeWidth={2.2} />
              </View>
              <View style={styles.policyTextWrapper}>
                <Text style={styles.policyItemTitle}>{t('safetyModal.point3Title')}</Text>
                <Text style={styles.policyItemDesc}>{t('safetyModal.point3Desc')}</Text>
              </View>
            </View>
          </ScrollView>

          {/* Action */}
          <View style={styles.footer}>
            <Button
              label={t('safetyModal.closeButton')}
              variant="primary"
              onPress={onClose}
              style={styles.closeButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.gutter,
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    width: '100%',
    maxHeight: '80%',
    padding: spacing.cardPadding,
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerIconWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.full,
    backgroundColor: colors.status.successBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  body: {
    marginBottom: spacing.md,
  },
  policyItem: {
    flexDirection: 'row',
    marginBottom: spacing.lg,
    alignItems: 'flex-start',
  },
  policyIconWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    marginTop: 2,
  },
  policyTextWrapper: {
    flex: 1,
  },
  policyItemTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  policyItemDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  footer: {
    marginTop: spacing.xs,
  },
  closeButton: {
    minHeight: spacing.minTouchTarget,
  },
});
