// Task Completion & Executive Rating Modal
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  ScrollView,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useLocalization } from '../../context/LocalizationContext';
import { useAuth } from '../../context/AuthContext';
import { requestService } from '../../services/requestService';
import { Button } from './Button';
import { CheckCircle2, Star, Check, ShieldCheck } from 'lucide-react-native';

const COMPLETION_TAGS = [
  { id: 'fast', labelKey: 'order.tagFast' },
  { id: 'honest', labelKey: 'order.tagHonest' },
  { id: 'equipment', labelKey: 'order.tagEquipment' },
  { id: 'punctual', labelKey: 'order.tagPunctual' },
];

export const CompletionModal = ({
  visible,
  requestId,
  orderTitle,
  helperName,
  onClose,
  onViewInvoice,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();
  const { user } = useAuth();

  const [selectedRating, setSelectedRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState(['fast']);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const persistRating = async () => {
    if (!requestId) return;
    try {
      const tagTexts = selectedTags
        .map((id) => {
          const found = COMPLETION_TAGS.find((tg) => tg.id === id);
          return found ? t(found.labelKey) : '';
        })
        .filter(Boolean);
      const reviewText = comment.trim() || tagTexts.join(' • ');
      await requestService.rateRequest(requestId, {
        rating: selectedRating,
        review: reviewText,
        comment: comment.trim(),
        reviewerId: user?._id || user?.id || '',
        reviewerName: user?.name || '',
      });
    } catch (_) {}
  };

  const handleCompleteWithRating = async () => {
    setSubmitting(true);
    try {
      await persistRating();
      if (onClose) await onClose({ rating: selectedRating, tags: selectedTags });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenInvoice = async () => {
    setSubmitting(true);
    try {
      await persistRating();
      if (onViewInvoice) await onViewInvoice();
    } finally {
      setSubmitting(false);
    }
  };

  if (!visible) return null;

  const levelText = t(`ratingModal.level${selectedRating}`);

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={() => onClose && onClose()}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollInner}
          >
            <View style={styles.iconWrapper}>
              <CheckCircle2
                size={30}
                color={colors.status.success}
                strokeWidth={2.4}
              />
            </View>
            <Text style={styles.title}>{t('order.completionModalTitle')}</Text>
            <Text style={styles.desc}>{t('order.completionModalDesc')}</Text>

            {orderTitle || helperName ? (
              <View style={styles.contextStrip}>
                {orderTitle ? (
                  <Text style={styles.contextTitle} numberOfLines={1}>
                    {orderTitle}
                  </Text>
                ) : null}
                {helperName ? (
                  <View
                    style={[
                      styles.helperPill,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    ]}
                  >
                    <ShieldCheck
                      size={13}
                      color={colors.primary}
                      strokeWidth={2.3}
                    />
                    <Text style={styles.helperPillText}>{helperName}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Rating Card */}
            <View style={styles.ratingBox}>
              <View
                style={[
                  styles.ratingHeaderRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Text style={styles.ratingSectionTitle}>
                  {t('order.rateHelper')}
                </Text>
                <View style={styles.scoreChip}>
                  <Star
                    size={13}
                    color={colors.status.rating}
                    fill={colors.status.rating}
                  />
                  <Text style={styles.scoreChipText}>
                    {selectedRating}.0 {t('ratingModal.outOfFive')}
                  </Text>
                </View>
              </View>

              <Text style={styles.levelBadgeText}>{levelText}</Text>

              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= selectedRating;
                  return (
                    <Pressable
                      key={star}
                      accessibilityRole="button"
                      accessibilityLabel={`${star} / 5`}
                      accessibilityState={{ selected: active }}
                      onPress={() => setSelectedRating(star)}
                      style={({ pressed }) => [
                        styles.starPressable,
                        active && styles.starPressableActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Star
                        size={26}
                        color={
                          active ? colors.status.rating : colors.borderStrong
                        }
                        fill={active ? colors.status.rating : 'transparent'}
                        strokeWidth={2}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Appreciation Tags */}
            <View
              style={[
                styles.tagsContainer,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              {COMPLETION_TAGS.map((tag) => {
                const active = selectedTags.includes(tag.id);
                return (
                  <Pressable
                    key={tag.id}
                    accessibilityRole="button"
                    accessibilityLabel={t(tag.labelKey)}
                    accessibilityState={{ selected: active }}
                    onPress={() => toggleTag(tag.id)}
                    style={({ pressed }) => [
                      styles.tagPill,
                      active && styles.tagPillActive,
                      pressed && styles.pressed,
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
                      style={[styles.tagText, active && styles.tagTextActive]}
                    >
                      {t(tag.labelKey)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Optional Comment Input */}
            <TextInput
              style={[
                styles.commentInput,
                { textAlign: isRTL ? 'right' : 'left' },
              ]}
              placeholder={t('order.commentOptionalPlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={comment}
              onChangeText={setComment}
              multiline
              numberOfLines={2}
            />

            {/* Action Buttons */}
            <Button
              label={t('order.downloadInvoiceBtn')}
              variant="outline"
              onPress={handleOpenInvoice}
              disabled={submitting}
              style={styles.invoiceBtn}
            />
            <Button
              label={t('order.completeAndSaveRating')}
              variant="brand"
              loading={submitting}
              onPress={handleCompleteWithRating}
              style={styles.completeBtn}
            />
          </ScrollView>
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
    modalContent: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      width: '100%',
      maxWidth: 460,
      maxHeight: '90%',
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    scrollInner: {
      alignItems: 'center',
      gap: spacing.sm,
    },
    iconWrapper: {
      width: spacing.minTouchTarget,
      height: spacing.minTouchTarget,
      borderRadius: radius.full,
      backgroundColor: colors.status.successBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      ...typography.h3,
      color: colors.textPrimary,
      textAlign: 'center',
      fontWeight: '800',
    },
    desc: {
      ...typography.caption,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 18,
    },
    contextStrip: {
      width: '100%',
      backgroundColor: colors.background,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.sm,
      alignItems: 'center',
      gap: 4,
    },
    contextTitle: {
      ...typography.caption,
      color: colors.textPrimary,
      fontWeight: '700',
    },
    helperPill: {
      alignItems: 'center',
      gap: 4,
    },
    helperPillText: {
      ...typography.caption,
      color: colors.primaryDark,
      fontWeight: '700',
    },
    ratingBox: {
      width: '100%',
      backgroundColor: colors.surfaceSubtle,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      alignItems: 'center',
      gap: spacing.xs,
    },
    ratingHeaderRow: {
      width: '100%',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    ratingSectionTitle: {
      ...typography.caption,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    scoreChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.status.ratingBg,
      borderWidth: 1,
      borderColor: colors.status.ratingBorder,
      borderRadius: radius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
    },
    scoreChipText: {
      ...typography.caption,
      color: colors.textPrimary,
      fontWeight: '800',
    },
    levelBadgeText: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '700',
    },
    starsRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      marginTop: 2,
    },
    starPressable: {
      width: spacing.minTouchTarget,
      height: spacing.minTouchTarget,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    starPressableActive: {
      backgroundColor: colors.status.ratingBg,
      borderColor: colors.status.ratingBorder,
    },
    tagsContainer: {
      width: '100%',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: spacing.xs,
    },
    tagPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      minHeight: 40,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tagPillActive: {
      backgroundColor: colors.primaryBg,
      borderColor: colors.primaryBorder,
    },
    tagText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    tagTextActive: {
      color: colors.primaryDark,
      fontWeight: '700',
    },
    commentInput: {
      width: '100%',
      minHeight: 68,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      ...typography.bodyMedium,
      color: colors.textPrimary,
      textAlignVertical: 'top',
    },
    invoiceBtn: {
      width: '100%',
      marginTop: spacing.xs,
    },
    completeBtn: {
      width: '100%',
    },
    pressed: {
      opacity: 0.78,
    },
  });
