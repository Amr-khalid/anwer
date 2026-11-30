// SOS Panic Confirmation Modal
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Modal } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { Button } from './Button';
import { AlertTriangle, Radio } from 'lucide-react-native';

export const SOSConfirmModal = ({ visible, onConfirm, onCancel, loading = false }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useLocalization();

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          <View style={styles.iconWrapper}>
            <AlertTriangle size={28} color={colors.status.emergency} strokeWidth={2.4} />
          </View>

          <Text style={styles.title}>{t('sosDialog.title')}</Text>
          <Text style={styles.desc}>{t('sosDialog.desc')}</Text>

          <View style={styles.actionColumn}>
            <Button
              label={t('sosDialog.confirmButton')}
              variant="emergency"
              loading={loading}
              onPress={onConfirm}
              style={styles.confirmBtn}
            />
            <Button
              label={t('sosDialog.cancelButton')}
              variant="secondary"
              onPress={onCancel}
              style={styles.cancelBtn}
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
    borderRadius: radius.xl,
    width: '100%',
    padding: spacing.cardPadding,
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
    alignItems: 'center',
  },
  iconWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.full,
    backgroundColor: colors.status.emergencyBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.h3,
    color: colors.status.emergency,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  desc: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.xl,
  },
  actionColumn: {
    width: '100%',
  },
  confirmBtn: {
    marginBottom: spacing.sm,
  },
  cancelBtn: {
    width: '100%',
  },
});

