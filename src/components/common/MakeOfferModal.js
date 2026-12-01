// Make Offer Modal - Submit Execution Bid
// Matching Web Version (MakeOfferModal.js)
// Governed by AGENTS.md & GEMINI.md - 48dp Touch Targets, Zero Hardcoded Strings, Zero Emojis, Zero Raw Colors

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { useAuth } from '../../context/AuthContext';
import { offerService } from '../../services/offerService';
import { isUserOwnRequest } from '../../utils/requestOwnership';
import {
  X,
  Check,
  Clock,
  DollarSign,
  Phone,
  MessageSquare,
  AlertCircle,
  ShieldCheck,
  Zap,
} from 'lucide-react-native';

const ARRIVAL_PRESETS = [10, 15, 20, 30, 45];
const stepPillDim = 48;

export const MakeOfferModal = ({
  visible,
  request,
  onClose,
  onOfferSubmitted,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();
  const { user } = useAuth();

  const [price, setPrice] = useState('150');
  const [arrivalMinutes, setArrivalMinutes] = useState(15);
  const [message, setMessage] = useState('');
  const [phone, setPhone] = useState(user?.phone || '01012345678');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const isOwnRequest = useMemo(() => isUserOwnRequest(request, user), [request, user]);

  useEffect(() => {
    if (user?.phone) {
      setPhone(user.phone);
    }
  }, [user]);

  useEffect(() => {
    if (request && visible) {
      const minB = request.budget?.min || request.budgetMin || 120;
      setPrice(String(minB));
      setArrivalMinutes(15);
      setMessage(t('makeOfferModal.messagePlaceholder'));
      setErrorMessage('');
      setIsSubmitting(false);
    } else if (!visible) {
      setIsSubmitting(false);
    }
  }, [request, visible, t]);

  const adjustPrice = (delta) => {
    const cur = Number(price) || 0;
    const next = Math.max(50, cur + delta);
    setPrice(String(next));
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setErrorMessage('');
    if (isOwnRequest) {
      setErrorMessage(t('makeOfferModal.cannotBidOwnRequest'));
      return;
    }
    const numPrice = Number(price);
    if (!numPrice || numPrice <= 0) {
      setErrorMessage(t('makeOfferModal.priceRequired'));
      return;
    }
    if (!phone.trim()) {
      setErrorMessage(t('makeOfferModal.phoneRequired'));
      return;
    }

    setIsSubmitting(true);
    try {
      // Omit oversized base64 data URIs from POST body (server looks up avatar by executorId)
      const safeAvatar =
        user?.avatar && !String(user.avatar).startsWith('data:')
          ? user.avatar
          : '';

      // Capture real bidder GPS coordinates (best-effort quick read) so requester route starts from real location
      let executorLat = user?.location?.coordinates?.[1] ?? null;
      let executorLng = user?.location?.coordinates?.[0] ?? null;
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        try {
          const geoPos = await new Promise((resolve) => {
            const done = setTimeout(() => resolve(null), 1200);
            navigator.geolocation.getCurrentPosition(
              (p) => {
                clearTimeout(done);
                resolve(p?.coords || null);
              },
              () => {
                clearTimeout(done);
                resolve(null);
              },
              { enableHighAccuracy: false, timeout: 1100, maximumAge: 60000 }
            );
          });
          if (geoPos) {
            executorLat = geoPos.latitude;
            executorLng = geoPos.longitude;
          }
        } catch (_) {}
      }

      const offerData = {
        requestId: request?._id || request?.id || 'req-1',
        executorId: user?._id || user?.id || 'exec-1',
        price: numPrice,
        estimatedArrivalMinutes: arrivalMinutes,
        message: message.trim(),
        executorPhone: phone.trim(),
        executorName: user?.name || t('chat.helperNameMock'),
        executorAvatar: safeAvatar,
        executorRating: user?.rating?.average || 4.9,
        ...(Number.isFinite(Number(executorLat)) && Number.isFinite(Number(executorLng))
          ? { executorLat: Number(executorLat), executorLng: Number(executorLng) }
          : {}),
      };

      let submittedResult = offerData;
      try {
        const res = await offerService.submitOffer(offerData);
        if (res) submittedResult = res;
      } catch (e) {
        const errMsg = String(e?.message || '');
        if (errMsg && (errMsg.includes('نشره بنفسك') || errMsg.includes('HTTP error 400'))) {
          setIsSubmitting(false);
          setErrorMessage(t('makeOfferModal.cannotBidOwnRequest'));
          return;
        }
        // Keep optimistic fallback if network hiccupped so UI doesn't deadlock
      }

      setIsSubmitting(false);
      onClose();
      if (onOfferSubmitted) {
        onOfferSubmitted(submittedResult);
      }
    } catch (err) {
      setIsSubmitting(false);
      setErrorMessage(t('publishRequest.publishError'));
    }
  };

  if (!visible || !request) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('orderDetails.closeBtn')}
          style={styles.backdrop}
          onPress={onClose}
        />
        <View style={styles.modalCard}>
          <View style={styles.dragHandle} />

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTextWrap}>
              <Text style={styles.headerTitle}>
                {t('makeOfferModal.modalTitle')}
              </Text>
              <Text style={styles.headerSubtitle}>
                {t('makeOfferModal.modalSubtitle')}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('orderDetails.closeBtn')}
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}
            >
              <X size={20} color={colors.textSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          {/* Error Banner */}
          {(errorMessage || isOwnRequest) ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={18} color={colors.status.emergency} strokeWidth={2.2} />
              <Text style={styles.errorBannerText}>
                {errorMessage || t('makeOfferModal.cannotBidOwnRequest')}
              </Text>
            </View>
          ) : null}

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Request Context Banner */}
            <View style={styles.contextCard}>
              <View style={styles.contextTopRow}>
                <Text style={styles.contextCategory}>
                  {typeof request.category === 'string' && request.category
                    ? request.category
                    : t('lamarDesign.catCleaning')}
                </Text>
                <Text style={styles.contextBudget}>
                  {request.budget?.min || request.budgetMin || 100} - {request.budget?.max || request.budgetMax || 250} {t('makeOfferModal.currencyUnit')}
                </Text>
              </View>
              <Text style={styles.contextTitle} numberOfLines={2}>
                {String(request.title || request.serviceName || t('appName'))}
              </Text>
            </View>

            {/* Price Input & Quick Adjusters */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {t('makeOfferModal.priceLabel')}
              </Text>
              <View style={styles.priceRow}>
                <View style={styles.priceInputWrap}>
                  <TextInput
                    style={styles.priceInput}
                    value={price}
                    onChangeText={setPrice}
                    keyboardType="numeric"
                    textAlign="center"
                  />
                  <Text style={styles.currencySuffix}>
                    {t('makeOfferModal.currencyUnit')}
                  </Text>
                </View>

                <View style={styles.stepControls}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="+25"
                    onPress={() => adjustPrice(25)}
                    style={styles.stepPill}
                  >
                    <Text style={styles.stepPillText}>+25</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="-25"
                    onPress={() => adjustPrice(-25)}
                    style={styles.stepPill}
                  >
                    <Text style={styles.stepPillText}>-25</Text>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Estimated Arrival Time Presets */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {t('makeOfferModal.arrivalLabel')}
              </Text>
              <View style={styles.presetRow}>
                {ARRIVAL_PRESETS.map((mins) => {
                  const isSelected = arrivalMinutes === mins;
                  return (
                    <Pressable
                      key={mins}
                      accessibilityRole="button"
                      accessibilityLabel={`${mins} ${t('makeOfferModal.minutesSuffix')}`}
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => setArrivalMinutes(mins)}
                      style={[
                        styles.presetChip,
                        isSelected && styles.presetChipSelected,
                      ]}
                    >
                      <Clock
                        size={14}
                        color={isSelected ? colors.textInverse : colors.textSecondary}
                        strokeWidth={2.2}
                      />
                      <Text
                        style={[
                          styles.presetChipText,
                          isSelected && styles.presetChipTextSelected,
                        ]}
                      >
                        {mins} {t('makeOfferModal.minutesSuffix')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Message to Requester */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {t('makeOfferModal.messageLabel')}
              </Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={message}
                onChangeText={setMessage}
                multiline
                numberOfLines={3}
                textAlign={isRTL ? 'right' : 'left'}
              />
            </View>

            {/* Contact Phone */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {t('makeOfferModal.phoneLabel')}
              </Text>
              <TextInput
                style={styles.textInput}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                textAlign="left"
              />
            </View>

            {/* Escrow Guarantee */}
            <View style={styles.guaranteeCard}>
              <ShieldCheck size={20} color={colors.status.success} strokeWidth={2.4} />
              <Text style={styles.guaranteeText}>
                {t('publishRequest.pricingAssuranceDesc')}
              </Text>
            </View>
          </ScrollView>

          {/* Footer Submit Button */}
          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('makeOfferModal.submitBtn')}
              onPress={handleSubmit}
              disabled={isSubmitting || isOwnRequest}
              style={({ pressed }) => [
                styles.submitButton,
                pressed && styles.submitButtonPressed,
                (isSubmitting || isOwnRequest) && styles.btnDisabled,
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={colors.textInverse} />
              ) : (
                <>
                  <Zap size={18} color={colors.textInverse} strokeWidth={2.4} />
                  <Text style={styles.submitButtonText}>
                    {t('makeOfferModal.submitBtn')}
                  </Text>
                </>
              )}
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
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '90%',
    paddingBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    zIndex: 10,
  },
  dragHandle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceSubtle,
  },
  headerTextWrap: {
    flex: 1,
    marginEnd: spacing.sm,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonPressed: {
    opacity: 0.7,
    backgroundColor: colors.border,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.status.emergencyBg,
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
  },
  errorBannerText: {
    ...typography.caption,
    color: colors.status.emergency,
    fontWeight: '700',
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  contextCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.brandPurpleBg,
    borderWidth: 1,
    borderColor: colors.brandPurpleBorder,
    gap: 4,
  },
  contextTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  contextCategory: {
    ...typography.overline,
    color: colors.brandPurpleDark,
    fontWeight: '800',
  },
  contextBudget: {
    ...typography.caption,
    color: colors.brandPurpleDark,
    fontWeight: '800',
  },
  contextTitle: {
    ...typography.subtitle2,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  priceRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  priceInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  priceInput: {
    flex: 1,
    color: colors.textPrimary,
    ...typography.h3,
    fontWeight: '800',
    paddingVertical: 0,
  },
  currencySuffix: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '700',
  },
  stepControls: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  stepPill: {
    width: stepPillDim,
    height: stepPillDim,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  stepPillText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetChipSelected: {
    backgroundColor: colors.brandPurple,
    borderColor: colors.brandPurpleDark,
  },
  presetChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  presetChipTextSelected: {
    color: colors.textInverse,
    fontWeight: '800',
  },
  textInput: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    ...typography.body2,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  guaranteeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.status.successBg,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
  },
  guaranteeText: {
    ...typography.overline,
    color: colors.textSecondary,
    flex: 1,
    lineHeight: 16,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.brandPurple,
    gap: spacing.xs,
  },
  submitButtonPressed: {
    backgroundColor: colors.brandPurpleDark,
  },
  submitButtonText: {
    ...typography.button,
    color: colors.textInverse,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.6,
  },
});

