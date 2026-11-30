// Volunteer Registration Modal - Join Charity & Humanitarian Missions
// Matching Web Version (VolunteerRegistrationModal.js)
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
import {
  X,
  Check,
  Heart,
  Calendar,
  AlertCircle,
  ShieldCheck,
  Phone,
  User,
} from 'lucide-react-native';

const DAYS_KEYS = [
  { id: 'sat', key: 'volunteerSection.daySat' },
  { id: 'sun', key: 'volunteerSection.daySun' },
  { id: 'mon', key: 'volunteerSection.dayMon' },
  { id: 'tue', key: 'volunteerSection.dayTue' },
  { id: 'wed', key: 'volunteerSection.dayWed' },
  { id: 'thu', key: 'volunteerSection.dayThu' },
  { id: 'fri', key: 'volunteerSection.dayFri' },
];

export const VolunteerRegistrationModal = ({
  visible,
  center,
  onClose,
  onRegistered,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();

  const [name, setName] = useState('أحمد الشناوي');
  const [phone, setPhone] = useState('01012345678');
  const [selectedDays, setSelectedDays] = useState(['sat', 'fri']);
  const [skills, setSkills] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (visible) {
      setErrorMessage('');
    }
  }, [visible]);

  const toggleDay = (dayId) => {
    if (selectedDays.includes(dayId)) {
      setSelectedDays(selectedDays.filter((d) => d !== dayId));
    } else {
      setSelectedDays([...selectedDays, dayId]);
    }
  };

  const handleSubmit = async () => {
    setErrorMessage('');
    if (!name.trim()) {
      setErrorMessage(t('publishRequest.titleRequired'));
      return;
    }
    if (!phone.trim()) {
      setErrorMessage(t('publishRequest.phoneRequired'));
      return;
    }

    setIsSubmitting(true);
    try {
      const regData = {
        centerId: center?._id || 'vol-1',
        centerName: center?.name || 'جمعية خيرية',
        volunteerName: name.trim(),
        volunteerPhone: phone.trim(),
        availableDays: selectedDays,
        skills: skills.trim(),
        notes: notes.trim(),
        registeredAt: new Date().toISOString(),
      };

      if (onRegistered) {
        onRegistered(regData);
      }
      onClose();
    } catch (err) {
      setErrorMessage(t('publishRequest.publishError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!visible || !center) return null;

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
                {t('volunteerSection.modalTitle')}
              </Text>
              <Text style={styles.headerSubtitle}>
                {t('volunteerSection.modalSubtitle')}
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
          {errorMessage ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={18} color={colors.status.emergency} strokeWidth={2.2} />
              <Text style={styles.errorBannerText}>{errorMessage}</Text>
            </View>
          ) : null}

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Center Summary */}
            <View style={styles.centerSummaryCard}>
              <Text style={styles.centerSummaryName}>
                {center.name}
              </Text>
              <Text style={styles.centerSummaryAddress}>
                {center.location?.addressName || center.address}
              </Text>
            </View>

            {/* Volunteer Name */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {t('volunteerSection.nameLabel')}
              </Text>
              <TextInput
                style={styles.textInput}
                value={name}
                onChangeText={setName}
                textAlign={isRTL ? 'right' : 'left'}
              />
            </View>

            {/* Volunteer Phone */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {t('volunteerSection.phoneLabel')}
              </Text>
              <TextInput
                style={styles.textInput}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                textAlign="left"
              />
            </View>

            {/* Days Available */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {t('volunteerSection.daysLabel')}
              </Text>
              <View style={styles.daysGrid}>
                {DAYS_KEYS.map((item) => {
                  const isSelected = selectedDays.includes(item.id);
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityLabel={t(item.key)}
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => toggleDay(item.id)}
                      style={[
                        styles.dayChip,
                        isSelected && styles.dayChipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayChipText,
                          isSelected && styles.dayChipTextSelected,
                        ]}
                      >
                        {t(item.key)}
                      </Text>
                      {isSelected ? (
                        <Check size={14} color={colors.textInverse} strokeWidth={2.4} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Skills & Experience */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {t('volunteerSection.skillsLabel')}
              </Text>
              <TextInput
                style={styles.textInput}
                placeholder={t('volunteerSection.skillsPlaceholder')}
                placeholderTextColor={colors.textMuted}
                value={skills}
                onChangeText={setSkills}
                textAlign={isRTL ? 'right' : 'left'}
              />
            </View>

            {/* Additional Notes */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {t('volunteerSection.notesLabel')}
              </Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                placeholder={t('volunteerSection.notesPlaceholder')}
                placeholderTextColor={colors.textMuted}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={2}
                textAlign={isRTL ? 'right' : 'left'}
              />
            </View>

            {/* Trust Badge */}
            <View style={styles.trustBadge}>
              <ShieldCheck size={20} color={colors.status.success} strokeWidth={2.4} />
              <Text style={styles.trustBadgeText}>
                {t('volunteerSection.registrationSuccess')}
              </Text>
            </View>
          </ScrollView>

          {/* Footer Submit */}
          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('volunteerSection.submitVolunteer')}
              onPress={handleSubmit}
              disabled={isSubmitting}
              style={({ pressed }) => [
                styles.submitButton,
                pressed && styles.submitButtonPressed,
                isSubmitting && styles.btnDisabled,
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={colors.textInverse} />
              ) : (
                <>
                  <Heart size={18} color={colors.textInverse} strokeWidth={2.4} />
                  <Text style={styles.submitButtonText}>
                    {t('volunteerSection.submitVolunteer')}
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
  centerSummaryCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.brandPurpleBg,
    borderWidth: 1,
    borderColor: colors.brandPurpleBorder,
    gap: 4,
  },
  centerSummaryName: {
    ...typography.subtitle2,
    color: colors.brandPurpleDark,
    fontWeight: '800',
  },
  centerSummaryAddress: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    ...typography.caption,
    color: colors.textPrimary,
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
    minHeight: 64,
    textAlignVertical: 'top',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  dayChip: {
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
  dayChipSelected: {
    backgroundColor: colors.brandPurple,
    borderColor: colors.brandPurpleDark,
  },
  dayChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  dayChipTextSelected: {
    color: colors.textInverse,
    fontWeight: '800',
  },
  trustBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.status.successBg,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
  },
  trustBadgeText: {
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

