// Official Emergency Hotlines Quick Dial Modal
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, ScrollView, Linking } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { Button } from './Button';
import { PhoneCall, ShieldAlert, Flame, Ambulance, Wrench, Headphones } from 'lucide-react-native';

export const EmergencyHotlinesModal = ({ visible, onClose }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useLocalization();

  const hotlines = [
    { key: 'police', label: t('emergencyHotlines.police'), icon: ShieldAlert, number: '122' },
    { key: 'ambulance', label: t('emergencyHotlines.ambulance'), icon: Ambulance, number: '123' },
    { key: 'fire', label: t('emergencyHotlines.fire'), icon: Flame, number: '180' },
    { key: 'gas', label: t('emergencyHotlines.gas'), icon: Wrench, number: '129' },
    { key: 'ops', label: t('emergencyHotlines.opsRoom'), icon: Headphones, number: '19876' },
  ];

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
              <PhoneCall size={22} color={colors.status.emergency} strokeWidth={2.4} />
            </View>
            <Text style={styles.headerTitle}>{t('emergencyHotlines.title')}</Text>
            <Text style={styles.headerSubtitle}>{t('emergencyHotlines.subtitle')}</Text>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {hotlines.map((item) => {
              const IconComp = item.icon;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  onPress={() => Linking.openURL(`tel:${item.number}`).catch(() => {})}
                  style={({ pressed }) => [
                    styles.hotlineRow,
                    pressed && styles.hotlineRowPressed,
                  ]}
                >
                  <View style={styles.iconWrapper}>
                    <IconComp size={18} color={colors.primary} strokeWidth={2.2} />
                  </View>
                  <Text style={styles.hotlineLabel}>{item.label}</Text>
                  <View style={styles.callBadge}>
                    <PhoneCall size={14} color={colors.status.emergency} strokeWidth={2.2} />
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Action */}
          <View style={styles.footer}>
            <Button
              label={t('emergencyHotlines.closeBtn')}
              variant="secondary"
              onPress={onClose}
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
    marginBottom: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerIconWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.full,
    backgroundColor: colors.status.emergencyBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  body: {
    marginBottom: spacing.md,
  },
  hotlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: spacing.minTouchTarget,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  hotlineRowPressed: {
    backgroundColor: colors.surfaceSubtle,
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
  hotlineLabel: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
    flex: 1,
  },
  callBadge: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.status.emergencyBg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
  },
  footer: {
    marginTop: spacing.xs,
  },
});

