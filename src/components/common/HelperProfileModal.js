// Helper Profile & KYC Review Modal
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Modal, ScrollView } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { Button } from './Button';
import { Badge } from './Badge';
import { ShieldCheck, Award, MessageSquare, Star } from 'lucide-react-native';

export const HelperProfileModal = ({ visible, helper, onClose, onAccept }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useLocalization();
  if (!helper) return null;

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
            <View style={styles.avatarWrapper}>
              <Text style={styles.avatarText}>{helper.helperName.charAt(0)}</Text>
            </View>
            <Text style={styles.helperName}>{helper.helperName}</Text>
            <View style={styles.badgeRow}>
              <Badge
                label={helper.helperRole}
                variant={helper.archetype === 'specialist' ? 'specialist' : 'community'}
              />
              <Badge
                label={t('archetypes.verifiedIdentity')}
                variant="verified"
                style={{ marginLeft: spacing.xs }}
              />
            </View>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* KYC Trust Box */}
            <View style={styles.kycBox}>
              <ShieldCheck size={18} color={colors.status.success} strokeWidth={2.4} />
              <Text style={styles.kycText}>{t('radar.kycVerifiedDoc')}</Text>
            </View>

            {/* Metrics */}
            <View style={styles.metricsRow}>
              <View style={styles.metricItem}>
                <Text style={styles.metricVal}>{helper.rating} / 5.0</Text>
                <Text style={styles.metricLbl}>{helper.reviewCount} {t('archetypes.ratingCount')}</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricItem}>
                <Text style={styles.metricVal}>{helper.distance} {t('order.distance')}</Text>
                <Text style={styles.metricLbl}>{t('radar.distanceAway')}</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricItem}>
                <Text style={styles.metricVal}>{helper.eta} {t('order.minutes')}</Text>
                <Text style={styles.metricLbl}>{t('radar.etaArrival')}</Text>
              </View>
            </View>

            {/* Certifications */}
            <View style={styles.section}>
              <View style={styles.sectionTitleRow}>
                <Award size={16} color={colors.primary} strokeWidth={2.2} />
                <Text style={styles.sectionTitle}>{t('radar.certifications')}</Text>
              </View>
              <Text style={styles.sectionDesc}>{helper.equipment}</Text>
            </View>

            {/* Verified Customer Reviews */}
            <View style={styles.section}>
              <View style={styles.sectionTitleRow}>
                <MessageSquare size={16} color={colors.accent} strokeWidth={2.2} />
                <Text style={styles.sectionTitle}>{t('radar.customerReviewsTitle')}</Text>
              </View>

              <View style={styles.reviewCard}>
                <Text style={styles.reviewText}>{t('radar.review1')}</Text>
              </View>
              <View style={styles.reviewCard}>
                <Text style={styles.reviewText}>{t('radar.review2')}</Text>
              </View>
            </View>
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.footerRow}>
            <Button
              label={t('actions.close')}
              variant="secondary"
              onPress={onClose}
              style={{ flex: 1, marginRight: spacing.sm }}
            />
            <Button
              label={t('radar.acceptOfferButton')}
              variant="brand"
              onPress={() => {
                onClose();
                onAccept(helper);
              }}
              style={{ flex: 2 }}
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
    maxHeight: '85%',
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
  avatarWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  avatarText: {
    ...typography.h3,
    color: colors.textInverse,
  },
  helperName: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  badgeRow: {
    flexDirection: 'row',
  },
  body: {
    marginBottom: spacing.md,
  },
  kycBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.successBg,
    borderRadius: radius.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
    marginBottom: spacing.md,
  },
  kycText: {
    ...typography.caption,
    color: colors.status.success,
    fontWeight: '600',
    marginLeft: spacing.xs,
    flex: 1,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricVal: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  metricLbl: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: spacing.minTouchTarget,
    backgroundColor: colors.border,
  },
  section: {
    marginBottom: spacing.md,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  sectionTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
    marginLeft: spacing.xs,
  },
  sectionDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  reviewCard: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xs,
  },
  reviewText: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
  },
});

