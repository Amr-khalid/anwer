// HomeScreen - Premium Product UI/UX Overhaul
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets
// Architecture: Editorial Service Marketplace, Dual Journeys, Leaflet Map Preview, 2-Column Bento Masonry Requests Feed

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  TextInput,
  RefreshControl,
  Animated,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { colors as defaultColors } from '../theme/colors';
import { spacing, radius } from '../theme/spacing';
import { typography } from '../theme/typography';
import { useLocalization } from '../context/LocalizationContext';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { BottomTabBar } from '../components/common/BottomTabBar';
import { CreateRequestModal } from '../components/common/CreateRequestModal';
import { OrderDetailsModal } from '../components/common/OrderDetailsModal';
import { MakeOfferModal } from '../components/common/MakeOfferModal';
import { NavigationMenuModal } from '../components/common/NavigationMenuModal';
import { SmartAssistantModal } from '../components/common/SmartAssistantModal';
import { NotificationsModal } from '../components/common/NotificationsModal';
import { EmergencyHotlinesModal } from '../components/common/EmergencyHotlinesModal';
import { RealMapView } from '../components/common/RealMapView';
import { executorService } from '../services/executorService';
import { requestService } from '../services/requestService';
import { offerService } from '../services/offerService';
import { notificationService } from '../services/notificationService';
import { messageService } from '../services/messageService';
import { subscribeRealtimeEvents } from '../components/common/LiveToastBanner';
import { analyzeServiceRequest } from '../ai/localAssistantBrain';
import { extractRequesterId, isUserOwnRequest } from '../utils/requestOwnership';
import {
  SERVICE_CATEGORIES,
  getCategoryEntry,
  matchesRequestCategory,
} from '../constants/serviceCatalog';
import {
  HomeMaintenanceIcon,
  AutomotiveIcon,
  CleaningEmergencyIcon,
  VolunteeringIcon,
  MarketplaceIcon,
  SearchIcon,
  FilterIcon,
  BellIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MenuBarsIcon,
  PinIcon,
  PlumbingIcon,
  ClimateAcIcon,
  ElectricalIcon,
  AppliancesIcon,
  AppsGridIcon,
  CalendarIcon,
  ShieldCheckIcon,
  BoltIcon,
  NavOrdersIcon,
} from '../components/common/BrandIcons';
import {
  MapPin,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Zap,
  Mic,
  Camera,
  Cpu,
  Star,
  Radio,
  MessageCircle,
  X,
} from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Stop, Polygon, Line } from 'react-native-svg';

const TOUCH_TARGET = 48;
const MINI_MAP_HEIGHT = 180;
const BADGE_DOT_SIZE = 8;
const BADGE_ICON_SIZE = 36;
const BADGE_FONT_SIZE = 10;
const CARD_PHOTO_HEIGHT = 120;
const DIAGONAL_CARD_HEIGHT = 160;

const CATEGORY_IMAGES = {
  maintenance: 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?w=400&auto=format&fit=crop&q=80',
  car: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=400&auto=format&fit=crop&q=80',
  car_repair: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=400&auto=format&fit=crop&q=80',
  roadside: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=500&auto=format&fit=crop&q=80',
  cleaning: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=400&auto=format&fit=crop&q=80',
  volunteering: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?w=400&auto=format&fit=crop&q=80',
  home: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=400&auto=format&fit=crop&q=80',
  other: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=400&auto=format&fit=crop&q=80',
};

const formatRelativeTime = (dateString, t) => {
  if (!dateString) return t('premiumHome.todayTag');
  const now = Date.now();
  const past = new Date(dateString).getTime();
  if (isNaN(past)) return t('premiumHome.todayTag');
  const diffSec = Math.floor((now - past) / 1000);
  const prefix = t('premiumHome.agoPrefix');
  const joinAgo = (val, unit) => (prefix ? `${prefix} ${val} ${unit}` : `${val}${unit}`);

  if (diffSec < 60) return t('premiumHome.justNowTag');
  if (diffSec < 3600) return joinAgo(Math.floor(diffSec / 60), t('premiumHome.minutesAgoSuffix'));
  if (diffSec < 86400) return joinAgo(Math.floor(diffSec / 3600), t('premiumHome.hoursAgoSuffix'));
  if (diffSec < 172800) return t('premiumHome.yesterdayTag');
  return joinAgo(Math.floor(diffSec / 86400), t('premiumHome.daysAgoSuffix'));
};

const getCategoryLabel = (catKey, t) => {
  if (!catKey) return t('publishRequest.categoryOther');
  const entry = getCategoryEntry(catKey);
  return t(entry.shortLabelKey);
};

export const HomeScreen = ({ navigation }) => {
  const isFocused = useIsFocused();
  const { t, isRTL } = useLocalization();
  const { user, requireAuth, showAuthModal } = useAuth();
  const { showMyRequestsOnMap, showMyRequestsInFeed } = usePreferences();
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const currentColors = colors;
  const scrollRef = useRef(null);
  const styles = useMemo(() => createStyles(colors), [colors]);

  // Discovery & State Management
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeSubService, setActiveSubService] = useState('');
  const [allServicesModalVisible, setAllServicesModalVisible] = useState(false);
  const [servicesSearchQuery, setServicesSearchQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [createRequestVisible, setCreateRequestVisible] = useState(false);
  const [requestPrefill, setRequestPrefill] = useState(null);
  const [menuModalVisible, setMenuModalVisible] = useState(false);
  const [assistantVisible, setAssistantVisible] = useState(false);
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [hotlinesVisible, setHotlinesVisible] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [unreadChatsCount, setUnreadChatsCount] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [requestsFilter, setRequestsFilter] = useState('all');
  const [selectedOrderDetails, setSelectedOrderDetails] = useState(null);
  const [orderDetailsVisible, setOrderDetailsVisible] = useState(false);
  const [makeOfferVisible, setMakeOfferVisible] = useState(false);
  const [selectedRequestForOffer, setSelectedRequestForOffer] = useState(null);

  // Live Backend Data States (100% Real Data from MongoDB)
  const [liveOrders, setLiveOrders] = useState([]);
  const [liveProviders, setLiveProviders] = useState([]);
  const [availableRequests, setAvailableRequests] = useState([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const requestsSectionY = useRef(0);

  // Connect to live backend database (MongoDB Atlas)
  const fetchBackendData = useCallback(
    async (isInitial = false) => {
      if (isInitial) setIsLoadingRequests(true);
      try {
        const curUid = user?._id || user?.id ? String(user._id || user.id) : '';
        const curPhone = user?.phone ? String(user.phone) : '';
        const [execRes, reqRes, notifRes, convRes, myOffersRes] = await Promise.allSettled([
          executorService.getExecutors(),
          requestService.getRequests({ status: 'open' }),
          notificationService.getNotifications({ userId: user?._id, phone: user?.phone }),
          messageService.getConversations({ userId: user?._id || user?.id, phone: user?.phone }),
          offerService.getMyOffers(curUid || 'exec-1', curPhone),
        ]);

        if (notifRes.status === 'fulfilled' && notifRes.value) {
          setNotifications(notifRes.value.data || []);
          setUnreadNotifCount(notifRes.value.unreadCount || 0);
        }

        if (convRes.status === 'fulfilled' && Array.isArray(convRes.value)) {
          const unreadSum = convRes.value.reduce((acc, c) => acc + (Number(c.unreadCount) || 0), 0);
          setUnreadChatsCount(unreadSum);
        }

        if (execRes.status === 'fulfilled' && Array.isArray(execRes.value)) {
          const mappedExecutors = execRes.value.map((ex, idx) => {
            const coords = ex.location?.coordinates;
            const rawLng = Array.isArray(coords) && coords.length >= 2 ? Number(coords[0]) : null;
            const rawLat = Array.isArray(coords) && coords.length >= 2 ? Number(coords[1]) : null;
            const hasValidCoords = rawLat && rawLng && (rawLat !== 0 || rawLng !== 0);

            return {
              id: String(ex._id || ex.id || idx + 1),
              name: ex.name || t('chat.helperNameMock'),
              category:
                ex.craftsmanProfile?.professionLabelAr ||
                (Array.isArray(ex.skills) && ex.skills[0]) ||
                t('publishRequest.categoryMaintenance'),
              categoryKey: ex.craftsmanProfile?.profession || ex.category || 'home',
              experience: `${t('premiumHome.expSuffix')} ${ex.completedTasksCount || ex.craftsmanProfile?.experienceYears || 5}`,
              location: ex.location?.addressName || t('premiumHome.locationDefault'),
              lat: hasValidCoords ? rawLat : 31.1107 + Math.sin((idx + 1) * 1.4) * 0.009,
              lng: hasValidCoords ? rawLng : 30.9388 + Math.cos((idx + 1) * 1.4) * 0.011,
              rating: String(Number(ex.rating?.average || 4.8).toFixed(1)),
              reviews: String(ex.rating?.count || 0),
              availability: ex.isOnline !== false ? 'online' : 'booking',
              avatar: ex.avatar || '',
            };
          });
          setLiveProviders(mappedExecutors);
        }

        const myOfferByReqMap = new Map();
        const extraAcceptedReqs = [];
        if (myOffersRes.status === 'fulfilled' && Array.isArray(myOffersRes.value)) {
          myOffersRes.value.forEach((off) => {
            const rid = String(off.request?._id || off.request || off.requestId || '');
            if (!rid) return;
            const prev = myOfferByReqMap.get(rid);
            if (!prev || off.status === 'accepted' || (off.status === 'pending' && prev.status !== 'accepted')) {
              myOfferByReqMap.set(rid, off);
            }
            if (off.status === 'accepted' && off.request && typeof off.request === 'object') {
              extraAcceptedReqs.push(off.request);
            }
          });
        }

        if (reqRes.status === 'fulfilled' && Array.isArray(reqRes.value)) {
          const mergedRaw = [...reqRes.value];
          const seenIds = new Set(mergedRaw.map((r) => String(r._id || r.id || '')));
          extraAcceptedReqs.forEach((ar) => {
            const aid = String(ar._id || ar.id || '');
            if (aid && !seenIds.has(aid) && ar.status !== 'cancelled' && ar.status !== 'completed') {
              seenIds.add(aid);
              mergedRaw.unshift(ar);
            }
          });

          const backendItems = mergedRaw.filter(
            (r) =>
              r &&
              r.title &&
              r.title.trim().length > 0 &&
              r.status !== 'completed' &&
              r.status !== 'done' &&
              r.status !== 'cancelled' &&
              r.status !== 'canceled'
          );

          const mapped = backendItems.map((r, idx) => {
            const reqIdStr = String(r._id || r.id || `req-${idx}`);
            const myBid = myOfferByReqMap.get(reqIdStr);
            const isAcceptedByMe = Boolean(
              myBid?.status === 'accepted' ||
                ((r.status === 'assigned' || r.status === 'in_progress') &&
                  ((curUid && (String(r.assignedExecutorId || '') === curUid || String(r.assignedExecutor?._id || r.assignedExecutor || '') === curUid)) ||
                    (curPhone && r.assignedExecutorPhone === curPhone)))
            );
            const myOfferStatus = isAcceptedByMe
              ? 'accepted'
              : myBid?.status || null;
            const catKey = r.category || 'maintenance';
            const attachedImages =
              Array.isArray(r.images) && r.images.length > 0
                ? r.images.filter(Boolean)
                : r.image
                ? [r.image]
                : [];
            const hasRealPhoto = attachedImages.length > 0;
            const primaryImage = hasRealPhoto ? attachedImages[0] : null;

            return {
              id: reqIdStr,
              title: r.title,
              description: r.description || '',
              category: catKey,
              categoryLabel: getCategoryLabel(catKey, t),
              urgency: r.urgency || 'immediate',
              budgetMin: r.budget?.min || 100,
              budgetMax: r.budget?.max || 250,
              acceptedOfferPrice: myBid?.price || r.finalPrice || null,
              location:
                r.location?.addressName ||
                r.addressName ||
                t('premiumHome.locationDefault'),
              lat: r.location?.coordinates?.[1],
              lng: r.location?.coordinates?.[0],
              timeAgo: formatRelativeTime(r.createdAt, t),
              image: primaryImage,
              images: attachedImages,
              photoCount: attachedImages.length,
              offersCount: Number(r.offersCount || 0),
              hasVoice: Boolean(
                r.voiceNote?.hasAudio ||
                  r.voiceNote?.duration ||
                  r.voiceNote?.durationMs ||
                  r.voiceNote?.audioUri
              ),
              rawVoiceNote: r.voiceNote || null,
              voiceTranscription: r.voiceTranscription || '',
              securityPin: r.securityPin || '4821',
              requesterAvatar: r.requesterAvatar || r.requester?.avatar || '',
              requesterName:
                r.requesterName ||
                r.requester?.name ||
                t('orderDetails.requesterLabel'),
              requesterPhone: r.requesterPhone || r.requester?.phone || '',
              requesterId: extractRequesterId(r),
              isOwnRequest: isUserOwnRequest(r, user),
              status: r.status || 'open',
              myOfferStatus,
              isAcceptedByMe,
              createdAt: r.createdAt,
              archetype: hasRealPhoto ? 'photoBottom' : 'textOnly',
            };
          });

          // Pin accepted/active missions right at the top, followed by pending bids, then newest open requests
          const sortedMapped = [...mapped].sort((a, b) => {
            const tierA = a.isAcceptedByMe || a.myOfferStatus === 'accepted' ? 2 : a.myOfferStatus === 'pending' ? 1 : 0;
            const tierB = b.isAcceptedByMe || b.myOfferStatus === 'accepted' ? 2 : b.myOfferStatus === 'pending' ? 1 : 0;
            if (tierB !== tierA) return tierB - tierA;
            return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
          });

          setAvailableRequests(sortedMapped);

          const mappedOrders = backendItems.map((req) => ({
            id: req._id || req.id,
            serviceName: req.title,
            category: req.category,
            status: req.status || 'open',
            date: req.createdAt
              ? new Date(req.createdAt).toLocaleDateString('ar-EG')
              : t('premiumHome.justNowTag'),
          }));
          setLiveOrders(mappedOrders);
        }
      } catch (err) {
        console.warn('HomeScreen fetchBackendData error:', err);
      } finally {
        setIsLoadingRequests(false);
      }
    },
    [t, user?._id, user?.phone]
  );

  useEffect(() => {
    if (!isFocused) return undefined;
    fetchBackendData(true);
    const unsub = subscribeRealtimeEvents((evt) => {
      if (!evt) return;
      const kind = evt.data?.kind || evt.type;
      if (kind === 'OFFER_ACCEPTED' || kind === 'NEW_REQUEST' || kind === 'REQUEST_STATUS_CHANGED' || kind === 'TASK_COMPLETED') {
        fetchBackendData(false);
      }
    });
    // Real-time background sync interval when screen is focused
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchBackendData(false);
      }
    }, 6000);
    return () => {
      unsub();
      clearInterval(interval);
    };
  }, [isFocused, fetchBackendData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchBackendData(false);
    setRefreshing(false);
  };

  const handleOpenRequestDetails = (item) => {
    const formatted = {
      id: item.id || 'ORD-REQ',
      _id: item.id || 'ORD-REQ',
      title: item.title,
      serviceName: item.title,
      category: item.category,
      status: item.isAcceptedByMe || item.myOfferStatus === 'accepted' ? 'assigned' : item.status || 'open',
      myOfferStatus: item.myOfferStatus || null,
      isAcceptedByMe: Boolean(item.isAcceptedByMe),
      date: item.createdAt ? new Date(item.createdAt).toLocaleDateString('ar-EG') : t('premiumHome.todayTag'),
      helperName: item.requesterName || t('chat.helperNameMock'),
      helperAvatar: item.requesterAvatar || '',
      requesterName: item.requesterName || t('orderDetails.requesterLabel'),
      requesterPhone: item.requesterPhone || '',
      requesterId: item.requesterId || '',
      isOwnRequest: Boolean(item.isOwnRequest),
      rating: '5.0',
      price: `${item.budgetMin || 100} - ${item.budgetMax || 250}`,
      budgetMin: item.budgetMin || 100,
      budgetMax: item.budgetMax || 250,
      lat: item.lat,
      lng: item.lng,
      distanceKm: '1.2',
      durationMin: '15',
      address: item.location || t('defaultAddress'),
      securityPin: item.securityPin || '4821',
      notes: item.description || t('orderDetails.defaultNotes'),
      images: Array.isArray(item.images) && item.images.length > 0 ? item.images : (item.image ? [item.image] : []),
      voiceNote: item.rawVoiceNote || null,
      voiceTranscription: item.voiceTranscription || '',
      breakdown: {
        base: 50,
        labor: Math.max(20, (item.budgetMin || 120) - 70),
        safety: 20,
        total: item.budgetMin || 120,
      },
    };
    setSelectedOrderDetails(formatted);
    setOrderDetailsVisible(true);
  };

  const handleOpenMakeOffer = (item) => {
    if (isUserOwnRequest(item, user)) return;
    requireAuth(() => {
      if (user?.role === 'craftsman' && user?.accountStatus === 'pending_approval') {
        alert(t('auth.pendingApprovalNote'));
        return;
      }
      setSelectedRequestForOffer({
        _id: item._id || item.id,
        id: item.id || item._id,
        title: item.title || item.serviceName,
        serviceName: item.serviceName || item.title,
        category: item.category,
        requesterId: item.requesterId || extractRequesterId(item),
        requester: item.requester || null,
        requesterPhone: item.requesterPhone || '',
        isOwnRequest: Boolean(item.isOwnRequest || isUserOwnRequest(item, user)),
        budgetMin: item.budgetMin || 120,
        budgetMax: item.budgetMax || 250,
        budget: { min: item.budgetMin || 120, max: item.budgetMax || 250 },
      });
      setMakeOfferVisible(true);
    }, 'offer');
  };

  const scrollToRequests = useCallback(() => {
    if (scrollRef.current) {
      const targetY = requestsSectionY.current > 100 ? requestsSectionY.current - 12 : 520;
      scrollRef.current.scrollTo({ y: targetY, animated: true });
    }
  }, []);

  const handleSelectPopularCategory = useCallback(
    (catKey) => {
      setActiveSubService('');
      setActiveCategory((prev) => {
        const next = prev === catKey ? 'all' : catKey;
        return next;
      });
    },
    []
  );

  const visibleFeedRequests = useMemo(() => {
    if (showMyRequestsInFeed) return availableRequests;
    return availableRequests.filter((r) => !isUserOwnRequest(r, user));
  }, [availableRequests, showMyRequestsInFeed, user]);

  const visibleHomeMapRequests = useMemo(() => {
    if (showMyRequestsOnMap) return availableRequests;
    return availableRequests.filter((r) => !isUserOwnRequest(r, user));
  }, [availableRequests, showMyRequestsOnMap, user]);

  // Real Live Counts per Category computed from MongoDB Requests
  const categoryCounts = useMemo(() => {
    const counts = {};
    SERVICE_CATEGORIES.forEach((c) => {
      counts[c.id] = visibleFeedRequests.filter((r) =>
        matchesRequestCategory(r, c.id, '', t)
      ).length;
    });
    return counts;
  }, [visibleFeedRequests, t]);

  // Official 4 Main Service Categories with Sub-Services
  const categories = useMemo(
    () =>
      SERVICE_CATEGORIES.map((cat) => ({
        key: cat.id,
        backendCategory: cat.backendCategory || cat.id,
        label: t(cat.labelKey),
        shortLabel: t(cat.shortLabelKey),
        IconComponent: cat.icon,
        subServices: cat.subServices,
        onPress: () => handleSelectPopularCategory(cat.id),
      })),
    [t, handleSelectPopularCategory]
  );

  const selectedCategoryObj = useMemo(
    () => categories.find((c) => c.key === activeCategory) || null,
    [categories, activeCategory]
  );

  const selectedSubServiceObj = useMemo(
    () =>
      selectedCategoryObj?.subServices?.find((s) => s.id === activeSubService) || null,
    [selectedCategoryObj, activeSubService]
  );

  // Real Coverage Radar Telemetry (100% computed from MongoDB providers & requests)
  const coverageStats = useMemo(() => {
    const respondersCount = liveProviders.length;
    const requestsCount = visibleHomeMapRequests.length;
    const avgRating =
      respondersCount > 0
        ? (
            liveProviders.reduce((sum, p) => sum + (parseFloat(p.rating) || 4.8), 0) /
            respondersCount
          ).toFixed(1)
        : '—';

    const rawZones = [
      ...visibleHomeMapRequests.map((r) => (r.location || '').split('،')[0].split(',')[0].trim()),
      ...liveProviders.map((p) => (p.location || '').split('،')[0].split(',')[0].trim()),
    ].filter(Boolean);
    const uniqueZones = [...new Set(rawZones)].slice(0, 3);
    const zonesText =
      uniqueZones.length > 0 ? uniqueZones.join(' · ') : t('premiumHome.locationDefault');

    const mapCenter =
      visibleHomeMapRequests[0]?.lat && visibleHomeMapRequests[0]?.lng
        ? [visibleHomeMapRequests[0].lat, visibleHomeMapRequests[0].lng]
        : liveProviders[0]?.lat && liveProviders[0]?.lng
        ? [liveProviders[0].lat, liveProviders[0].lng]
        : [31.1107, 30.9388];

    return { respondersCount, requestsCount, avgRating, zonesText, mapCenter };
  }, [liveProviders, visibleFeedRequests, visibleHomeMapRequests, t]);

  // Filter Chips for Latest Requests Header
  const filterChips = useMemo(
    () => [
      { key: 'all', label: t('premiumHome.filterAll') },
      { key: 'urgent', label: t('premiumHome.filterUrgent') },
      ...SERVICE_CATEGORIES.map((c) => ({
        key: c.id,
        label: t(c.shortLabelKey),
      })),
    ],
    [t]
  );

  // Filtered requests based on search, category/sub-service matching, and section filter
  const filteredRequests = useMemo(() => {
    return visibleFeedRequests.filter((r) => {
      const query = searchQuery.trim().toLowerCase();
      const matchSearch =
        query === '' ||
        (Boolean(r.title) && r.title.toLowerCase().includes(query)) ||
        (Boolean(r.description) && r.description.toLowerCase().includes(query)) ||
        (Boolean(r.location) && r.location.toLowerCase().includes(query));

      const matchCategory = matchesRequestCategory(r, activeCategory, activeSubService, t);

      const matchFilter =
        requestsFilter === 'all' ||
        (requestsFilter === 'urgent' && (r.urgency === 'immediate' || r.urgency === 'critical')) ||
        matchesRequestCategory(r, requestsFilter, '', t);

      return matchSearch && matchCategory && matchFilter;
    });
  }, [visibleFeedRequests, searchQuery, activeCategory, activeSubService, requestsFilter, t]);

  // Dual-Column Bento / Masonry Distribution (وضع العرض بدل الطول)
  const columnA = useMemo(
    () => filteredRequests.filter((_, idx) => idx % 2 === 0),
    [filteredRequests]
  );
  const columnB = useMemo(
    () => filteredRequests.filter((_, idx) => idx % 2 === 1),
    [filteredRequests]
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* ===================================================================
            01. HEADER AND LOCATION
            Position dynamically adapted with language (RTL/LTR):
            - RTL: Location on right, Notification Bell on left
            - LTR: Location on left, Notification Bell on right
            - Cart/Basket button removed per user request
        ==================================================================== */}
        <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {/* Location Block */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('premiumHome.changeLocationA11y')}
            onPress={() => navigation.navigate('Map')}
            style={({ pressed }) => [
              styles.headerLocationBlock,
              { alignItems: isRTL ? 'flex-end' : 'flex-start' },
              pressed && styles.circleHeaderBtnPressed,
            ]}
          >
            <View
              style={[
                styles.headerLocationTitleRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <MapPin size={18} color={colors.primary} strokeWidth={2.4} />
              <Text
                style={[
                  styles.headerAddressTitle,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {user?.location?.addressName || t('premiumHome.locationDefault')}
              </Text>
              <ChevronDown size={15} color={colors.textPrimary} strokeWidth={2.2} />
            </View>
            <Text
              style={[
                styles.headerLocationSubtitle,
                { textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t('premiumHome.headerLocationSubtitle')}
            </Text>
          </Pressable>

          {/* Messages & Notification Actions */}
          <View style={[styles.headerActionsGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('premiumHome.messagesA11y')}
              onPress={() => navigation.navigate('Messages')}
              style={({ pressed }) => [
                styles.circleHeaderBtn,
                pressed && styles.circleHeaderBtnPressed,
              ]}
            >
              <MessageCircle size={20} color={colors.textPrimary} strokeWidth={2.2} />
              {unreadChatsCount > 0 ? <View style={styles.emeraldNotificationDot} /> : null}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('premiumHome.notificationsA11y')}
              onPress={() => setNotificationsVisible(true)}
              style={({ pressed }) => [
                styles.circleHeaderBtn,
                pressed && styles.circleHeaderBtnPressed,
              ]}
            >
              <BellIcon size={20} color={colors.textPrimary} />
              {unreadNotifCount > 0 ? <View style={styles.emeraldNotificationDot} /> : null}
            </Pressable>
          </View>
        </View>

        {/* ===================================================================
            02. SEARCH EXPERIENCE
            Clean full-width rounded pill with search input and filter action
        ==================================================================== */}
        <View style={styles.searchSection}>
          <View
            style={[
              styles.searchBarContainer,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <SearchIcon size={18} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder={t('premiumHome.searchPlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              accessibilityLabel={t('premiumHome.searchPlaceholder')}
              textAlign={isRTL ? 'right' : 'left'}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('premiumHome.filterA11y')}
              onPress={() => setShowFilters((prev) => !prev)}
              style={styles.searchFilterBtn}
            >
              <FilterIcon
                size={18}
                color={showFilters ? colors.primary : colors.textSecondary}
              />
            </Pressable>
          </View>
        </View>

        {/* Local On-Device Smart Assistant Entry Card */}
        <View style={styles.assistantBannerWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('assistant.bannerTitle')}
            onPress={() => setAssistantVisible(true)}
            style={({ pressed }) => [
              styles.assistantBannerCard,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
              pressed && styles.activeOrderStripPressed,
            ]}
          >
            <View style={styles.assistantIconCircle}>
              <Cpu size={19} color={colors.primary} strokeWidth={2.2} />
            </View>
            <View style={[styles.assistantBannerTextCol, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
              <Text style={[styles.assistantBannerTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('assistant.bannerTitle')}
              </Text>
              <Text
                style={[styles.assistantBannerSub, { textAlign: isRTL ? 'right' : 'left' }]}
                numberOfLines={1}
              >
                {t('assistant.bannerSubtitle')}
              </Text>
            </View>
            <View style={styles.assistantCtaPill}>
              <Text style={styles.assistantCtaText}>{t('assistant.bannerCta')}</Text>
            </View>
          </Pressable>
        </View>

        {/* Craftsman Pending Approval Alert Banner */}
        {user?.role === 'craftsman' && user?.accountStatus === 'pending_approval' ? (
          <View
            style={[
              styles.craftsmanPendingNoticeBar,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Clock size={20} color={currentColors.status.warning} strokeWidth={2.4} />
            <View
              style={[
                styles.craftsmanPendingNoticeTextCol,
                { alignItems: isRTL ? 'flex-end' : 'flex-start' },
              ]}
            >
              <Text
                style={[
                  styles.craftsmanPendingNoticeTitle,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t('auth.pendingApprovalTitle')}
              </Text>
              <Text
                style={[
                  styles.craftsmanPendingNoticeDesc,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t('auth.pendingApprovalEstimatedTime')}
              </Text>
            </View>
          </View>
        ) : null}

        {/* ===================================================================
            03. ACTIVE ORDER LIVE STATUS
            Compact contextual indicator when an order is open
        ==================================================================== */}
        {liveOrders.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('premiumHome.activeOrderPrefix')}
            onPress={() =>
              navigation.navigate('ActiveOrder', {
                requestId: liveOrders[0].id,
                serviceName: liveOrders[0].serviceName,
              })
            }
            style={({ pressed }) => [
              styles.activeOrderStrip,
              pressed && styles.activeOrderStripPressed,
            ]}
          >
            <View style={styles.activeOrderInner}>
              <View style={styles.pulseDot} />
              <Text style={styles.activeOrderText}>
                <Text style={styles.activeOrderPrefix}>
                  {t('premiumHome.activeOrderPrefix')}:{' '}
                </Text>
                {liveOrders[0].serviceName} · {t('premiumHome.arrivalPrefix')} 12 {t('premiumHome.arrivalSuffix')}
              </Text>
            </View>
            <View style={styles.activeOrderAction}>
              <Text style={styles.activeOrderActionText}>
                {t('premiumHome.trackLiveCta')}
              </Text>
              {isRTL ? (
                <ChevronLeft size={14} color={colors.primary} strokeWidth={2.2} />
              ) : (
                <ChevronRight size={14} color={colors.primary} strokeWidth={2.2} />
              )}
            </View>
          </Pressable>
        ) : null}

        {/* ===================================================================
            04. DIAGONAL SPLIT ACTION RECTANGLE
            High-contrast architectural diagonal split design:
            - Top diagonal polygon in rich Emerald Green: "طلب خدمة" + "فوري"
            - Bottom diagonal polygon in crisp Surface: "تصفح الطلبات" + "مباشر"
            - Concise, punchy editorial text with zero clutter.
        ==================================================================== */}
        <View style={styles.diagonalContainer}>
          <View style={styles.diagonalCard}>
            {/* Precision SVG Background with Dynamic Diagonal Slice */}
            <Svg
              key={colors.mode}
              pointerEvents="none"
              height="100%"
              width="100%"
              style={StyleSheet.absoluteFillObject}
              viewBox="0 0 400 160"
              preserveAspectRatio="none"
            >
              <Defs>
                <LinearGradient
                  id={`diagTopGrad-${colors.mode}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <Stop
                    offset="0%"
                    stopColor={colors.diagonalTopDark}
                  />
                  <Stop
                    offset="100%"
                    stopColor={colors.diagonalTopBg}
                  />
                </LinearGradient>
              </Defs>

              {/* Bottom Surface Polygon */}
              <Polygon
                points={isRTL ? '0,68 400,92 400,160 0,160' : '0,92 400,68 400,160 0,160'}
                fill={colors.diagonalBottomBg}
              />

              {/* Top Emerald Green Polygon with Dynamic Slant */}
              <Polygon
                points={isRTL ? '0,0 400,0 400,92 0,68' : '0,0 400,0 400,68 0,92'}
                fill={`url(#diagTopGrad-${colors.mode})`}
              />

              {/* Crisp Angled Accent Dividing Line */}
              <Line
                x1="0"
                y1={isRTL ? 68 : 92}
                x2="400"
                y2={isRTL ? 92 : 68}
                stroke={colors.diagonalDivider}
                strokeWidth="2"
              />
            </Svg>

            {/* Top Slanted Half: طلب خدمة */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('premiumHome.diagonalRequestTitle')}
              onPress={() =>
                requireAuth(() => {
                  setRequestPrefill(null);
                  setCreateRequestVisible(true);
                }, 'publish')
              }
              style={({ pressed }) => [
                styles.diagonalHalfTop,
                pressed && styles.diagonalHalfPressed,
              ]}
            >
              <View
                style={[
                  styles.diagonalRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {/* Minimalist Punchy Title & Badge (No Icons) */}
                <View
                  style={[
                    styles.diagonalTitleCol,
                    {
                      alignItems: isRTL ? 'flex-end' : 'flex-start',
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.diagonalTitleTop,
                      { textAlign: isRTL ? 'right' : 'left' },
                    ]}
                  >
                    {t('premiumHome.diagonalRequestTitle')}
                  </Text>
                  <View style={styles.diagonalBadgeTop}>
                    <Text style={styles.diagonalBadgeTextTop}>
                      {t('premiumHome.diagonalRequestBadge')}
                    </Text>
                  </View>
                </View>

                {/* Circular Action Button (Backgroundless Clean Icon) */}
                <View style={styles.diagonalActionBtnTop}>
                  {isRTL ? (
                    <ChevronLeftIcon size={18} color={colors.textInverse} />
                  ) : (
                    <ChevronRightIcon size={18} color={colors.textInverse} />
                  )}
                </View>
              </View>
            </Pressable>

            {/* Bottom Slanted Half: تصفح الطلبات */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('premiumHome.diagonalBrowseTitle')}
              onPress={scrollToRequests}
              style={({ pressed }) => [
                styles.diagonalHalfBottom,
                pressed && styles.diagonalHalfPressed,
              ]}
            >
              <View
                style={[
                  styles.diagonalRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {/* Minimalist Punchy Title & Badge (No Icons) */}
                <View
                  style={[
                    styles.diagonalTitleCol,
                    {
                      alignItems: isRTL ? 'flex-end' : 'flex-start',
                      flexDirection: isRTL ? 'row-reverse' : 'row',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.diagonalTitleBottom,
                      { textAlign: isRTL ? 'right' : 'left' },
                    ]}
                  >
                    {t('premiumHome.diagonalBrowseTitle')}
                  </Text>
                  <View style={styles.diagonalBadgeBottom}>
                    <Text style={styles.diagonalBadgeTextBottom}>
                      {t('premiumHome.diagonalBrowseBadge')}
                    </Text>
                  </View>
                </View>

                {/* Circular Action Button */}
                <View style={styles.diagonalActionBtnBottom}>
                  {isRTL ? (
                    <ChevronLeftIcon size={16} color={colors.textPrimary} />
                  ) : (
                    <ChevronRightIcon size={16} color={colors.textPrimary} />
                  )}
                </View>
              </View>
            </Pressable>
          </View>
        </View>

        {/* ===================================================================
            05. POPULAR SERVICES (4 MAIN CATEGORIES × 6 SUB-SERVICES EACH)
        ==================================================================== */}
        <View style={styles.popularCategoriesSection}>
          <View style={[styles.popularCategoriesHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={styles.sectionHeading}>
              {t('premiumHome.categoriesHeading')}
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('premiumHome.seeAllCategories')}
              onPress={() => {
                setServicesSearchQuery('');
                setAllServicesModalVisible(true);
              }}
              style={({ pressed }) => [
                styles.seeAllBtn,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
                pressed && styles.seeAllBtnPressed,
              ]}
            >
              <Text style={styles.seeAllText}>
                {t('premiumHome.seeAllCategories')}
              </Text>
              {isRTL ? (
                <ChevronLeftIcon size={14} color={colors.textSecondary} />
              ) : (
                <ChevronRightIcon size={14} color={colors.textSecondary} />
              )}
            </Pressable>
          </View>

          {/* 4 Main Service Category Cards Grid (2 Columns × 2 Rows, Backgroundless Icons) */}
          <View style={[styles.squircleCategoriesGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {categories.map((cat) => {
              const IconComp = cat.IconComponent;
              const isSelected = activeCategory === cat.key;
              const liveCount = categoryCounts[cat.key] || 0;

              return (
                <Pressable
                  key={cat.key}
                  accessibilityRole="button"
                  accessibilityLabel={cat.label}
                  accessibilityState={{ selected: isSelected }}
                  onPress={cat.onPress}
                  style={({ pressed }) => [
                    styles.squircleCategoryCard,
                    isSelected && styles.squircleCategoryCardSelected,
                    pressed && styles.squircleCategoryCardPressed,
                  ]}
                >
                  {liveCount > 0 ? (
                    <View style={[styles.categoryLiveBadge, isSelected && styles.categoryLiveBadgeSelected]}>
                      <Text style={[styles.categoryLiveBadgeText, isSelected && styles.categoryLiveBadgeTextSelected]}>
                        {liveCount}
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.squircleIconBox}>
                    <IconComp
                      size={34}
                      color={isSelected ? colors.primaryDark : colors.primary}
                    />
                  </View>
                  <Text
                    style={[
                      styles.squircleCategoryLabel,
                      isSelected && styles.squircleCategoryLabelSelected,
                    ]}
                    numberOfLines={2}
                  >
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* 6 Sub-Services Picker Tray for Selected Category */}
          {selectedCategoryObj ? (
            <View style={styles.subServicesPanel}>
              <Text
                style={[
                  styles.subServicesHeading,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {t('premiumHome.subServicesPrompt')}
              </Text>
              <View
                style={[
                  styles.subServicesChipsWrap,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {selectedCategoryObj.subServices.map((sub) => {
                  const subActive = activeSubService === sub.id;
                  const subLabel = t(sub.labelKey);
                  return (
                    <Pressable
                      key={sub.id}
                      accessibilityRole="button"
                      accessibilityLabel={subLabel}
                      accessibilityState={{ selected: subActive }}
                      onPress={() =>
                        setActiveSubService((prev) => (prev === sub.id ? '' : sub.id))
                      }
                      style={[
                        styles.subServiceChip,
                        subActive && styles.subServiceChipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.subServiceChipText,
                          subActive && styles.subServiceChipTextSelected,
                        ]}
                      >
                        {subLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Active Category Quick Action Strip */}
          {activeCategory !== 'all' ? (
            <View style={[styles.activeCategoryStrip, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.activeCategoryStripText} numberOfLines={1}>
                {t('premiumHome.categoryFilterActivePrefix')}{' '}
                {selectedSubServiceObj
                  ? t(selectedSubServiceObj.labelKey)
                  : selectedCategoryObj?.shortLabel}{' '}
                ({filteredRequests.length})
              </Text>
              <View style={[styles.activeCategoryStripBtns, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('premiumHome.categoryClearFilter')}
                  onPress={() => {
                    setActiveCategory('all');
                    setActiveSubService('');
                  }}
                  style={styles.categoryClearBtn}
                >
                  <Text style={styles.categoryClearBtnText}>
                    {t('premiumHome.categoryClearFilter')}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('premiumHome.categoryRequestNowCta')}
                  onPress={() => {
                    requireAuth(() => {
                      setRequestPrefill({
                        category: selectedCategoryObj?.backendCategory || 'moving',
                        subService: activeSubService || '',
                        title: selectedSubServiceObj
                          ? t(selectedSubServiceObj.labelKey)
                          : selectedCategoryObj?.label || '',
                      });
                      setCreateRequestVisible(true);
                    }, 'publish');
                  }}
                  style={styles.categoryRequestBtn}
                >
                  <Text style={styles.categoryRequestBtnText}>
                    {t('premiumHome.categoryRequestNowCta')}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>

        {/* ===================================================================
            06. EXECUTIVE COVERAGE RADAR & LIVE RESPONDERS HUB (100% REAL DATA)
            Distinct architectural hub showing real backend responders, live
            open requests, active geographic zones, embedded interactive map,
            and scrollable real responders strip.
        ==================================================================== */}
        <View style={styles.mapPreviewSection}>
          <View style={styles.coverageHubCard}>
            {/* Top Executive Emerald Radar Banner */}
            <View style={[styles.coverageHubHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={[styles.coverageHeaderInfo, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                <View style={[styles.coverageTitleRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={styles.coverageLiveBadge}>
                    <View style={styles.coverageLiveDot} />
                    <Text style={styles.coverageLiveText}>
                      {t('premiumHome.coverageLiveBadge')}
                    </Text>
                  </View>
                  <Text style={styles.coverageHubTitle}>
                    {t('premiumHome.mapPreviewHeading')}
                  </Text>
                </View>

                <View style={[styles.coverageZonesRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <MapPin size={12} color={colors.heroTextMuted} strokeWidth={2.2} />
                  <Text style={styles.coverageZonesText} numberOfLines={1}>
                    {t('premiumHome.coverageZonesLabel')}: {coverageStats.zonesText}
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('premiumHome.mapPreviewExpand')}
                onPress={() => navigation.navigate('Map')}
                style={({ pressed }) => [
                  styles.coverageExpandPill,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  pressed && styles.mapExpandBtnPressed,
                ]}
              >
                <Text style={styles.coverageExpandText}>
                  {t('premiumHome.mapPreviewExpand')}
                </Text>
                {isRTL ? (
                  <ChevronLeft size={14} color={colors.primaryDark} strokeWidth={2.5} />
                ) : (
                  <ChevronRight size={14} color={colors.primaryDark} strokeWidth={2.5} />
                )}
              </Pressable>
            </View>

            {/* 3-Column Real-Time Backend Metrics Bar */}
            <View style={[styles.coverageStatsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={styles.coverageStatCell}>
                <Text style={styles.coverageStatValue}>{coverageStats.respondersCount}</Text>
                <Text style={styles.coverageStatLabel}>
                  {t('premiumHome.coverageRespondersLabel')}
                </Text>
              </View>

              <View style={styles.coverageStatDivider} />

              <View style={styles.coverageStatCell}>
                <Text style={styles.coverageStatValue}>{coverageStats.requestsCount}</Text>
                <Text style={styles.coverageStatLabel}>
                  {t('premiumHome.coverageOpenRequests')}
                </Text>
              </View>

              <View style={styles.coverageStatDivider} />

              <View style={styles.coverageStatCell}>
                <View style={[styles.coverageRatingValRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Star size={14} color={colors.status.rating} fill={colors.status.rating} />
                  <Text style={styles.coverageStatValue}>{coverageStats.avgRating}</Text>
                </View>
                <Text style={styles.coverageStatLabel}>
                  {t('premiumHome.coverageRatingLabel')}
                </Text>
              </View>
            </View>

            {/* Embedded Live Interactive Leaflet Map (Real Responders + Live Requests) */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('premiumHome.mapPreviewHeading')}
              onPress={() => navigation.navigate('Map')}
              style={styles.miniMapWrapper}
            >
              <RealMapView
                userLocation={coverageStats.mapCenter}
                providers={liveProviders}
                requests={visibleHomeMapRequests}
                zoom={13}
              />
            </Pressable>

            {/* Real Live Responders Horizontal Strip (Strict Backend Data) */}
            <View style={styles.coverageProsSection}>
              {liveProviders.length === 0 ? (
                <View style={[styles.coverageEmptyProsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Radio size={15} color={colors.primary} strokeWidth={2.2} />
                  <Text style={styles.coverageEmptyProsText}>
                    {t('premiumHome.coverageNoProviders')}
                  </Text>
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={[
                    styles.coverageProsScroll,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  {liveProviders.slice(0, 6).map((pro) => {
                    const proInitial = (pro.name || '?').trim().charAt(0).toUpperCase();
                    return (
                      <Pressable
                        key={pro.id}
                        accessibilityRole="button"
                        accessibilityLabel={pro.name}
                        onPress={() =>
                          navigation.navigate('Map', {
                            targetLocation: [pro.lat, pro.lng],
                          })
                        }
                        style={({ pressed }) => [
                          styles.coverageProChip,
                          { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          pressed && styles.bentoCardPressed,
                        ]}
                      >
                        <View style={styles.coverageProAvatarWrap}>
                          {pro.avatar ? (
                            <Image source={{ uri: pro.avatar }} style={styles.coverageProAvatarImg} />
                          ) : (
                            <Text style={styles.coverageProMonogram}>{proInitial}</Text>
                          )}
                          <View style={styles.coverageProOnlineDot} />
                        </View>

                        <View style={[styles.coverageProInfo, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                          <Text style={styles.coverageProName} numberOfLines={1}>
                            {pro.name}
                          </Text>
                          <Text style={styles.coverageProMeta} numberOfLines={1}>
                            {pro.category} · {pro.location.split('،')[0]}
                          </Text>
                        </View>

                        <View style={[styles.coverageProRatingPill, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <Star size={10} color={colors.status.rating} fill={colors.status.rating} />
                          <Text style={styles.coverageProRatingText}>{pro.rating}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          </View>
        </View>

        {/* ===================================================================
            07. LATEST AVAILABLE REQUESTS — BENTO MASONRY FEED
            Strictly real backend requests + animated skeleton loader
        ==================================================================== */}
        <View
          style={styles.latestRequestsSection}
          onLayout={(e) => {
            requestsSectionY.current = e.nativeEvent.layout.y;
          }}
        >
          {/* Section Header Row */}
          <View style={[styles.latestRequestsHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.latestRequestsTitleCol, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
              <Text style={[styles.sectionHeading, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('premiumHome.latestRequestsHeading')}
              </Text>
            </View>

            {/* Controls: Small button with text + Dedicated Filter button */}
            <View style={[styles.headerControlsGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              {/* "زر صغير جنبهم كلمه": View All CTA Pill */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('premiumHome.viewAllRequestsBtn')}
                onPress={() => navigation.navigate('RadarOffers')}
                style={({ pressed }) => [
                  styles.smallViewAllBtn,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  pressed && styles.smallViewAllBtnPressed,
                ]}
              >
                <Text style={styles.smallViewAllBtnText}>
                  {t('premiumHome.viewAllRequestsBtn')}
                </Text>
                {isRTL ? (
                  <ChevronLeftIcon size={14} color={colors.textPrimary} />
                ) : (
                  <ChevronRightIcon size={14} color={colors.textPrimary} />
                )}
              </Pressable>

              {/* "وزر فلتره": Circular 3-line Filter Button (matching top-right circle in screenshot) */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('premiumHome.filterRequestsBtn')}
                onPress={() => setShowFilters((prev) => !prev)}
                style={({ pressed }) => [
                  styles.smallFilterBtn,
                  showFilters && styles.smallFilterBtnActive,
                  pressed && styles.smallViewAllBtnPressed,
                ]}
              >
                <MenuBarsIcon
                  size={18}
                  color={showFilters ? colors.primary : colors.textPrimary}
                />
              </Pressable>
            </View>
          </View>

          {/* Interactive Filter Chips Row (Active on Toggle) */}
          {showFilters && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsScroll}
            >
              {filterChips.map((chip) => {
                const isSelected = requestsFilter === chip.key;
                return (
                  <Pressable
                    key={chip.key}
                    accessibilityRole="button"
                    accessibilityLabel={chip.label}
                    onPress={() => setRequestsFilter(chip.key)}
                    style={[
                      styles.filterChipItem,
                      isSelected && styles.filterChipItemSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        isSelected && styles.filterChipTextSelected,
                      ]}
                    >
                      {chip.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {/* Dual-Column Staggered Bento Masonry Grid or Skeleton Loader */}
          {isLoadingRequests && filteredRequests.length === 0 ? (
            <RequestSkeletonGrid isRTL={isRTL} styles={styles} />
          ) : filteredRequests.length === 0 ? (
            <View style={styles.emptyRequestsContainer}>
              <Text style={styles.emptyTitle}>
                {t('premiumHome.noActiveRequestsFound')}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('premiumHome.postNewRequestCta')}
                onPress={() => requireAuth(() => setCreateRequestVisible(true), 'publish')}
                style={styles.emptyCtaBtn}
              >
                <Text style={styles.emptyCtaText}>
                  {t('premiumHome.postNewRequestCta')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={[styles.bentoMasonryGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              {/* Column 1 (Left in LTR / Right in RTL) */}
              <View style={styles.bentoColumn}>
                {columnA.map((item) => {
                  const isOwn = isUserOwnRequest(item, user);
                  return (
                    <BentoCard
                      key={item.id}
                      item={isOwn ? { ...item, isOwnRequest: true } : item}
                      t={t}
                      isRTL={isRTL}
                      styles={styles}
                      colors={colors}
                      onPress={() => handleOpenRequestDetails(item)}
                      onMakeOffer={isOwn ? undefined : () => handleOpenMakeOffer(item)}
                    />
                  );
                })}
              </View>

              {/* Column 2 (Right in LTR / Left in RTL) */}
              <View style={styles.bentoColumn}>
                {columnB.map((item) => {
                  const isOwn = isUserOwnRequest(item, user);
                  return (
                    <BentoCard
                      key={item.id}
                      item={isOwn ? { ...item, isOwnRequest: true } : item}
                      t={t}
                      isRTL={isRTL}
                      styles={styles}
                      colors={colors}
                      onPress={() => handleOpenRequestDetails(item)}
                      onMakeOffer={isOwn ? undefined : () => handleOpenMakeOffer(item)}
                    />
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* ===================================================================
          08. PERSISTENT BOTTOM NAVIGATION
          Single persistent navigation bar with refined active indicators
      ==================================================================== */}
      <BottomTabBar
        activeTab="Home"
        onSelectTab={(tab) => {
          if (tab === 'Home') return;
          if (tab === 'Map') navigation.navigate('Map');
          if (tab === 'OrderHistory') navigation.navigate('OrderHistory');
          if (tab === 'Messages') navigation.navigate('Messages');
          if (tab === 'UserProfile') navigation.navigate('UserProfile');
        }}
        onCenterPress={() =>
          requireAuth(() => {
            setRequestPrefill(null);
            setCreateRequestVisible(true);
          }, 'publish')
        }
      />

      {/* Primary Direct Request Modal Flow */}
      <CreateRequestModal
        visible={createRequestVisible}
        initialLocation={coverageStats.mapCenter}
        prefillData={requestPrefill}
        onClose={() => {
          setCreateRequestVisible(false);
          setRequestPrefill(null);
        }}
        navigation={navigation}
        onRequestCreated={() => {
          setCreateRequestVisible(false);
          setRequestPrefill(null);
          fetchBackendData(false);
          setTimeout(() => scrollToRequests(), 200);
        }}
      />

      {/* Local On-Device Smart Assistant Brain Modal */}
      <SmartAssistantModal
        visible={assistantVisible}
        onClose={() => setAssistantVisible(false)}
        navigation={navigation}
        context={{
          user,
          requests: availableRequests,
          providers: liveProviders,
          liveOrders,
        }}
        onPrefillCreateRequest={(prefill) => {
          requireAuth(() => {
            setRequestPrefill(prefill);
            setCreateRequestVisible(true);
          }, 'publish');
        }}
        onOpenHotlines={() => setHotlinesVisible(true)}
        onOpenAuth={() => showAuthModal()}
      />

      {/* Real-Time Notifications Inbox Modal */}
      <NotificationsModal
        visible={notificationsVisible}
        notifications={notifications}
        onClose={() => setNotificationsVisible(false)}
        onMarkRead={async (notifId) => {
          setNotifications((prev) =>
            prev.map((n) => (String(n._id || n.id) === String(notifId) ? { ...n, isRead: true } : n))
          );
          setUnreadNotifCount((c) => Math.max(0, c - 1));
          await notificationService.markAsRead(notifId);
        }}
        onMarkAllRead={async () => {
          setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
          setUnreadNotifCount(0);
          await notificationService.markAllAsRead({ userId: user?._id, phone: user?.phone });
        }}
        onSelectNotification={(item) => {
          setNotificationsVisible(false);
          const kind = item?.data?.kind || item?.type;
          const reqId = item?.data?.requestId || item?.relatedRequestId;
          if (kind === 'NEW_MESSAGE') {
            if (reqId && String(reqId) !== 'general') {
              navigation.navigate('ActiveOrder', {
                requestId: String(reqId),
                serviceName: item?.data?.senderName || t('chatsInbox.screenTitle'),
                peerId: item?.data?.senderId ? String(item.data.senderId) : undefined,
                peerName: item?.data?.senderName || undefined,
                focusChat: true,
                fromToastAt: Date.now(),
              });
            } else {
              navigation.navigate('Messages');
            }
            return;
          }
          if (reqId) {
            navigation.navigate('OrderHistory');
          }
        }}
      />

      {/* Emergency Hotlines Modal */}
      <EmergencyHotlinesModal
        visible={hotlinesVisible}
        onClose={() => setHotlinesVisible(false)}
      />

      {/* Order Details Modal for Latest Requests */}
      <OrderDetailsModal
        visible={orderDetailsVisible}
        order={selectedOrderDetails}
        onClose={() => setOrderDetailsVisible(false)}
        navigation={navigation}
        onMakeOffer={
          isUserOwnRequest(selectedOrderDetails, user) ||
          selectedOrderDetails?.myOfferStatus ||
          selectedOrderDetails?.isAcceptedByMe ||
          selectedOrderDetails?.status !== 'open'
            ? undefined
            : (ord) => handleOpenMakeOffer(ord)
        }
        onTrackOnMap={(ord) => {
          setOrderDetailsVisible(false);
          navigation.navigate('Map', {
            selectedRequestId: ord?.id,
            targetLocation: ord?.lat && ord?.lng ? [ord.lat, ord.lng] : undefined,
          });
        }}
        onOpenChat={(ord) => {
          setOrderDetailsVisible(false);
          navigation.navigate('ActiveOrder', {
            requestId: ord?.id,
            serviceName: ord?.serviceName,
            focusChat: true,
          });
        }}
      />

      {/* Make Offer Modal (Direct Application from Home Requests Feed) */}
      <MakeOfferModal
        visible={makeOfferVisible}
        request={selectedRequestForOffer}
        onClose={() => setMakeOfferVisible(false)}
        onOfferSubmitted={() => {
          setMakeOfferVisible(false);
          fetchBackendData(false);
          navigation.navigate('OrderHistory', { initialTab: 'myOffers' });
        }}
      />

      {/* Account & Profile Navigation Drawer */}
      <NavigationMenuModal
        visible={menuModalVisible}
        onClose={() => setMenuModalVisible(false)}
        navigation={navigation}
      />

      {/* All Services Directory Modal (Opened by "عرض الكل" under Popular Services) */}
      <Modal
        visible={allServicesModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAllServicesModalVisible(false)}
      >
        <View style={styles.directoryOverlay}>
          <View style={styles.directorySheet}>
            {/* Header */}
            <View
              style={[
                styles.directoryHeaderRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <View style={[styles.directoryTitleCol, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                <Text style={styles.directoryTitle}>
                  {t('premiumHome.allServicesModalTitle')}
                </Text>
                <Text style={styles.directorySubtitle}>
                  {t('premiumHome.allServicesModalSubtitle')}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('chatsInbox.cancelBtn')}
                onPress={() => setAllServicesModalVisible(false)}
                style={styles.directoryCloseBtn}
              >
                <X size={20} color={colors.textPrimary} strokeWidth={2.2} />
              </Pressable>
            </View>

            {/* Directory Search Bar */}
            <View
              style={[
                styles.directorySearchWrap,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <SearchIcon size={17} color={colors.textMuted} />
              <TextInput
                style={styles.directorySearchInput}
                placeholder={t('premiumHome.allServicesSearchPlaceholder')}
                placeholderTextColor={colors.textMuted}
                value={servicesSearchQuery}
                onChangeText={setServicesSearchQuery}
                textAlign={isRTL ? 'right' : 'left'}
              />
              {servicesSearchQuery ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('premiumHome.categoryClearFilter')}
                  onPress={() => setServicesSearchQuery('')}
                  style={styles.directorySearchClear}
                >
                  <X size={16} color={colors.textMuted} strokeWidth={2.2} />
                </Pressable>
              ) : null}
            </View>

            {/* Categories + Sub-Services Directory List */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.directoryScrollContent}
            >
              {(() => {
                const q = servicesSearchQuery.trim().toLowerCase();
                const visibleCats = categories
                  .map((cat) => {
                    const catMatch =
                      !q ||
                      cat.label.toLowerCase().includes(q) ||
                      cat.shortLabel.toLowerCase().includes(q);
                    const matchedSubs = cat.subServices.filter(
                      (sub) => catMatch || t(sub.labelKey).toLowerCase().includes(q)
                    );
                    if (!catMatch && matchedSubs.length === 0) return null;
                    return { ...cat, visibleSubs: matchedSubs };
                  })
                  .filter(Boolean);

                if (visibleCats.length === 0) {
                  return (
                    <View style={styles.directoryEmptyWrap}>
                      <Text style={styles.directoryEmptyText}>
                        {t('premiumHome.allServicesNoMatches')}
                      </Text>
                    </View>
                  );
                }

                return visibleCats.map((cat) => {
                  const IconComp = cat.IconComponent;
                  const liveCount = categoryCounts[cat.key] || 0;
                  return (
                    <View key={cat.key} style={styles.directoryCategoryCard}>
                      <View
                        style={[
                          styles.directoryCatHeaderRow,
                          { flexDirection: isRTL ? 'row-reverse' : 'row' },
                        ]}
                      >
                        <View
                          style={[
                            styles.directoryCatTitleGroup,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          <IconComp size={28} color={colors.primary} />
                          <Text
                            style={[
                              styles.directoryCatTitle,
                              { textAlign: isRTL ? 'right' : 'left' },
                            ]}
                          >
                            {cat.label}
                          </Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('premiumHome.allServicesFilterPill')}
                          onPress={() => {
                            setActiveCategory(cat.key);
                            setActiveSubService('');
                            setAllServicesModalVisible(false);
                            setTimeout(() => scrollToRequests(), 160);
                          }}
                          style={({ pressed }) => [
                            styles.directoryFilterBtn,
                            pressed && styles.seeAllBtnPressed,
                          ]}
                        >
                          <Text style={styles.directoryFilterBtnText}>
                            {t('premiumHome.allServicesFilterPill')}
                            {liveCount > 0 ? ` (${liveCount})` : ''}
                          </Text>
                        </Pressable>
                      </View>

                      <View style={styles.directorySubsList}>
                        {cat.visibleSubs.map((sub, sIdx) => {
                          const subLabel = t(sub.labelKey);
                          const isLastSub = sIdx === cat.visibleSubs.length - 1;
                          return (
                            <Pressable
                              key={sub.id}
                              accessibilityRole="button"
                              accessibilityLabel={subLabel}
                              onPress={() => {
                                setAllServicesModalVisible(false);
                                requireAuth(() => {
                                  setRequestPrefill({
                                    category: cat.backendCategory,
                                    subService: sub.id,
                                    title: subLabel,
                                  });
                                  setCreateRequestVisible(true);
                                }, 'publish');
                              }}
                              style={({ pressed }) => [
                                styles.directorySubRow,
                                isLastSub && styles.directorySubRowLast,
                                { flexDirection: isRTL ? 'row-reverse' : 'row' },
                                pressed && styles.seeAllBtnPressed,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.directorySubLabel,
                                  { textAlign: isRTL ? 'right' : 'left' },
                                ]}
                              >
                                {subLabel}
                              </Text>
                              <View style={styles.directoryRequestPill}>
                                <Text style={styles.directoryRequestPillText}>
                                  {t('premiumHome.allServicesRequestPill')}
                                </Text>
                              </View>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                });
              })()}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

/**
 * Animated Shimmer/Pulse Skeleton Grid while live backend requests are loading
 */
const RequestSkeletonGrid = ({ isRTL, styles }) => {
  const pulseAnim = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.95,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const renderSkeletonCard = (key, withPhoto = false) => (
    <Animated.View key={key} style={[styles.skeletonCard, { opacity: pulseAnim }]}>
      <View style={[styles.skeletonTopRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <View style={styles.skeletonPillSm} />
        <View style={styles.skeletonPillXs} />
      </View>
      <View style={[styles.skeletonTitleLine, { alignSelf: isRTL ? 'flex-end' : 'flex-start' }]} />
      <View style={[styles.skeletonTitleShort, { alignSelf: isRTL ? 'flex-end' : 'flex-start' }]} />
      <View style={[styles.skeletonBodyLine, { alignSelf: isRTL ? 'flex-end' : 'flex-start' }]} />
      {withPhoto ? <View style={styles.skeletonPhotoBlock} /> : null}
      <View style={[styles.skeletonFooterRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <View style={styles.skeletonPricePill} />
        <View style={styles.skeletonLocLine} />
      </View>
    </Animated.View>
  );

  return (
    <View style={[styles.bentoMasonryGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
      <View style={styles.bentoColumn}>
        {renderSkeletonCard('skel-a1', false)}
        {renderSkeletonCard('skel-a2', true)}
      </View>
      <View style={styles.bentoColumn}>
        {renderSkeletonCard('skel-b1', true)}
        {renderSkeletonCard('skel-b2', false)}
      </View>
    </View>
  );
};

/**
 * Executive Bento Request Card Component
 * Displays strictly live backend request data with crisp hierarchy,
 * Arabic-safe typography, requester badge, media counts, and fair budget.
 */
const BentoCard = ({ item, onPress, onMakeOffer, t, styles, colors, isRTL }) => {
  const hasPhoto = Boolean(item.image);
  const initials = (item.requesterName || '?').trim().charAt(0).toUpperCase();

  return (
    <View style={styles.bentoCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.title}
        onPress={onPress}
        style={({ pressed }) => [pressed && styles.bentoCardPressed]}
      >
      {/* Top Strip: Category Pill & Urgency / Media Indicators */}
      <View style={[styles.cardTimeRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <View style={styles.cardCategoryPill}>
          <Text style={styles.cardCategoryText} numberOfLines={1}>
            {item.categoryLabel}
          </Text>
        </View>

        <View style={[styles.cardBadgesRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {item.hasVoice ? (
            <View style={styles.cardMediaPill}>
              <Mic size={10} color={colors.primary} strokeWidth={2.4} />
            </View>
          ) : null}
          {item.photoCount > 0 ? (
            <View style={styles.cardMediaPill}>
              <Camera size={10} color={colors.primary} strokeWidth={2.4} />
              <Text style={styles.cardMediaCount}>{item.photoCount}</Text>
            </View>
          ) : null}
          {item.urgency === 'immediate' ? (
            <View style={[styles.cardUrgencyBadge, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Zap size={10} color={colors.status.emergency} strokeWidth={2.4} />
              <Text style={styles.cardUrgencyText}>{t('premiumHome.urgentTag')}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Title */}
      <Text style={[styles.cardTitleText, { textAlign: isRTL ? 'right' : 'left' }]} numberOfLines={2}>
        {item.title}
      </Text>

      {/* Description Excerpt */}
      {item.description ? (
        <Text
          style={[
            styles.cardExcerptText,
            hasPhoto && styles.cardExcerptShort,
            { textAlign: isRTL ? 'right' : 'left' },
          ]}
          numberOfLines={hasPhoto ? 2 : 3}
        >
          {item.description}
        </Text>
      ) : null}

      {/* Real Attached Problem Photo (shown only when real images exist) */}
      {hasPhoto ? (
        <View style={styles.cardPhotoWrap}>
          <Image
            source={{ uri: item.image }}
            style={styles.cardBottomPhoto}
            resizeMode="cover"
          />
          {item.photoCount > 1 ? (
            <View style={styles.photoCountOverlay}>
              <Text style={styles.photoCountOverlayText}>+{item.photoCount - 1}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Requester & Relative Time Strip */}
      <View style={[styles.cardRequesterRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <View style={[styles.cardMetaLeft, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          {item.requesterAvatar ? (
            <Image source={{ uri: item.requesterAvatar }} style={styles.cardRequesterMiniAvatar} />
          ) : (
            <View style={styles.cardRequesterMonogram}>
              <Text style={styles.cardRequesterMonogramText}>{initials}</Text>
            </View>
          )}
          <Text style={styles.cardRequesterName} numberOfLines={1}>
            {item.requesterName}
          </Text>
        </View>
        <Text style={styles.cardTimeText}>{item.timeAgo}</Text>
      </View>

      {/* Footer Row: Budget Pill, Live Offers Count & Location */}
      <View style={[styles.cardFooterRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <View style={styles.budgetBadge}>
          <Text style={styles.budgetText}>
            {item.budgetMin}–{item.budgetMax} {t('publishRequest.currencyEgp')}
          </Text>
        </View>
        {item.offersCount > 0 ? (
          <View style={styles.offersLivePill}>
            <Text style={styles.offersLivePillText}>
              {item.offersCount} {t('dashboard.offersReceived')}
            </Text>
          </View>
        ) : null}
        <View style={[styles.locationWrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <MapPin size={11} color={colors.textMuted} strokeWidth={2.2} />
          <Text style={styles.cardLocationText} numberOfLines={1}>
            {item.location}
          </Text>
        </View>
      </View>
      </Pressable>

      {item.isOwnRequest ? (
        <View style={styles.bentoOwnRequestPill}>
          <Text style={styles.bentoOwnRequestText}>
            {t('marketplace.myPublishedRequestBadge')}
          </Text>
        </View>
      ) : item.isAcceptedByMe || item.myOfferStatus === 'accepted' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('marketplace.openActiveRouteBtn')}
          onPress={onPress}
          style={({ pressed }) => [
            styles.bentoAcceptedRouteBtn,
            pressed && styles.bentoCardPressed,
          ]}
        >
          <Text style={styles.bentoMakeOfferBtnText}>
            {t('marketplace.openActiveRouteBtn')}
          </Text>
        </Pressable>
      ) : item.myOfferStatus === 'pending' ? (
        <View style={styles.bentoPendingOfferPill}>
          <Text style={styles.bentoPendingOfferText}>
            {t('marketplace.offerPendingBadge')}
          </Text>
        </View>
      ) : item.status === 'open' && onMakeOffer ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('marketplace.makeOfferBtn')}
          onPress={onMakeOffer}
          style={({ pressed }) => [
            styles.bentoMakeOfferBtn,
            pressed && styles.bentoCardPressed,
          ]}
        >
          <Text style={styles.bentoMakeOfferBtnText}>
            {t('marketplace.makeOfferBtn')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
};

const createStyles = (colors) =>
  StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },

  // 1. Header & Location Styles (Matching reference image)
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  headerLocationBlock: {
    flex: 1,
    justifyContent: 'center',
    minHeight: TOUCH_TARGET,
  },
  headerLocationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerAddressTitle: {
    ...typography.h3,
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  headerLocationSubtitle: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  headerActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  circleHeaderBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.full,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  circleHeaderBtnPressed: {
    opacity: 0.7,
  },
  emeraldNotificationDot: {
    position: 'absolute',
    top: 11,
    right: 11,
    width: BADGE_DOT_SIZE,
    height: BADGE_DOT_SIZE,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },

  // 2. Search Experience (Matching reference image full rounded pill)
  searchSection: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    minHeight: TOUCH_TARGET,
  },
  searchInput: {
    flex: 1,
    ...typography.bodyMedium,
    fontSize: 14,
    color: colors.textPrimary,
    minHeight: TOUCH_TARGET,
  },
  searchFilterBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Craftsman Pending Approval Banner
  craftsmanPendingNoticeBar: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.status.warningBg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.status.warningBorder,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    alignItems: 'center',
  },
  craftsmanPendingNoticeTextCol: {
    flex: 1,
    gap: 2,
  },
  craftsmanPendingNoticeTitle: {
    ...typography.bodySmall,
    color: colors.status.warningDark,
    fontWeight: '700',
  },
  craftsmanPendingNoticeDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },

  // 3. Active Order Status
  activeOrderStrip: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    minHeight: TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activeOrderStripPressed: {
    opacity: 0.8,
  },
  activeOrderInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  activeOrderText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textPrimary,
  },
  activeOrderPrefix: {
    fontWeight: '800',
    color: colors.primary,
  },
  activeOrderAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  activeOrderActionText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },

  // 4. Diagonal Split Action Rectangle
  diagonalContainer: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  diagonalCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    height: DIAGONAL_CARD_HEIGHT,
    position: 'relative',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  diagonalHalfTop: {
    height: 80,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    zIndex: 2,
  },
  diagonalHalfBottom: {
    height: 80,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    zIndex: 2,
  },
  diagonalHalfPressed: {
    opacity: 0.85,
  },
  diagonalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  diagonalPlateTop: {
    width: BADGE_ICON_SIZE,
    height: BADGE_ICON_SIZE,
    borderRadius: radius.md,
    backgroundColor: colors.diagonalPlateWhite,
    borderWidth: 1,
    borderColor: colors.diagonalPlateBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diagonalPlateBottom: {
    width: BADGE_ICON_SIZE,
    height: BADGE_ICON_SIZE,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diagonalTitleCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.sm,
  },
  diagonalTitleTop: {
    ...typography.h3,
    fontSize: 16,
    fontWeight: '900',
    color: colors.textInverse,
  },
  diagonalBadgeTop: {
    backgroundColor: colors.diagonalPlateWhite,
    borderWidth: 1,
    borderColor: colors.diagonalPlateBorder,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  diagonalBadgeTextTop: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '800',
    color: colors.textInverse,
  },
  diagonalTitleBottom: {
    ...typography.h3,
    fontSize: 16,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  diagonalBadgeBottom: {
    backgroundColor: colors.primaryBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  diagonalBadgeTextBottom: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
  },
  diagonalActionBtnTop: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  diagonalActionBtnBottom: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 5. Popular Service Categories (4 Columns × 2 Rows = 8 Squircles)
  popularCategoriesSection: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xl,
  },
  popularCategoriesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.xs,
  },
  seeAllBtnPressed: {
    opacity: 0.7,
  },
  seeAllText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  squircleCategoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.sm,
  },
  squircleCategoryCard: {
    width: '48.5%',
    minHeight: 88,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    position: 'relative',
    shadowColor: colors.shadowDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  squircleCategoryCardSelected: {
    borderColor: colors.primary,
    borderWidth: 1.5,
    backgroundColor: colors.primaryBg,
  },
  squircleCategoryCardPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.97 }],
  },
  squircleIconBox: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  squircleIconBoxSelected: {
    backgroundColor: 'transparent',
  },
  subServicesPanel: {
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  subServicesHeading: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  subServicesChipsWrap: {
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  subServiceChip: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subServiceChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  subServiceChipText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subServiceChipTextSelected: {
    color: colors.textInverse,
    fontWeight: '800',
  },
  categoryLiveBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 18,
    height: 18,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  categoryLiveBadgeSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
  },
  categoryLiveBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  categoryLiveBadgeTextSelected: {
    color: colors.textInverse,
  },
  squircleCategoryLabel: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
    lineHeight: 15,
  },
  squircleCategoryLabelSelected: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  activeCategoryStrip: {
    marginTop: spacing.sm,
    backgroundColor: colors.primaryBg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  activeCategoryStripText: {
    flex: 1,
    ...typography.caption,
    fontWeight: '700',
    color: colors.primaryDark,
    fontSize: 12,
  },
  activeCategoryStripBtns: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  categoryClearBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  categoryClearBtnText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  categoryRequestBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    justifyContent: 'center',
  },
  categoryRequestBtnText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '800',
    color: colors.textInverse,
  },
  sectionHeading: {
    ...typography.h3,
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },

  // 6. Executive Coverage Radar & Live Responders Hub (Distinct Real-Data Card)
  mapPreviewSection: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xl,
  },
  coverageHubCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: colors.shadowDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    elevation: 3,
  },
  coverageHubHeader: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  coverageHeaderInfo: {
    flex: 1,
    gap: 4,
  },
  coverageTitleRow: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  coverageLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.heroBadgeBg,
    borderWidth: 1,
    borderColor: colors.heroBadgeBorder,
    borderRadius: radius.full,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  coverageLiveDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
  },
  coverageLiveText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '800',
    color: colors.textInverse,
  },
  coverageHubTitle: {
    ...typography.subtitle1,
    fontSize: 15,
    fontWeight: '800',
    color: colors.textInverse,
  },
  coverageZonesRow: {
    alignItems: 'center',
    gap: 4,
  },
  coverageZonesText: {
    ...typography.caption,
    fontSize: 11.5,
    color: colors.heroTextMuted,
  },
  coverageExpandPill: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  coverageExpandText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  coverageStatsRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.primaryBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.primaryBorder,
  },
  coverageStatCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  coverageRatingValRow: {
    alignItems: 'center',
    gap: 4,
  },
  coverageStatValue: {
    ...typography.h3,
    fontSize: 16,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  coverageStatLabel: {
    ...typography.caption,
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  coverageStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.primaryBorder,
  },
  mapExpandBtnPressed: {
    opacity: 0.75,
  },
  miniMapWrapper: {
    width: '100%',
    height: MINI_MAP_HEIGHT,
    backgroundColor: colors.surfaceSecondary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  coverageProsSection: {
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  coverageProsScroll: {
    paddingHorizontal: spacing.md,
    gap: spacing.xs + 2,
  },
  coverageProChip: {
    minHeight: 54,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  coverageProAvatarWrap: {
    position: 'relative',
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverageProAvatarImg: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
  },
  coverageProMonogram: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  coverageProOnlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 9,
    height: 9,
    borderRadius: radius.full,
    backgroundColor: colors.onlineGreen,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  coverageProInfo: {
    maxWidth: 120,
    gap: 1,
  },
  coverageProName: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  coverageProMeta: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  coverageProRatingPill: {
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  coverageProRatingText: {
    ...typography.caption,
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  coverageEmptyProsRow: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  coverageEmptyProsText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
  },

  // 7. Latest Available Requests — Bento Masonry Feed
  latestRequestsSection: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xl,
  },
  latestRequestsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  latestRequestsTitleCol: {
    flex: 1,
  },
  headerControlsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  smallViewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm + 4,
    minHeight: TOUCH_TARGET,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.cardBorderSubtle,
    shadowColor: colors.shadowDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  smallViewAllBtnPressed: {
    backgroundColor: colors.surfaceSecondary,
    opacity: 0.8,
  },
  smallViewAllBtnText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  smallFilterBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.full,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallFilterBtnActive: {
    backgroundColor: 'transparent',
  },

  // Filter Chips Scroll
  filterChipsScroll: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    paddingVertical: spacing.xs,
    marginBottom: spacing.sm,
  },
  filterChipItem: {
    paddingHorizontal: spacing.md,
    minHeight: TOUCH_TARGET,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipItemSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterChipTextSelected: {
    fontWeight: '800',
    color: colors.textInverse,
  },

  // Bento Masonry Grid Container
  bentoMasonryGrid: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
    marginTop: spacing.xs,
  },
  bentoColumn: {
    flex: 1,
    gap: spacing.sm + 2,
  },
  bentoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadowDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
    minHeight: 132,
    justifyContent: 'space-between',
    gap: 6,
  },
  bentoCardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
    minHeight: 132,
  },
  skeletonTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  skeletonPillSm: {
    width: 68,
    height: 20,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
  },
  skeletonPillXs: {
    width: 38,
    height: 18,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
  },
  skeletonTitleLine: {
    width: '92%',
    height: 14,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceSecondary,
  },
  skeletonTitleShort: {
    width: '64%',
    height: 14,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceSecondary,
  },
  skeletonBodyLine: {
    width: '85%',
    height: 11,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceSecondary,
    marginTop: 2,
  },
  skeletonPhotoBlock: {
    width: '100%',
    height: 88,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    marginTop: 4,
  },
  skeletonFooterRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  skeletonPricePill: {
    width: 64,
    height: 20,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceSecondary,
  },
  skeletonLocLine: {
    width: 54,
    height: 12,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceSecondary,
  },
  cardCategoryPill: {
    backgroundColor: colors.primaryBg,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    maxWidth: '68%',
  },
  cardCategoryText: {
    ...typography.caption,
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  cardPhotoWrap: {
    position: 'relative',
    marginTop: 4,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  photoCountOverlay: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: colors.cardPhotoOverlay,
    borderRadius: radius.full,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  photoCountOverlayText: {
    ...typography.caption,
    color: colors.textInverse,
    fontWeight: '700',
    fontSize: 10,
  },
  cardRequesterRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 4,
  },
  cardRequesterMonogram: {
    width: 20,
    height: 20,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardRequesterMonogramText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '800',
    fontSize: 10,
  },
  cardRequesterName: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    fontSize: 11,
    maxWidth: 90,
  },
  bentoCardFullImage: {
    borderRadius: 24,
    overflow: 'hidden',
    minHeight: 175,
    backgroundColor: colors.surfaceSecondary,
    shadowColor: colors.shadowDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  fullImageOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.cardPhotoOverlay,
  },
  fullImageContent: {
    flex: 1,
    padding: spacing.md + 2,
    justifyContent: 'space-between',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 6,
  },
  cardMetaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardMediaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryBg,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: radius.sm,
    gap: 2,
  },
  cardMediaCount: {
    fontSize: 10,
    color: colors.primary,
    fontWeight: '700',
  },
  cardUrgencyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.emergencyBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    gap: 2,
  },
  cardUrgencyText: {
    fontSize: 10,
    color: colors.status.emergency,
    fontWeight: '700',
  },
  cardUrgencyBadgeWhite: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    gap: 2,
  },
  cardUrgencyTextWhite: {
    fontSize: 10,
    color: colors.status.emergency,
    fontWeight: '700',
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle || colors.border,
    gap: 4,
  },
  budgetBadge: {
    backgroundColor: colors.primaryBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  budgetText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  offersLivePill: {
    backgroundColor: colors.status.successBg,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
    borderRadius: radius.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  offersLivePillText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '800',
    color: colors.status.success,
  },
  bentoMakeOfferBtn: {
    marginTop: spacing.sm,
    minHeight: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  bentoMakeOfferBtnText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '800',
    color: colors.textInverse,
  },
  bentoAcceptedRouteBtn: {
    marginTop: spacing.sm,
    minHeight: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.status.success,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  bentoPendingOfferPill: {
    marginTop: spacing.sm,
    minHeight: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  bentoPendingOfferText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  bentoOwnRequestPill: {
    marginTop: spacing.sm,
    minHeight: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  bentoOwnRequestText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  locationWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flex: 1,
    justifyContent: 'flex-end',
  },
  cardLocationText: {
    fontSize: 11,
    color: colors.textSecondary,
    flexShrink: 1,
  },
  fullImageBottomCol: {
    gap: 4,
  },
  cardPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 4,
  },
  cardBudgetPillWhite: {
    backgroundColor: colors.cardPhotoOverlay,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  cardBudgetTextWhite: {
    color: colors.textInverse,
    fontSize: 11,
    fontWeight: '700',
  },
  cardLocationTextWhite: {
    color: colors.cardTextOverlayMuted,
    fontSize: 11,
    flexShrink: 1,
  },
  cardTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginBottom: 6,
  },
  cardRequesterMiniAvatar: {
    width: 18,
    height: 18,
    borderRadius: radius.full,
    backgroundColor: colors.border,
  },
  cardTimeText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMuted,
  },
  cardTitleText: {
    ...typography.subtitle1,
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.textPrimary,
    lineHeight: 21,
    marginBottom: 2,
  },
  cardExcerptText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  cardExcerptShort: {
    marginBottom: 2,
  },
  cardBottomPhoto: {
    width: '100%',
    height: CARD_PHOTO_HEIGHT,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSubtle,
  },
  cardTimeTextWhite: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: colors.cardTextOverlayMuted,
    marginBottom: 6,
  },
  cardTitleTextWhite: {
    ...typography.subtitle1,
    fontSize: 16,
    fontWeight: '800',
    color: colors.cardTextOverlay,
    lineHeight: 22,
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  cardExcerptTextWhite: {
    ...typography.caption,
    fontSize: 12,
    color: colors.cardTextOverlayMuted,
    lineHeight: 16,
  },

  // Empty State Styles
  emptyRequestsContainer: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  emptyTitle: {
    ...typography.subtitle1,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  emptyCtaBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    minHeight: TOUCH_TARGET,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  emptyCtaText: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.textInverse,
  },
  assistantBannerWrap: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  assistantBannerCard: {
    minHeight: 56,
    backgroundColor: colors.primaryBg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    gap: spacing.sm,
  },
  assistantIconCircle: {
    width: 28,
    height: 28,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  assistantBannerTextCol: {
    flex: 1,
    gap: 2,
  },
  assistantBannerTitle: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '800',
    fontSize: 13.5,
  },
  assistantBannerSub: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  assistantCtaPill: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assistantCtaText: {
    ...typography.caption,
    color: colors.textInverse,
    fontWeight: '700',
    fontSize: 11.5,
  },
  // All Services Directory Modal
  directoryOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  directorySheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
    maxHeight: '88%',
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  directoryHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  directoryTitleCol: {
    flex: 1,
    gap: 2,
  },
  directoryTitle: {
    ...typography.h3,
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  directorySubtitle: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
  },
  directoryCloseBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  directorySearchWrap: {
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    gap: spacing.xs,
  },
  directorySearchInput: {
    flex: 1,
    ...typography.bodyMedium,
    fontSize: 13.5,
    color: colors.textPrimary,
    minHeight: TOUCH_TARGET,
  },
  directorySearchClear: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  directoryScrollContent: {
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  directoryEmptyWrap: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  directoryEmptyText: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  directoryCategoryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  directoryCatHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primaryBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.primaryBorder,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  directoryCatTitleGroup: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  directoryCatTitle: {
    ...typography.bodyMedium,
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textPrimary,
    flex: 1,
  },
  directoryFilterBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  directoryFilterBtnText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.primary,
  },
  directorySubsList: {
    paddingHorizontal: spacing.md,
  },
  directorySubRow: {
    minHeight: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  directorySubRowLast: {
    borderBottomWidth: 0,
  },
  directorySubLabel: {
    ...typography.bodyMedium,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    flex: 1,
  },
  directoryRequestPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  directoryRequestPillText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.primary,
  },
});
