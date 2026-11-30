// Cancel Request Modal - Structured Cancellation with Feedback
// Matching Web Version (CancelRequestModal.js)
// Governed by AGENTS.md & GEMINI.md - 48dp Touch Targets, Zero Hardcoded Strings, Zero Emojis, Zero Raw Colors

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import {
  X,
  AlertTriangle,
  Check,
} from 'lucide-react-native';

const radioCircleDim = 22;
const radioInnerDotDim = 10;

const REASON_KEYS = [
  'cancelModal.reason1',
  'cancelModal.reason2',
  'cancelModal.reason3',
  'cancelModal.reason4',
  'cancelModal.reason5',
];

export const CancelRequestModal = ({
  visible,
  onClose,
  onConfirmCancel,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useLocalization();
  const [selectedReason, setSelectedReason] = useState(0);

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <AlertTriangle size={24} color={colors.status.emergency} strokeWidth={2.4} />
            </View>
            <Text style={styles.headerTitle}>
              {t('cancelModal.modalTitle')}
            </Text>
            <Text style={styles.headerSubtitle}>
              {t('cancelModal.modalSubtitle')}
            </Text>
          </View>

          {/* Reason Options */}
          <View style={styles.reasonsList}>
            {REASON_KEYS.map((key, idx) => {
              const isSelected = selectedReason === idx;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setSelectedReason(idx)}
                  style={[
                    styles.reasonOption,
                    isSelected && styles.reasonOptionSelected,
                  ]}
                >
                  <View
                    style={[
                      styles.radioCircle,
                      isSelected && styles.radioCircleSelected,
                    ]}
                  >
                    {isSelected ? (
                      <View style={styles.radioInnerDot} />
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.reasonText,
                      isSelected && styles.reasonTextSelected,
                    ]}
                  >
                    {t(key)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Action Buttons */}
          <View style={styles.actionsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('cancelModal.keepRequest')}
              onPress={onClose}
              style={styles.keepButton}
            >
              <Text style={styles.keepButtonText}>
                {t('cancelModal.keepRequest')}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('cancelModal.confirmCancel')}
              onPress={() => {
                onConfirmCancel(selectedReason);
                onClose();
              }}
              style={styles.confirmButton}
            >
              <Text style={styles.confirmButtonText}>
                {t('cancelModal.confirmCancel')}
              </Text>
            </Pressable>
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
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    width: '100%',
    maxWidth: 440,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  header: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.status.emergencyBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '800',
    textAlign: 'center',
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  reasonsList: {
    gap: spacing.xs,
  },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reasonOptionSelected: {
    borderColor: colors.status.emergencyBorder,
    backgroundColor: colors.status.emergencyBg,
  },
  radioCircle: {
    width: radioCircleDim,
    height: radioCircleDim,
    borderRadius: radioCircleDim / 2,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    borderColor: colors.status.emergency,
  },
  radioInnerDot: {
    width: radioInnerDotDim,
    height: radioInnerDotDim,
    borderRadius: radioInnerDotDim / 2,
    backgroundColor: colors.status.emergency,
  },
  reasonText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    flex: 1,
  },
  reasonTextSelected: {
    color: colors.status.emergency,
    fontWeight: '800',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  keepButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  keepButtonText: {
    ...typography.button,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  confirmButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.status.emergency,
  },
  confirmButtonText: {
    ...typography.button,
    color: colors.textInverse,
    fontWeight: '800',
  },
});
