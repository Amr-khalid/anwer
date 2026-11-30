// Rating Modal - Executive Order Rating & Feedback Experience
// Governed by AGENTS.md & GEMINI.md - 48dp Touch Targets, Zero Hardcoded Strings, Zero Emojis, Zero Raw Colors

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useLocalization } from '../../context/LocalizationContext';
import { X, Star, Check, ShieldCheck } from 'lucide-react-native';

const starBtnDim = 48;
const TIP_OPTIONS = [0, 20, 50, 100];

const ASPECT_OPTIONS = [
  { id: 'punctual', labelKey: 'ratingModal.aspectPunctual' },
  { id: 'quality', labelKey: 'ratingModal.aspectQuality' },
  { id: 'pricing', labelKey: 'ratingModal.aspectPricing' },
  { id: 'clean', labelKey: 'ratingModal.aspectClean' },
  { id: 'respectful', labelKey: 'ratingModal.aspectRespectful' },
];

export const RatingModal = ({
  visible,
  order,
  onClose,
  onSubmitRating,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();

  const [rating, setRating] = useState(5);
  const [selectedAspects, setSelectedAspects] = useState(['quality']);
  const [selectedTip, setSelectedTip] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      const initialScore = Number(order?.rating);
      setRating(
        initialScore >= 1 && initialScore <= 5 ? Math.round(initialScore) : 5
      );
      setComment(typeof order?.review === 'string' ? order.review : '');
      setSelectedTip(Number(order?.tip) || 0);
      setSelectedAspects(['quality']);
    }
  }, [visible, order]);

  const toggleAspect = (aspectId) => {
    setSelectedAspects((prev) =>
      prev.includes(aspectId)
        ? prev.filter((item) => item !== aspectId)
        : [...prev, aspectId]
    );
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const aspectLabels = selectedAspects.map((id) => {
        const found = ASPECT_OPTIONS.find((a) => a.id === id);
        return found ? t(found.labelKey) : '';
      }).filter(Boolean);

      const trimmedComment = comment.trim();
      const combinedReview =
        trimmedComment ||
        aspectLabels.join(' • ');

      if (onSubmitRating) {
        await onSubmitRating({
          orderId: order?.id || order?._id || 'ORD-1',
          score: rating,
          comment: combinedReview,
          aspects: selectedAspects,
          tip: selectedTip,
        });
      }
      if (onClose) onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!visible) return null;

  const orderTitle = order?.title || order?.serviceName || '';
  const helperName = order?.helperName || order?.assignedExecutor?.name || '';
  const levelLabel = t(`ratingModal.level${rating}`);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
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
          {/* Header Row */}
          <View
            style={[
              styles.headerRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <View style={styles.headerTextCol}>
              <Text
                style={[
                  styles.headerTitle,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t('ratingModal.modalTitle')}
              </Text>
              <Text
                style={[
                  styles.headerSubtitle,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t('ratingModal.modalSubtitle')}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('orderDetails.closeBtn')}
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <X size={20} color={colors.textSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Order & Provider Context Card */}
            {orderTitle || helperName ? (
              <View
                style={[
                  styles.contextCard,
                  { alignItems: isRTL ? 'flex-end' : 'flex-start' },
                ]}
              >
                {orderTitle ? (
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.contextOrderTitle,
                      { textAlign: isRTL ? 'right' : 'left' },
                    ]}
                  >
                    {orderTitle}
                  </Text>
                ) : null}

                <View
                  style={[
                    styles.contextMetaRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  {helperName ? (
                    <View
                      style={[
                        styles.providerBadge,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <ShieldCheck
                        size={14}
                        color={colors.primary}
                        strokeWidth={2.3}
                      />
                      <Text style={styles.providerBadgeText}>
                        {t('ratingModal.providerLabel')}: {helperName}
                      </Text>
                    </View>
                  ) : null}
                  {order?.date ? (
                    <Text style={styles.contextDateText}>{order.date}</Text>
                  ) : null}
                </View>
              </View>
            ) : null}

            {/* Interactive Star Rating Score Card */}
            <View style={styles.ratingPanel}>
              <View
                style={[
                  styles.scoreBannerRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <View style={styles.scoreNumPill}>
                  <Star
                    size={15}
                    color={colors.status.rating}
                    fill={colors.status.rating}
                  />
                  <Text style={styles.scoreNumText}>
                    {rating}.0 {t('ratingModal.outOfFive')}
                  </Text>
                </View>
                <Text style={styles.scoreLevelText}>{levelLabel}</Text>
              </View>

              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const isFilled = starVal <= rating;
                  return (
                    <Pressable
                      key={starVal}
                      accessibilityRole="button"
                      accessibilityLabel={`${starVal} / 5`}
                      accessibilityState={{ selected: isFilled }}
                      onPress={() => setRating(starVal)}
                      style={({ pressed }) => [
                        styles.starButton,
                        isFilled && styles.starButtonActive,
                        pressed && styles.btnPressed,
                      ]}
                    >
                      <Star
                        size={28}
                        color={
                          isFilled ? colors.status.rating : colors.borderStrong
                        }
                        fill={isFilled ? colors.status.rating : 'transparent'}
                        strokeWidth={2}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Quick Structured Evaluation Aspects */}
            <View style={styles.sectionBlock}>
              <Text
                style={[
                  styles.sectionLabel,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t('ratingModal.aspectsLabel')}
              </Text>
              <View
                style={[
                  styles.chipsWrap,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {ASPECT_OPTIONS.map((aspect) => {
                  const active = selectedAspects.includes(aspect.id);
                  return (
                    <Pressable
                      key={aspect.id}
                      accessibilityRole="button"
                      accessibilityLabel={t(aspect.labelKey)}
                      accessibilityState={{ selected: active }}
                      onPress={() => toggleAspect(aspect.id)}
                      style={({ pressed }) => [
                        styles.aspectChip,
                        active && styles.aspectChipActive,
                        pressed && styles.btnPressed,
                      ]}
                    >
                      {active ? (
                        <Check
                          size={13}
                          color={colors.primary}
                          strokeWidth={2.5}
                        />
                      ) : null}
                      <Text
                        style={[
                          styles.aspectChipText,
                          active && styles.aspectChipTextActive,
                        ]}
                      >
                        {t(aspect.labelKey)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Optional Appreciation Tip */}
            <View style={styles.sectionBlock}>
              <Text
                style={[
                  styles.sectionLabel,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t('ratingModal.tipLabel')}
              </Text>
              <View
                style={[
                  styles.tipRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {TIP_OPTIONS.map((amt) => {
                  const active = selectedTip === amt;
                  const label =
                    amt === 0
                      ? t('ratingModal.noTip')
                      : `+${amt} ${t('ratingModal.currencyEgp')}`;
                  return (
                    <Pressable
                      key={amt}
                      accessibilityRole="button"
                      accessibilityLabel={label}
                      accessibilityState={{ selected: active }}
                      onPress={() => setSelectedTip(amt)}
                      style={({ pressed }) => [
                        styles.tipPill,
                        active && styles.tipPillActive,
                        pressed && styles.btnPressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tipPillText,
                          active && styles.tipPillTextActive,
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Comment Input */}
            <View style={styles.sectionBlock}>
              <Text
                style={[
                  styles.sectionLabel,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t('ratingModal.commentLabel')}
              </Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                placeholder={t('ratingModal.commentPlaceholder')}
                placeholderTextColor={colors.textMuted}
                value={comment}
                onChangeText={setComment}
                multiline
                numberOfLines={3}
                textAlign={isRTL ? 'right' : 'left'}
              />
            </View>
          </ScrollView>

          {/* Footer Submit Button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ratingModal.submitRating')}
            onPress={handleSubmit}
            disabled={isSubmitting}
            style={({ pressed }) => [
              styles.submitButton,
              pressed && styles.submitButtonPressed,
              isSubmitting && styles.btnPressed,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color={colors.textInverse} />
            ) : (
              <>
                <Check size={18} color={colors.textInverse} strokeWidth={2.6} />
                <Text style={styles.submitButtonText}>
                  {t('ratingModal.submitRating')}
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.gutter,
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      width: '100%',
      maxWidth: 460,
      maxHeight: '90%',
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: colors.border,
      gap: spacing.md,
      zIndex: 10,
    },
    headerRow: {
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    headerTextCol: {
      flex: 1,
      gap: 2,
    },
    headerTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      fontWeight: '800',
    },
    headerSubtitle: {
      ...typography.caption,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    closeBtn: {
      width: spacing.minTouchTarget,
      height: spacing.minTouchTarget,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scrollBody: {
      gap: spacing.md,
      paddingBottom: spacing.xs,
    },
    contextCard: {
      backgroundColor: colors.background,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.xs,
    },
    contextOrderTitle: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
      fontWeight: '700',
    },
    contextMetaRow: {
      width: '100%',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    providerBadge: {
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      borderRadius: radius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
    },
    providerBadgeText: {
      ...typography.caption,
      color: colors.primaryDark,
      fontWeight: '700',
    },
    contextDateText: {
      ...typography.caption,
      color: colors.textMuted,
    },
    ratingPanel: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.sm,
      alignItems: 'center',
    },
    scoreBannerRow: {
      width: '100%',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    scoreNumPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.status.ratingBg,
      borderWidth: 1,
      borderColor: colors.status.ratingBorder,
      borderRadius: radius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
    },
    scoreNumText: {
      ...typography.caption,
      color: colors.textPrimary,
      fontWeight: '800',
    },
    scoreLevelText: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '800',
    },
    starsRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.xs,
    },
    starButton: {
      width: starBtnDim,
      height: starBtnDim,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    starButtonActive: {
      backgroundColor: colors.status.ratingBg,
      borderColor: colors.status.ratingBorder,
    },
    sectionBlock: {
      gap: spacing.xs,
    },
    sectionLabel: {
      ...typography.caption,
      color: colors.textPrimary,
      fontWeight: '800',
    },
    chipsWrap: {
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    aspectChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: 40,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    aspectChipActive: {
      backgroundColor: colors.primaryBg,
      borderColor: colors.primaryBorder,
    },
    aspectChipText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    aspectChipTextActive: {
      color: colors.primaryDark,
      fontWeight: '700',
    },
    tipRow: {
      gap: spacing.xs,
      flexWrap: 'wrap',
    },
    tipPill: {
      flex: 1,
      minWidth: 72,
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tipPillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    tipPillText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    tipPillTextActive: {
      color: colors.textInverse,
      fontWeight: '800',
    },
    textInput: {
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      color: colors.textPrimary,
      ...typography.bodyMedium,
    },
    textArea: {
      minHeight: 82,
      textAlignVertical: 'top',
    },
    submitButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: spacing.minTouchTarget,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      gap: spacing.xs,
    },
    submitButtonPressed: {
      backgroundColor: colors.primaryDark,
    },
    submitButtonText: {
      ...typography.button,
      color: colors.textInverse,
      fontWeight: '800',
    },
    btnPressed: {
      opacity: 0.78,
    },
  });
