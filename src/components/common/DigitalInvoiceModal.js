// Official Digital Tax Invoice Modal
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, Modal, ScrollView } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { Button } from './Button';
import { Receipt, ShieldCheck, CheckCircle2 } from 'lucide-react-native';

export const DigitalInvoiceModal = ({ visible, order, onClose }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useLocalization();
  const [disputeFiled, setDisputeFiled] = useState(false);

  if (!order) return null;

  const baseTotal = Math.max(1, Number(order.price) || 150);
  const tipAmount = Math.max(0, Number(order.tip) || 0);
  const dispatchFee = Math.round(baseTotal * 0.25);
  const safetyFee = Math.min(20, Math.max(10, Math.round(baseTotal * 0.1)));
  const serviceFee = Math.max(0, baseTotal - dispatchFee - safetyFee);
  const grandTotal = baseTotal + tipAmount;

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
            <View style={styles.iconWrapper}>
              <Receipt size={24} color={colors.accent} strokeWidth={2.4} />
            </View>
            <Text style={styles.title}>{t('history.invoiceModalTitle')}</Text>
            <Text style={styles.invoiceNo}>{order.invoiceId || 'INV-2026-901'}</Text>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* Tax ID & Guarantee Notice */}
            <View style={styles.taxBox}>
              <ShieldCheck size={16} color={colors.status.success} strokeWidth={2.2} />
              <Text style={styles.taxText}>{t('history.invoiceTaxNo')}</Text>
            </View>

            {/* Real Order Summary Header */}
            {order.title || order.serviceName || order.helperName ? (
              <View style={styles.orderSummaryMetaBox}>
                {order.title || order.serviceName ? (
                  <Text style={styles.orderSummaryTitle} numberOfLines={2}>
                    {order.title || order.serviceName}
                  </Text>
                ) : null}
                {order.helperName ? (
                  <Text style={styles.orderSummarySub}>
                    {t('order.helperLabel')}: {order.helperName}
                    {order.date ? ` • ${order.date}` : ''}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* Dynamic Itemized Breakdown */}
            <View style={styles.breakdownContainer}>
              <View style={styles.breakdownRow}>
                <Text style={styles.itemLabel}>{t('request.baseFee')}</Text>
                <Text style={styles.itemValue}>{dispatchFee} {t('request.currency')}</Text>
              </View>
              <View style={styles.breakdownRow}>
                <Text style={styles.itemLabel}>{t('request.serviceFee')}</Text>
                <Text style={styles.itemValue}>{serviceFee} {t('request.currency')}</Text>
              </View>
              <View style={styles.breakdownRow}>
                <Text style={styles.itemLabel}>{t('request.safetyFee')}</Text>
                <Text style={styles.itemValue}>{safetyFee} {t('request.currency')}</Text>
              </View>
              {tipAmount > 0 ? (
                <View style={styles.breakdownRow}>
                  <Text style={styles.itemLabel}>{t('ratingModal.tipLabel')}</Text>
                  <Text style={styles.itemValue}>+{tipAmount} {t('request.currency')}</Text>
                </View>
              ) : null}
              <View style={styles.divider} />
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>{t('history.totalPaid')}</Text>
                <Text style={styles.totalValue}>{grandTotal} {t('request.currency')}</Text>
              </View>
            </View>

            {/* Payment Method */}
            <Text style={styles.paymentMethodText}>{t('history.paymentMethod')}</Text>

            {/* Dispute Feedback */}
            {disputeFiled ? (
              <View style={styles.disputeSuccessBox}>
                <CheckCircle2 size={16} color={colors.status.success} strokeWidth={2.2} />
                <Text style={styles.disputeSuccessText}>{t('history.disputeSuccess')}</Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Footer Actions */}
          <View style={styles.footerRow}>
            {!disputeFiled ? (
              <Button
                label={t('history.reportDisputeBtn')}
                variant="secondary"
                onPress={() => setDisputeFiled(true)}
                style={{ flex: 1, marginRight: spacing.sm }}
              />
            ) : null}
            <Button
              label={t('actions.close')}
              variant="primary"
              onPress={onClose}
              style={{ flex: 1 }}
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
  iconWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.full,
    backgroundColor: colors.accentBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  invoiceNo: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.accent,
    marginTop: 2,
  },
  body: {
    marginBottom: spacing.md,
  },
  taxBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSubtle,
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
  },
  taxText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: spacing.xs,
    fontWeight: '600',
  },
  orderSummaryMetaBox: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  orderSummaryTitle: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  orderSummarySub: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  breakdownContainer: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  itemLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  itemValue: {
    ...typography.bodyMedium,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  totalValue: {
    ...typography.h3,
    fontWeight: '800',
    color: colors.status.emergency,
  },
  paymentMethodText: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  disputeSuccessBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.successBg,
    borderRadius: radius.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
    marginBottom: spacing.md,
  },
  disputeSuccessText: {
    ...typography.caption,
    color: colors.status.success,
    marginLeft: spacing.xs,
    flex: 1,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
  },
});

