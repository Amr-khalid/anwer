// Requests List & Marketplace Feed Screen (Matching Web App /list)
// Governed by AGENTS.md & GEMINI.md - 48dp Touch Targets, Zero Hardcoded Strings, Zero Emojis, Zero Raw Colors

import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors as defaultColors } from '../theme/colors';
import { spacing, radius } from '../theme/spacing';
import { typography } from '../theme/typography';
import { useTheme } from '../context/ThemeContext';
import { useLocalization } from '../context/LocalizationContext';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { Header } from '../components/common/Header';
import { BottomTabBar } from '../components/common/BottomTabBar';
import { MakeOfferModal } from '../components/common/MakeOfferModal';
import { OrderDetailsModal } from '../components/common/OrderDetailsModal';
import { NavigationMenuModal } from '../components/common/NavigationMenuModal';
import { CreateRequestModal } from '../components/common/CreateRequestModal';
import { requestService } from '../services/requestService';
import { offerService } from '../services/offerService';
import { subscribeRealtimeEvents } from '../components/common/LiveToastBanner';
import {
  extractRequesterId,
  extractRequesterPhone,
  isUserOwnRequest,
} from '../utils/requestOwnership';
import {
  SERVICE_CATEGORIES,
  matchesRequestCategory,
} from '../constants/serviceCatalog';
import {
  Search,
  Clock,
  MapPin,
  Check,
  X,
  Layers,
  Camera,
  Mic,
} from 'lucide-react-native';

const CATEGORIES_TABS = [
  { id: 'all', labelKey: 'marketplace.allCategories', icon: Layers },
  ...SERVICE_CATEGORIES.map((c) => ({
    id: c.id,
    labelKey: c.shortLabelKey,
    icon: c.icon,
  })),
];

export const RadarOffersScreen = ({ navigation }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();
  const { user, requireAuth } = useAuth();
  const { showMyRequestsInFeed } = usePreferences();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [sortBy, setSortBy] = useState('nearest'); // 'nearest' | 'reward' | 'urgent' | 'newest'
  const [loading, setLoading] = useState(false);

  // Modals state
  const [selectedRequestForOffer, setSelectedRequestForOffer] = useState(null);
  const [makeOfferVisible, setMakeOfferVisible] = useState(false);
  const [selectedOrderDetails, setSelectedOrderDetails] = useState(null);
  const [orderDetailsVisible, setOrderDetailsVisible] = useState(false);
  const [menuModalVisible, setMenuModalVisible] = useState(false);
  const [createRequestVisible, setCreateRequestVisible] = useState(false);

  const [requestsList, setRequestsList] = useState([]);

  // Fetch live requests & current user's submitted offers with real-time sync
  useEffect(() => {
    let isMounted = true;
    async function loadRequests(isInitial = false) {
      try {
        if (isInitial) setLoading(true);
        const curUid = user?._id || user?.id ? String(user._id || user.id) : '';
        const curPhone = user?.phone ? String(user.phone) : '';
        const [reqRes, myOffersRes] = await Promise.allSettled([
          requestService.getRequests(),
          curUid || curPhone
            ? offerService.getMyOffers(curUid, curPhone)
            : Promise.resolve([]),
        ]);

        const myBidMap = new Map();
        const extraAcceptedReqs = [];
        if (myOffersRes.status === 'fulfilled' && Array.isArray(myOffersRes.value)) {
          myOffersRes.value.forEach((off) => {
            const rid = String(off.request?._id || off.request || off.requestId || '');
            if (!rid) return;
            const prev = myBidMap.get(rid);
            if (!prev || off.status === 'accepted' || (off.status === 'pending' && prev.status !== 'accepted')) {
              myBidMap.set(rid, off);
            }
            if (off.status === 'accepted' && off.request && typeof off.request === 'object') {
              extraAcceptedReqs.push(off.request);
            }
          });
        }

        const data = reqRes.status === 'fulfilled' && Array.isArray(reqRes.value) ? [...reqRes.value] : [];
        const seen = new Set(data.map((r) => String(r._id || r.id || '')));
        extraAcceptedReqs.forEach((ar) => {
          const aid = String(ar._id || ar.id || '');
          if (aid && !seen.has(aid) && ar.status !== 'cancelled' && ar.status !== 'completed') {
            seen.add(aid);
            data.unshift(ar);
          }
        });

        if (isMounted) {
          const enriched = data.map((item) => {
            const rid = String(item._id || item.id || '');
            const bid = myBidMap.get(rid);
            const isAcceptedByMe = Boolean(
              bid?.status === 'accepted' ||
                ((item.status === 'assigned' || item.status === 'in_progress') &&
                  ((curUid && (String(item.assignedExecutorId || '') === curUid || String(item.assignedExecutor?._id || item.assignedExecutor || '') === curUid)) ||
                    (curPhone && item.assignedExecutorPhone === curPhone)))
            );
            return {
              ...item,
              myOfferStatus: isAcceptedByMe ? 'accepted' : bid?.status || null,
              isAcceptedByMe,
              isOwnRequest: isUserOwnRequest(item, user),
            };
          });
          setRequestsList(enriched);
        }
      } catch (err) {
      } finally {
        if (isMounted && isInitial) setLoading(false);
      }
    }

    loadRequests(true);
    const unsub = subscribeRealtimeEvents((evt) => {
      if (!isMounted || !evt) return;
      const kind = evt.data?.kind || evt.type;
      if (kind === 'OFFER_ACCEPTED' || kind === 'NEW_REQUEST' || kind === 'REQUEST_STATUS_CHANGED' || kind === 'TASK_COMPLETED') {
        loadRequests(false);
      }
    });
    const interval = setInterval(() => {
      loadRequests(false);
    }, 5000);

    return () => {
      isMounted = false;
      unsub();
      clearInterval(interval);
    };
  }, [user?._id, user?.id, user?.phone]);

  // Filtering and Sorting (completed/cancelled requests disappear from active feed)
  const filteredAndSorted = useMemo(() => {
    let result = requestsList.filter((item) => {
      if (!showMyRequestsInFeed && isUserOwnRequest(item, user)) {
        return false;
      }
      if (
        item.status === 'completed' ||
        item.status === 'done' ||
        item.status === 'cancelled' ||
        item.status === 'canceled'
      ) {
        return false;
      }
      if (
        activeCategory !== 'all' &&
        !matchesRequestCategory(item, activeCategory, '', t)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = item.title?.toLowerCase().includes(q);
        const matchesAddr = item.addressName?.toLowerCase().includes(q);
        const matchesDesc = item.description?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesAddr && !matchesDesc) return false;
      }
      return true;
    });

    result.sort((a, b) => {
      const tierA = a.isAcceptedByMe || a.myOfferStatus === 'accepted' ? 2 : a.myOfferStatus === 'pending' ? 1 : 0;
      const tierB = b.isAcceptedByMe || b.myOfferStatus === 'accepted' ? 2 : b.myOfferStatus === 'pending' ? 1 : 0;
      if (tierB !== tierA) return tierB - tierA;

      if (sortBy === 'nearest') {
        return (a.baseDistKm || 1) - (b.baseDistKm || 1);
      }
      if (sortBy === 'reward') {
        return (b.budget?.max || 200) - (a.budget?.max || 200);
      }
      if (sortBy === 'urgent') {
        return a.urgency === 'immediate' ? -1 : 1;
      }
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

    return result;
  }, [requestsList, activeCategory, searchQuery, sortBy, showMyRequestsInFeed, user, t]);

  const handleOpenMakeOffer = (req) => {
    if (isUserOwnRequest(req, user)) return;
    requireAuth(() => {
      if (user?.role === 'craftsman' && user?.accountStatus === 'pending_approval') {
        alert(t('auth.pendingApprovalNote'));
        return;
      }
      setSelectedRequestForOffer(req);
      setMakeOfferVisible(true);
    }, 'offer');
  };

  const handleOpenDetails = (req) => {
    const formatted = {
      id: req._id || req.id || 'ORD-REQ',
      serviceName: req.title,
      category: req.category,
      status: req.isAcceptedByMe || req.myOfferStatus === 'accepted' ? 'assigned' : req.status || 'open',
      myOfferStatus: req.myOfferStatus || null,
      isAcceptedByMe: Boolean(req.isAcceptedByMe),
      date: req.createdAt ? new Date(req.createdAt).toLocaleDateString('ar-EG') : 'اليوم · الآن',
      helperName: req.requesterName || req.requester?.name || 'طالب مساعدة',
      helperAvatar: req.requesterAvatar || req.requester?.avatar || '',
      requesterId: extractRequesterId(req),
      requesterPhone: extractRequesterPhone(req),
      isOwnRequest: Boolean(req.isOwnRequest),
      rating: req.rating || '',
      price: `${req.budget?.min || 0} - ${req.budget?.max || 0}`,
      distanceKm: req.baseDistKm ? `${req.baseDistKm}` : '',
      durationMin: req.baseDistKm ? `${Math.max(4, Math.round(req.baseDistKm * 3.5))}` : '',
      address: req.addressName || req.location?.addressName || t('defaultAddress'),
      securityPin: req.securityPin || '',
      notes: req.description || '',
      images: Array.isArray(req.images) && req.images.length > 0 ? req.images : (req.image ? [req.image] : []),
      voiceNote: req.voiceNote || null,
      voiceTranscription: req.voiceTranscription || '',
      breakdown: {
        base: 50,
        labor: Math.max(20, (req.budget?.min || 120) - 70),
        safety: 20,
        total: req.budget?.min || 120,
      },
    };
    setSelectedOrderDetails(formatted);
    setOrderDetailsVisible(true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header */}
      <Header
        title={t('marketplace.screenTitle')}
        subtitle={t('marketplace.screenSubtitle')}
        showBack={true}
        onBack={() => navigation.navigate('Home')}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Search & Filter Control Deck */}
        <View style={styles.filterPanel}>
          {/* Search Bar */}
          <View style={[styles.searchWrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Search size={18} color={colors.textSecondary} strokeWidth={2.2} />
            <TextInput
              style={styles.searchInput}
              placeholder={t('marketplace.searchPlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              textAlign={isRTL ? 'right' : 'left'}
            />
            {searchQuery.trim() ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
                onPress={() => setSearchQuery('')}
                style={({ pressed }) => [styles.clearSearchBtn, pressed && styles.btnPressed]}
              >
                <X size={16} color={colors.textSecondary} strokeWidth={2.2} />
              </Pressable>
            ) : null}
          </View>

          {/* Category Filter Chips Horizontal */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.catChipsContainer,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            {CATEGORIES_TABS.map((cat) => {
              const isSelected = activeCategory === cat.id;
              const IconComp = cat.icon;
              return (
                <Pressable
                  key={cat.id}
                  accessibilityRole="button"
                  accessibilityLabel={t(cat.labelKey)}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setActiveCategory(cat.id)}
                  style={({ pressed }) => [
                    styles.catChip,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    isSelected && styles.catChipSelected,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <IconComp
                    size={18}
                    color={isSelected ? colors.primary : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.catChipText,
                      isSelected && styles.catChipTextSelected,
                    ]}
                  >
                    {t(cat.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Segmented Sorting Control + Available Count */}
          <View style={[styles.sortSegmentedTray, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {[
              { id: 'nearest', labelKey: 'marketplace.sortNearest' },
              { id: 'reward', labelKey: 'marketplace.sortReward' },
              { id: 'urgent', labelKey: 'marketplace.sortUrgent' },
            ].map((opt) => {
              const isActive = sortBy === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  accessibilityRole="button"
                  accessibilityLabel={t(opt.labelKey)}
                  accessibilityState={{ selected: isActive }}
                  onPress={() => setSortBy(opt.id)}
                  style={({ pressed }) => [
                    styles.sortSegmentBtn,
                    isActive && styles.sortSegmentBtnActive,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.sortSegmentText,
                      isActive && styles.sortSegmentTextActive,
                    ]}
                  >
                    {t(opt.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.resultsSummaryRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.resultsLiveDot} />
            <Text style={styles.resultsSummaryText}>
              {t('mapDrawer.activeRequestsCountShort').replace(
                '{count}',
                String(filteredAndSorted.length)
              )}
            </Text>
          </View>
        </View>

        {/* Request Cards Feed */}
        <View style={styles.feedContainer}>
          {filteredAndSorted.length === 0 ? (
            <View style={styles.emptyCard}>
              <Layers size={32} color={colors.textMuted} strokeWidth={1.8} />
              <Text style={styles.emptyText}>
                {t('marketplace.noRequestsFound')}
              </Text>
            </View>
          ) : (
            filteredAndSorted.map((req) => {
              const dist = req.baseDistKm || 1.4;
              const etaMins = Math.max(4, Math.round(dist * 3.5));
              const isUrgent = req.urgency === 'immediate';

              return (
                <View key={req._id || req.id} style={styles.requestCard}>
                  {/* Top Meta: Urgency/Media Tags & Budget Pill */}
                  <View style={[styles.cardHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <View style={[styles.badgeCluster, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <View
                        style={[
                          styles.urgencyBadge,
                          isUrgent && styles.urgencyBadgeCritical,
                        ]}
                      >
                        <Text
                          style={[
                            styles.urgencyBadgeText,
                            isUrgent && styles.urgencyBadgeTextCritical,
                          ]}
                        >
                          {isUrgent
                            ? t('marketplace.urgencyImmediate')
                            : t('marketplace.urgencyToday')}
                        </Text>
                      </View>

                      {Array.isArray(req.images) && req.images.length > 0 ? (
                        <View style={styles.mediaPillBadge}>
                          <Camera size={11} color={colors.textSecondary} strokeWidth={2.2} />
                          <Text style={styles.mediaPillText}>{req.images.length}</Text>
                        </View>
                      ) : null}

                      {req.voiceNote ? (
                        <View style={styles.mediaPillBadge}>
                          <Mic size={11} color={colors.textSecondary} strokeWidth={2.2} />
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.budgetPill}>
                      <Text style={styles.budgetAmount}>
                        {req.budget?.min || 120} - {req.budget?.max || 250} {t('publishRequest.currencyEgp')}
                      </Text>
                    </View>
                  </View>

                  {/* Title & Description */}
                  <Text style={[styles.cardTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {req.title}
                  </Text>
                  {req.description ? (
                    <Text
                      style={[styles.cardDescription, { textAlign: isRTL ? 'right' : 'left' }]}
                      numberOfLines={2}
                    >
                      {req.description}
                    </Text>
                  ) : null}

                  {/* Location Distance & Estimated Time Strip */}
                  <View style={[styles.metricsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <View style={[styles.metricItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <MapPin size={14} color={colors.textSecondary} strokeWidth={2.1} />
                      <Text
                        style={[styles.metricText, { textAlign: isRTL ? 'right' : 'left' }]}
                        numberOfLines={1}
                      >
                        {req.addressName} ({dist} {t('lamarDesign.routeKm')})
                      </Text>
                    </View>
                    <View style={[styles.etaItem, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <Clock size={12} color={colors.textSecondary} strokeWidth={2.2} />
                      <Text style={styles.etaText}>
                        {etaMins} {t('lamarDesign.routeMinutes')}
                      </Text>
                    </View>
                  </View>

                  {/* Card Actions */}
                  <View style={[styles.cardActions, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('marketplace.viewDetailsBtn')}
                      onPress={() => handleOpenDetails(req)}
                      style={({ pressed }) => [styles.detailsBtn, pressed && styles.btnPressed]}
                    >
                      <Text style={styles.detailsBtnText}>
                        {t('marketplace.viewDetailsBtn')}
                      </Text>
                    </Pressable>

                    {req.isAcceptedByMe || req.myOfferStatus === 'accepted' ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('marketplace.openActiveRouteBtn')}
                        onPress={() => {
                          const coords = req.location?.coordinates;
                          navigation.navigate('Map', {
                            selectedRequestId: String(req._id || req.id),
                            targetLocation:
                              Array.isArray(coords) && coords.length >= 2
                                ? [coords[1], coords[0]]
                                : undefined,
                            autoStartRoute: true,
                          });
                        }}
                        style={({ pressed }) => [styles.acceptedRouteBtn, pressed && styles.btnPressed]}
                      >
                        <Check size={16} color={colors.textInverse} strokeWidth={2.4} />
                        <Text style={styles.makeOfferBtnText}>
                          {t('marketplace.openActiveRouteBtn')}
                        </Text>
                      </Pressable>
                    ) : req.myOfferStatus === 'pending' ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('marketplace.offerPendingBadge')}
                        onPress={() =>
                          navigation.navigate('OrderHistory', { initialTab: 'myOffers' })
                        }
                        style={({ pressed }) => [styles.pendingOfferPillBtn, pressed && styles.btnPressed]}
                      >
                        <Text style={styles.pendingOfferPillText}>
                          {t('marketplace.offerPendingBadge')}
                        </Text>
                      </Pressable>
                    ) : isUserOwnRequest(req, user) ? (
                      <View style={styles.ownRequestPillBtn}>
                        <Text style={styles.ownRequestPillText}>
                          {t('marketplace.myPublishedRequestBadge')}
                        </Text>
                      </View>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('marketplace.makeOfferBtn')}
                        onPress={() => handleOpenMakeOffer(req)}
                        style={({ pressed }) => [styles.makeOfferBtn, pressed && styles.btnPressed]}
                      >
                        <Text style={styles.makeOfferBtnText}>
                          {t('marketplace.makeOfferBtn')}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Bottom Tab Bar */}
      <BottomTabBar
        activeTab="OrderHistory"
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
          navigation.navigate('OrderHistory');
        }}
      />

      {/* Make Offer Modal */}
      <MakeOfferModal
        visible={makeOfferVisible}
        request={selectedRequestForOffer}
        onClose={() => setMakeOfferVisible(false)}
        onOfferSubmitted={() => {
          setMakeOfferVisible(false);
          navigation.navigate('OrderHistory', { initialTab: 'myOffers' });
        }}
      />

      {/* Order Details Modal */}
      <OrderDetailsModal
        visible={orderDetailsVisible}
        order={selectedOrderDetails}
        onClose={() => setOrderDetailsVisible(false)}
        onTrackOnMap={() => {
          setOrderDetailsVisible(false);
          navigation.navigate('Map');
        }}
        onOpenChat={(ord) => {
          setOrderDetailsVisible(false);
          navigation.navigate('ActiveOrder', {
            requestId: ord.id,
            serviceName: ord.serviceName,
          });
        }}
        onCancelOrder={() => setOrderDetailsVisible(false)}
      />
    </SafeAreaView>
  );
};

const createStyles = (colors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  filterPanel: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    ...typography.body2,
  },
  clearSearchBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catChipsContainer: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  catChipSelected: {
    backgroundColor: colors.primaryBg,
    borderColor: colors.primaryBorder,
  },
  catChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  catChipTextSelected: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  sortSegmentedTray: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  sortSegmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  sortSegmentBtnActive: {
    backgroundColor: colors.surface,
    borderColor: colors.primaryBorder,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  sortSegmentText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  sortSegmentTextActive: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  resultsSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: 2,
  },
  resultsLiveDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.status.success,
  },
  resultsSummaryText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  feedContainer: {
    gap: spacing.md,
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: {
    ...typography.body2,
    color: colors.textMuted,
    textAlign: 'center',
  },
  requestCard: {
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  badgeCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  mediaPillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mediaPillText: {
    ...typography.overline,
    fontSize: 10,
    color: colors.textSecondary,
    fontWeight: '800',
  },
  urgencyBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  urgencyBadgeCritical: {
    backgroundColor: colors.status.emergencyBg,
    borderColor: colors.status.emergencyBorder,
  },
  urgencyBadgeText: {
    ...typography.overline,
    color: colors.primaryDark,
    fontWeight: '800',
  },
  urgencyBadgeTextCritical: {
    color: colors.status.emergency,
  },
  budgetPill: {
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  budgetAmount: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '800',
  },
  cardTitle: {
    ...typography.subtitle1,
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: '800',
    lineHeight: 22,
  },
  cardDescription: {
    ...typography.body2,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  metricText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  etaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  etaText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  cardActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  detailsBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
  },
  detailsBtnText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  makeOfferBtn: {
    flex: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.sm,
  },
  makeOfferBtnText: {
    ...typography.button,
    color: colors.textInverse,
    fontWeight: '800',
  },
  acceptedRouteBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.status.success,
    paddingHorizontal: spacing.sm,
  },
  pendingOfferPillBtn: {
    flex: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingHorizontal: spacing.sm,
  },
  pendingOfferPillText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  ownRequestPillBtn: {
    flex: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
  },
  ownRequestPillText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
});
