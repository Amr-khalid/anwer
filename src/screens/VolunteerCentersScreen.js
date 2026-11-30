// Volunteer & Charity Centers Screen (Matching Web App /volunteer)
// Governed by AGENTS.md & GEMINI.md - 48dp Touch Targets, Zero Hardcoded Strings, Zero Emojis, Zero Raw Colors

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors as defaultColors } from '../theme/colors';
import { spacing, radius } from '../theme/spacing';
import { typography } from '../theme/typography';
import { useTheme } from '../context/ThemeContext';
import { useLocalization } from '../context/LocalizationContext';
import { useAuth } from '../context/AuthContext';
import { Header } from '../components/common/Header';
import { BottomTabBar } from '../components/common/BottomTabBar';
import { VolunteerRegistrationModal } from '../components/common/VolunteerRegistrationModal';
import { NavigationMenuModal } from '../components/common/NavigationMenuModal';
import { CreateRequestModal } from '../components/common/CreateRequestModal';
import { volunteerService } from '../services/volunteerService';
import {
  Heart,
  Search,
  MapPin,
  Users,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Phone,
  Flame,
  Building2,
  Layers,
  GraduationCap,
  Sparkles,
} from 'lucide-react-native';

const catIconDim = 32;

const VOLUNTEER_TABS = [
  { id: 'all', labelKey: 'volunteerSection.tabAll', icon: Layers },
  { id: 'charity', labelKey: 'volunteerSection.tabCharity', icon: Heart },
  { id: 'food_bank', labelKey: 'volunteerSection.tabFoodBank', icon: Sparkles },
  { id: 'orphanage', labelKey: 'volunteerSection.tabOrphanage', icon: Users },
  { id: 'hospital', labelKey: 'volunteerSection.tabHospital', icon: Building2 },
  { id: 'elderly', labelKey: 'volunteerSection.tabElderly', icon: Users },
  { id: 'education', labelKey: 'volunteerSection.tabEducation', icon: GraduationCap },
];

export const VolunteerCentersScreen = ({ navigation }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();
  const { requireAuth } = useAuth();

  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCenterForReg, setSelectedCenterForReg] = useState(null);
  const [registrationModalVisible, setRegistrationModalVisible] = useState(false);
  const [menuModalVisible, setMenuModalVisible] = useState(false);
  const [createRequestVisible, setCreateRequestVisible] = useState(false);

  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchLiveCenters = async () => {
    try {
      setLoading(true);
      const params = {};
      if (activeTab !== 'all') params.type = activeTab;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      const res = await volunteerService.getCenters(params);
      if (Array.isArray(res) && res.length > 0) {
        setCenters(res);
      }
    } catch (err) {
      console.warn('Failed to load centers:', err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchLiveCenters();
  }, [activeTab]);

  const filteredCenters = useMemo(() => {
    return centers.filter((c) => {
      if (activeTab !== 'all' && c.type !== activeTab) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = (c.name || '').toLowerCase().includes(q);
        const matchesDesc = (c.description || '').toLowerCase().includes(q);
        const matchesAddr = (c.address || '').toLowerCase().includes(q);
        if (!matchesName && !matchesDesc && !matchesAddr) return false;
      }
      return true;
    });
  }, [centers, activeTab, searchQuery]);

  const handleRegister = (center) => {
    setSelectedCenterForReg(center);
    setRegistrationModalVisible(true);
  };

  const handleRegistrationComplete = async (regData) => {
    if (selectedCenterForReg?._id) {
      try {
        await volunteerService.registerVolunteer(selectedCenterForReg._id, regData);
      } catch (err) {
        console.warn('Failed to submit volunteer registration:', err);
      }
      fetchLiveCenters();
    }
  };

  const handleContact = (center) => {
    Linking.openURL(`tel:${center.phone}`).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header */}
      <Header
        title={t('volunteerSection.screenTitle')}
        subtitle={t('volunteerSection.screenSubtitle')}
        showBack={true}
        onBack={() => navigation.navigate('Home')}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Search Bar */}
        <View style={styles.searchWrap}>
          <Search size={18} color={colors.textSecondary} strokeWidth={2.2} />
          <TextInput
            style={styles.searchInput}
            placeholder={t('marketplace.searchPlaceholder')}
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            textAlign={isRTL ? 'right' : 'left'}
          />
        </View>

        {/* Category Filter Chips Horizontal */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {VOLUNTEER_TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            const IconComp = tab.icon;
            return (
              <Pressable
                key={tab.id}
                accessibilityRole="button"
                accessibilityLabel={t(tab.labelKey)}
                accessibilityState={{ selected: isSelected }}
                onPress={() => setActiveTab(tab.id)}
                style={[
                  styles.tabChip,
                  isSelected && styles.tabChipSelected,
                ]}
              >
                <IconComp
                  size={16}
                  color={isSelected ? colors.primary : colors.textSecondary}
                  strokeWidth={2.2}
                />
                <Text
                  style={[
                    styles.tabChipText,
                    isSelected && styles.tabChipTextSelected,
                  ]}
                >
                  {t(tab.labelKey)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Centers Cards Feed */}
        <View style={styles.centersFeed}>
          {filteredCenters.map((center) => {
            const isUrgent = center.urgency === 'urgent';
            const progressPct = Math.round(
              (center.volunteersRegistered / center.volunteersNeeded) * 100
            );

            return (
              <View key={center._id} style={styles.card}>
                {/* Header Row */}
                <View style={styles.cardHeader}>
                  <View style={styles.cardTitleWrap}>
                    <View style={styles.nameRow}>
                      <Text style={styles.centerName}>{center.name}</Text>
                      {center.verified && (
                        <View style={styles.verifiedBadge}>
                          <ShieldCheck size={12} color={colors.status.success} strokeWidth={2.4} />
                        </View>
                      )}
                    </View>
                    <Text style={styles.centerAddress}>
                      {center.address} ({center.distanceKm} {t('lamarDesign.routeKm')})
                    </Text>
                  </View>

                  {isUrgent && (
                    <View style={styles.urgentBadge}>
                      <Flame size={12} color={colors.status.emergency} strokeWidth={2.4} />
                      <Text style={styles.urgentBadgeText}>
                        {t('volunteerSection.urgentCampaign')}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Description */}
                <Text style={styles.centerDesc} numberOfLines={2}>
                  {center.description}
                </Text>

                {/* Progress bar */}
                <View style={styles.progressContainer}>
                  <View style={styles.progressMeta}>
                    <Text style={styles.progressLabel}>
                      {center.volunteersRegistered} / {center.volunteersNeeded} {t('volunteerSection.volunteersCount')}
                    </Text>
                    <Text style={styles.progressPct}>{progressPct}%</Text>
                  </View>
                  <View style={styles.progressBarTrack}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { width: `${progressPct}%` },
                      ]}
                    />
                  </View>
                </View>

                {/* Actions */}
                <View style={styles.cardActions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('volunteerSection.contactCenter')}
                    onPress={() => handleContact(center)}
                    style={styles.contactBtn}
                  >
                    <Phone size={16} color={colors.textSecondary} strokeWidth={2.2} />
                    <Text style={styles.contactBtnText}>
                      {t('volunteerSection.contactCenter')}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('volunteerSection.registerVolunteerBtn')}
                    onPress={() => handleRegister(center)}
                    style={styles.registerBtn}
                  >
                    <Heart size={16} color={colors.textInverse} strokeWidth={2.4} />
                    <Text style={styles.registerBtnText}>
                      {t('volunteerSection.registerVolunteerBtn')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Bottom Navigation Bar */}
      <BottomTabBar
        activeTab="UserProfile"
        onSelectTab={(tab) => {
          if (tab === 'Home') navigation.navigate('Home');
          if (tab === 'Map') navigation.navigate('Map');
          if (tab === 'OrderHistory') navigation.navigate('OrderHistory');
          if (tab === 'Messages') navigation.navigate('Messages');
          if (tab === 'ActiveOrder') navigation.navigate('ActiveOrder');
          if (tab === 'UserProfile') navigation.navigate('UserProfile');
        }}
        onCenterPress={() => requireAuth(() => setCreateRequestVisible(true), 'publish')}
      />

      {/* Navigation Menu Modal (القائمة الرئيسية والخدمات) */}
      <NavigationMenuModal
        visible={menuModalVisible}
        onClose={() => setMenuModalVisible(false)}
        navigation={navigation}
        onOpenSos={() => navigation.navigate('RequestEmergency', { categoryKey: 'roadside' })}
      />

      {/* 3-Step Create Request Modal */}
      <CreateRequestModal
        visible={createRequestVisible}
        onClose={() => setCreateRequestVisible(false)}
        onRequestCreated={() => {
          setCreateRequestVisible(false);
        }}
      />

      {/* Volunteer Registration Modal */}
      <VolunteerRegistrationModal
        visible={registrationModalVisible}
        center={selectedCenterForReg}
        onClose={() => setRegistrationModalVisible(false)}
        onRegistered={(regData) => {
          setRegistrationModalVisible(false);
          handleRegistrationComplete(regData);
        }}
      />
    </SafeAreaView>
  );
};

const createStyles = (colors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    ...typography.body2,
  },
  chipsScroll: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabChipSelected: {
    backgroundColor: colors.primaryBg,
    borderColor: colors.primaryBorder,
  },
  tabChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  tabChipTextSelected: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  centersFeed: {
    gap: spacing.md,
  },
  card: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardTitleWrap: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  centerName: {
    ...typography.subtitle1,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  verifiedBadge: {
    padding: 2,
    borderRadius: radius.xs,
    backgroundColor: colors.status.successBg,
  },
  centerAddress: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  urgentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.status.emergencyBg,
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
  },
  urgentBadgeText: {
    ...typography.overline,
    color: colors.status.emergency,
    fontWeight: '800',
  },
  centerDesc: {
    ...typography.body2,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  progressContainer: {
    gap: 4,
    paddingTop: spacing.xs,
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  progressPct: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '800',
  },
  progressBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceSubtle,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 3,
  },
  cardActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  contactBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  contactBtnText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  registerBtn: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  registerBtnText: {
    ...typography.button,
    color: colors.textInverse,
    fontWeight: '800',
  },
});

