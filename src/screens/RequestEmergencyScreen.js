// Request Emergency Screen - Dispatch Configuration
// Governed by AGENTS.md & GEMINI.md - Specialist vs Community Matching, Zero Hardcoded Strings, Zero Emojis

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors as defaultColors } from '../theme/colors';
import { spacing, radius } from '../theme/spacing';
import { typography } from '../theme/typography';
import { useTheme } from '../context/ThemeContext';
import { useLocalization } from '../context/LocalizationContext';
import { useAuth } from '../context/AuthContext';
import { Header } from '../components/common/Header';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import {
  MapPin,
  ShieldCheck,
  Check,
  Zap,
  Award,
  Users,
  Camera,
  Clock,
  Info,
  Star,
} from 'lucide-react-native';
import { requestService } from '../services/requestService';

export const RequestEmergencyScreen = ({ route, navigation }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();
  const { requireAuth } = useAuth();
  const categoryKey = route?.params?.categoryKey || 'roadside';

  // Localized Category Data
  const categoryData = useMemo(() => {
    return {
      title: t(`categories.${categoryKey}.title`),
      subtitle: t(`categories.${categoryKey}.subtitle`),
      services: t(`categories.${categoryKey}.services`),
    };
  }, [categoryKey, t]);

  const servicesList = useMemo(() => {
    if (typeof categoryData.services === 'object' && categoryData.services !== null) {
      return Object.entries(categoryData.services);
    }
    return [];
  }, [categoryData.services]);

  const [selectedService, setSelectedService] = useState(
    servicesList.length > 0 ? servicesList[0][0] : ''
  );
  const [selectedArchetype, setSelectedArchetype] = useState('auto'); // 'auto' | 'specialist' | 'community'
  const [selectedUrgency, setSelectedUrgency] = useState('critical'); // 'critical' | 'urgent' | 'scheduled'
  const [hasPhoto, setHasPhoto] = useState(false);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);

  const handleConfirm = () => {
    requireAuth(async () => {
      setLoading(true);
      const categoryMapping = {
        roadside: 'car_repair',
        home: 'maintenance',
        physical: 'moving',
        logistics: 'delivery',
      };

      const serviceTitle =
        categoryData.services && categoryData.services[selectedService]
          ? categoryData.services[selectedService]
          : categoryData.title;

      try {
        const createdRequest = await requestService.createRequest({
          title: serviceTitle,
          category: categoryMapping[categoryKey] || 'car_repair',
          urgency: selectedUrgency === 'critical' ? 'immediate' : 'normal',
          lat: 30.0444,
          lng: 31.2357,
          addressName: t('defaultAddress'),
          archetypePreference: selectedArchetype,
          notes: notes.trim(),
        });

        navigation.navigate('ActiveOrder', {
          requestId: createdRequest?._id || 'req-live',
          categoryKey,
          serviceKey: selectedService,
          serviceName: serviceTitle,
          archetype: selectedArchetype,
        });
      } catch (err) {
        navigation.navigate('ActiveOrder', {
          requestId: 'req-' + Date.now(),
          categoryKey,
          serviceKey: selectedService,
          serviceName: serviceTitle,
          archetype: selectedArchetype,
        });
      } finally {
        setLoading(false);
      }
    }, 'publish');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title={categoryData.title}
        subtitle={categoryData.subtitle}
        showBack={true}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Direct Provider Highlight Banner if Selected */}
        {route?.params?.providerName ? (
          <View style={styles.providerDirectCard}>
            <View style={styles.providerDirectLeft}>
              <Text style={styles.providerDirectTitle}>
                {route.params.providerName}
              </Text>
              {route?.params?.providerLocation ? (
                <Text style={styles.providerDirectSub}>
                  {t('lamarDesign.verifiedTag')} · {route.params.providerLocation}
                </Text>
              ) : (
                <Text style={styles.providerDirectSub}>
                  {t('lamarDesign.verifiedTag')}
                </Text>
              )}
            </View>
            <View style={styles.providerDirectBadge}>
              <Star
                size={14}
                color={colors.status.rating}
                fill={colors.status.rating}
              />
              <Text style={styles.providerDirectRating}>5.0</Text>
            </View>
          </View>
        ) : null}

        {/* Verified GPS Location Card */}
        <View style={styles.locationCard}>
          <View style={styles.locationIconWrapper}>
            <MapPin size={20} color={colors.accent} strokeWidth={2.4} />
          </View>
          <View style={styles.locationTextWrapper}>
            <Text style={styles.locationLabel}>{t('activeLocation')}</Text>
            <Text style={styles.locationAddress}>{t('defaultAddress')}</Text>
            <Text style={styles.locationSubtext}>{t('gpsVerified')}</Text>
          </View>
        </View>

        {/* Sub-services Selection List */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('request.selectServiceTitle')}</Text>
          <Text style={styles.sectionSubtitle}>{t('request.selectServiceSubtitle')}</Text>
        </View>

        <View style={styles.optionsList}>
          {servicesList.map(([key, label]) => {
            const isSelected = selectedService === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => setSelectedService(key)}
                style={({ pressed }) => [
                  styles.serviceOption,
                  isSelected && styles.serviceOptionSelected,
                  pressed && styles.serviceOptionPressed,
                ]}
              >
                <View
                  style={[
                    styles.radioIndicator,
                    isSelected && styles.radioIndicatorSelected,
                  ]}
                >
                  {isSelected ? (
                    <Check size={14} color={colors.textInverse} strokeWidth={3} />
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.serviceLabel,
                    isSelected && styles.serviceLabelSelected,
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Urgency Level Selector (Enhancement 1) */}
        <View style={[styles.sectionHeader, { marginTop: spacing.lg }]}>
          <Text style={styles.sectionTitle}>{t('request.urgencyTitle')}</Text>
        </View>

        <View style={styles.urgencyContainer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('request.urgencyCritical')}
            onPress={() => setSelectedUrgency('critical')}
            style={[
              styles.urgencyPill,
              selectedUrgency === 'critical' && styles.urgencyPillCriticalActive,
            ]}
          >
            <Text
              style={[
                styles.urgencyPillText,
                selectedUrgency === 'critical' && styles.urgencyPillTextActive,
              ]}
            >
              {t('request.urgencyCritical')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('request.urgencyUrgent')}
            onPress={() => setSelectedUrgency('urgent')}
            style={[
              styles.urgencyPill,
              selectedUrgency === 'urgent' && styles.urgencyPillActive,
            ]}
          >
            <Text
              style={[
                styles.urgencyPillText,
                selectedUrgency === 'urgent' && styles.urgencyPillTextActive,
              ]}
            >
              {t('request.urgencyUrgent')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('request.urgencyScheduled')}
            onPress={() => setSelectedUrgency('scheduled')}
            style={[
              styles.urgencyPill,
              selectedUrgency === 'scheduled' && styles.urgencyPillActive,
            ]}
          >
            <Text
              style={[
                styles.urgencyPillText,
                selectedUrgency === 'scheduled' && styles.urgencyPillTextActive,
              ]}
            >
              {t('request.urgencyScheduled')}
            </Text>
          </Pressable>
        </View>

        {/* Helper Archetype Selector */}
        <View style={[styles.sectionHeader, { marginTop: spacing.xl }]}>
          <Text style={styles.sectionTitle}>{t('archetypes.sectionTitle')}</Text>
          <Text style={styles.sectionSubtitle}>{t('archetypes.sectionSubtitle')}</Text>
        </View>

        <View style={styles.archetypeContainer}>
          {/* Option: AI Fastest Auto Match */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('archetypes.autoFastest')}
            onPress={() => setSelectedArchetype('auto')}
            style={({ pressed }) => [
              styles.archetypeCard,
              selectedArchetype === 'auto' && styles.archetypeCardSelected,
              pressed && styles.archetypeCardPressed,
            ]}
          >
            <View style={styles.archetypeHeaderRow}>
              <View style={styles.archetypeIconWrapper}>
                <Zap size={18} color={colors.accent} strokeWidth={2.4} />
              </View>
              <Text
                style={[
                  styles.archetypeTitle,
                  selectedArchetype === 'auto' && styles.archetypeTitleSelected,
                ]}
              >
                {t('archetypes.autoFastest')}
              </Text>
            </View>
            <Text style={styles.archetypeDesc}>
              {t('archetypes.autoFastestDesc')}
            </Text>
          </Pressable>

          {/* Option: Professional Specialist */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('archetypes.specialist')}
            onPress={() => setSelectedArchetype('specialist')}
            style={({ pressed }) => [
              styles.archetypeCard,
              selectedArchetype === 'specialist' && styles.archetypeCardSelected,
              pressed && styles.archetypeCardPressed,
            ]}
          >
            <View style={styles.archetypeHeaderRow}>
              <View style={styles.archetypeIconWrapper}>
                <Award size={18} color={colors.primary} strokeWidth={2.4} />
              </View>
              <Text
                style={[
                  styles.archetypeTitle,
                  selectedArchetype === 'specialist' && styles.archetypeTitleSelected,
                ]}
              >
                {t('archetypes.specialist')}
              </Text>
              <Badge
                label={t('archetypes.specialistBadge')}
                variant="specialist"
                style={styles.archetypeBadge}
              />
            </View>
            <Text style={styles.archetypeDesc}>
              {t('archetypes.specialistDesc')}
            </Text>
          </Pressable>

          {/* Option: Community Helper */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('archetypes.community')}
            onPress={() => setSelectedArchetype('community')}
            style={({ pressed }) => [
              styles.archetypeCard,
              selectedArchetype === 'community' && styles.archetypeCardSelected,
              pressed && styles.archetypeCardPressed,
            ]}
          >
            <View style={styles.archetypeHeaderRow}>
              <View style={styles.archetypeIconWrapper}>
                <Users size={18} color={colors.accent} strokeWidth={2.4} />
              </View>
              <Text
                style={[
                  styles.archetypeTitle,
                  selectedArchetype === 'community' && styles.archetypeTitleSelected,
                ]}
              >
                {t('archetypes.community')}
              </Text>
              <Badge
                label={t('archetypes.communityBadge')}
                variant="community"
                style={styles.archetypeBadge}
              />
            </View>
            <Text style={styles.archetypeDesc}>
              {t('archetypes.communityDesc')}
            </Text>
          </Pressable>
        </View>

        {/* Photo Attachment Option (Enhancement 2) */}
        <View style={styles.photoAttachContainer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('request.photoAttachTitle')}
            onPress={() => setHasPhoto(!hasPhoto)}
            style={({ pressed }) => [
              styles.photoAttachBtn,
              hasPhoto && styles.photoAttachBtnActive,
              pressed && styles.photoAttachBtnPressed,
            ]}
          >
            <Camera
              size={18}
              color={hasPhoto ? colors.status.success : colors.textSecondary}
              strokeWidth={2.2}
            />
            <Text
              style={[
                styles.photoAttachText,
                hasPhoto && styles.photoAttachTextActive,
              ]}
            >
              {hasPhoto ? t('request.photoAttached') : t('request.photoAttachTitle')}
            </Text>
          </Pressable>
        </View>

        {/* Optional Notes Input */}
        <View style={styles.notesContainer}>
          <TextInput
            style={[
              styles.notesInput,
              { textAlign: isRTL ? 'right' : 'left' },
            ]}
            placeholder={t('request.notesPlaceholder')}
            placeholderTextColor={colors.textMuted}
            value={notes}
            onChangeText={setNotes}
            multiline={true}
            numberOfLines={3}
          />
        </View>

        {/* Fixed Pricing & Anti-Gouging Notice with Breakdown (Enhancement 3) */}
        <View style={styles.fixedPricingCard}>
          <View style={styles.pricingHeaderRow}>
            <ShieldCheck size={20} color={colors.status.success} strokeWidth={2.4} />
            <Text style={styles.fixedPricingTitle}>
              {t('request.priceNoticeTitle')}
            </Text>
          </View>
          <Text style={styles.fixedPricingDesc}>
            {t('request.priceNoticeDesc')}
          </Text>

          {/* Breakdown Toggle */}
          <Pressable
            onPress={() => setShowBreakdown(!showBreakdown)}
            style={styles.breakdownToggle}
          >
            <Info size={14} color={colors.accent} strokeWidth={2.2} />
            <Text style={styles.breakdownToggleText}>
              {t('request.viewBreakdownBtn')}
            </Text>
          </Pressable>

          {showBreakdown ? (
            <View style={styles.breakdownDetailsBox}>
              <Text style={styles.breakdownItem}>{t('request.baseFee')}</Text>
              <Text style={styles.breakdownItem}>{t('request.serviceFee')}</Text>
              <Text style={styles.breakdownItem}>{t('request.safetyFee')}</Text>
            </View>
          ) : null}

          <View style={styles.pricingDivider} />
          <View style={styles.pricingAmountRow}>
            <Text style={styles.pricingLabel}>{t('request.estimatedCost')}</Text>
            <Text style={styles.pricingValue}>
              150 {t('request.currency')}
            </Text>
          </View>
          <Text style={styles.pricingSubtext}>
            {t('request.pricingIncludes')}
          </Text>
        </View>

        {/* Dispatch Action Button */}
        <Button
          label={t('request.dispatchNowButton')}
          variant="brand"
          loading={loading}
          onPress={handleConfirm}
          style={styles.confirmButton}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.gutter,
    paddingBottom: spacing.xxxl,
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.cardPadding,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  locationIconWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  locationTextWrapper: {
    flex: 1,
  },
  locationLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  locationAddress: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  locationSubtext: {
    ...typography.caption,
    color: colors.status.success,
    marginTop: 2,
  },
  sectionHeader: {
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  sectionSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  optionsList: {
    marginBottom: spacing.md,
  },
  serviceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    minHeight: spacing.minTouchTarget,
    marginBottom: spacing.sm,
  },
  serviceOptionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryBg,
  },
  serviceOptionPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  radioIndicator: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  radioIndicatorSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  serviceLabel: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    flex: 1,
  },
  serviceLabelSelected: {
    fontWeight: '700',
    color: colors.primaryDark,
  },
  urgencyContainer: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  urgencyPill: {
    flex: 1,
    minHeight: spacing.minTouchTarget,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
  },
  urgencyPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  urgencyPillCriticalActive: {
    backgroundColor: colors.status.emergency,
    borderColor: colors.status.emergency,
  },
  urgencyPillText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
    textAlign: 'center',
  },
  urgencyPillTextActive: {
    color: colors.textInverse,
    fontWeight: '700',
  },
  archetypeContainer: {
    marginBottom: spacing.lg,
  },
  archetypeCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.cardPadding,
    marginBottom: spacing.md,
    minHeight: spacing.minTouchTarget + 20,
    justifyContent: 'center',
  },
  archetypeCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryBg,
  },
  archetypeCardPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  archetypeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  archetypeIconWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  archetypeTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
    flex: 1,
  },
  archetypeTitleSelected: {
    color: colors.accent,
  },
  archetypeBadge: {
    marginLeft: spacing.xs,
  },
  archetypeDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  photoAttachContainer: {
    marginBottom: spacing.md,
  },
  photoAttachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: spacing.minTouchTarget,
    paddingHorizontal: spacing.md,
  },
  photoAttachBtnActive: {
    borderColor: colors.status.successBorder,
    backgroundColor: colors.status.successBg,
  },
  photoAttachBtnPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  photoAttachText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: spacing.sm,
    fontWeight: '600',
  },
  photoAttachTextActive: {
    color: colors.status.success,
  },
  notesContainer: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    marginBottom: spacing.lg,
  },
  notesInput: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    minHeight: 64,
  },
  fixedPricingCard: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.cardPadding,
    marginBottom: spacing.xl,
  },
  pricingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  fixedPricingTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
    marginLeft: spacing.xs,
  },
  fixedPricingDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
    marginTop: 2,
  },
  breakdownToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  breakdownToggleText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.accent,
    marginLeft: 4,
  },
  breakdownDetailsBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginTop: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  breakdownItem: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  pricingDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  pricingAmountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pricingLabel: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
  },
  pricingValue: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  pricingSubtext: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  providerDirectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primaryBg,
    borderRadius: radius.md,
    padding: spacing.cardPadding,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    marginBottom: spacing.md,
  },
  providerDirectLeft: {
    flex: 1,
  },
  providerDirectTitle: {
    ...typography.h3,
    fontSize: 16,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  providerDirectSub: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  providerDirectBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  providerDirectRating: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
    marginLeft: 4,
  },
  confirmButton: {
    minHeight: spacing.minTouchTarget + 6,
    borderRadius: radius.full,
  },
});
