// Executive Service & Order Management Dashboard
// Governed by AGENTS.md & GEMINI.md - 48dp Touch Targets, Zero Hardcoded Strings, Zero Emojis, Zero Raw Colors

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  TextInput,
  ActivityIndicator,
  Linking,
  RefreshControl,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { colors as defaultColors } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import { spacing, radius } from '../theme/spacing';
import { typography } from '../theme/typography';
import { useLocalization } from '../context/LocalizationContext';
import { useAuth } from '../context/AuthContext';
import { Header } from '../components/common/Header';
import { BottomTabBar } from '../components/common/BottomTabBar';
import { CancelRequestModal } from '../components/common/CancelRequestModal';
import { RatingModal } from '../components/common/RatingModal';
import { DigitalInvoiceModal } from '../components/common/DigitalInvoiceModal';
import { OrderDetailsModal } from '../components/common/OrderDetailsModal';
import { NavigationMenuModal } from '../components/common/NavigationMenuModal';
import { CreateRequestModal } from '../components/common/CreateRequestModal';
import { subscribeRealtimeEvents } from '../components/common/LiveToastBanner';
import { requestService } from '../services/requestService';
import { offerService } from '../services/offerService';
import { rankOffers } from '../ai/localAssistantBrain';
import {
  Search,
  X,
  Star,
  ChevronDown,
  ChevronUp,
  PhoneCall,
  Navigation,
  MessageCircle,
  RefreshCw,
} from 'lucide-react-native';

const CATEGORY_LABEL_KEYS = {
  car_repair: 'dashboard.catCarRepair',
  roadside: 'dashboard.catCarRepair',
  maintenance: 'dashboard.catMaintenance',
  moving: 'dashboard.catMoving',
  delivery: 'dashboard.catDelivery',
  health: 'dashboard.catHealth',
  shopping: 'dashboard.catShopping',
  queuing: 'dashboard.catQueuing',
  other: 'dashboard.catOther',
};

const getCategoryDisplay = (cat, t) => {
  const key = CATEGORY_LABEL_KEYS[String(cat || '').toLowerCase()];
  return key ? t(key) : String(cat || t('dashboard.catOther'));
};

export const OrderHistoryScreen = ({ navigation, route }) => {
  const isFocused = useIsFocused();
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();
  const { user, requireAuth } = useAuth();

  const [activeTab, setActiveTab] = useState(
    route?.params?.initialTab &&
      ['myRequests', 'myOffers', 'ledger'].includes(route.params.initialTab)
      ? route.params.initialTab
      : 'myRequests'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [requestFilter, setRequestFilter] = useState('all'); // 'all' | 'open' | 'withOffers' | 'assigned' | 'completed' | 'cancelled'
  const [offerFilter, setOfferFilter] = useState('all'); // 'all' | 'pending' | 'accepted' | 'rejected'
  const [ledgerFilter, setLedgerFilter] = useState('all'); // 'all' | 'unrated' | 'rated'
  const [expandedOffersReqId, setExpandedOffersReqId] = useState(null);
  const [offerSortMode, setOfferSortMode] = useState('recommended'); // 'recommended' | 'price' | 'eta'
  const [busyActionId, setBusyActionId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const skeletonPulseAnim = useRef(new Animated.Value(0.45)).current;

  // Modals state
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [selectedReqForCancel, setSelectedReqForCancel] = useState(null);
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [selectedOrderForRating, setSelectedOrderForRating] = useState(null);
  const [invoiceModalVisible, setInvoiceModalVisible] = useState(false);
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState(null);
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState(null);
  const [menuModalVisible, setMenuModalVisible] = useState(false);
  const [createRequestVisible, setCreateRequestVisible] = useState(false);
  const [reorderPrefill, setReorderPrefill] = useState(null);

  // Data state
  const [myRequests, setMyRequests] = useState([]);
  const [myOffers, setMyOffers] = useState([]);
  const [completedLedger, setCompletedLedger] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (
      route?.params?.initialTab &&
      ['myRequests', 'myOffers', 'ledger'].includes(route.params.initialTab)
    ) {
      setActiveTab(route.params.initialTab);
    }
  }, [route?.params?.initialTab]);

  useEffect(() => {
    if (!loading) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(skeletonPulseAnim, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(skeletonPulseAnim, {
          toValue: 0.45,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [loading, skeletonPulseAnim]);

  const fetchDashboardData = useCallback(
    async (isInitial = false) => {
      try {
        if (isInitial) setLoading(true);
        const queryOpts = { status: 'all' };
        if (user?._id || user?.id) queryOpts.requesterId = String(user._id || user.id);
        if (user?.phone) queryOpts.requesterPhone = String(user.phone);

        const reqs = await requestService.getRequests(queryOpts);
        if (Array.isArray(reqs)) {
          const sorted = [...reqs].sort(
            (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
          );

          // Single batched call for all offers across user's requests (avoids N+1 requests)
          const reqIds = sorted.map((r) => String(r._id || r.id)).filter(Boolean);
          const offersByRequestMap = new Map();
          if (reqIds.length > 0) {
            try {
              const allIncoming = await offerService.getOffersForRequests(reqIds);
              if (Array.isArray(allIncoming)) {
                allIncoming.forEach((o) => {
                  const rid = String(o.request?._id || o.request || o.requestId || '');
                  if (!rid) return;
                  if (!offersByRequestMap.has(rid)) offersByRequestMap.set(rid, []);
                  offersByRequestMap.get(rid).push(o);
                });
              }
            } catch (_) {}
          }

          const mapped = sorted.map((r) => {
            const rid = String(r._id || r.id);
            const rawOffers = offersByRequestMap.get(rid) || [];
            const offers = rawOffers.map((o) => {
              const execObj = o.executor && typeof o.executor === 'object' ? o.executor : null;
              return {
                id: String(o._id || o.id),
                requestId: rid,
                executorId: String(execObj?._id || o.executorId || ''),
                helperName:
                  execObj?.name ||
                  o.executorName ||
                  t('chat.helperRoleLabel'),
                executorAvatar: execObj?.avatar || o.executorAvatar || '',
                executorPhone: execObj?.phone || o.executorPhone || '',
                helperRole:
                  execObj?.specialty ||
                  o.executorRole ||
                  t('chat.helperRoleLabel'),
                rating: execObj?.rating?.average || o.executorRating ? String(execObj?.rating?.average || o.executorRating) : '',
                completedTasksCount: Number(execObj?.completedTasksCount) || 0,
                travelMode: o.travelMode || 'driving',
                price: Number(o.price) || 150,
                etaMinutes: Number(o.estimatedArrivalMinutes || o.etaMinutes) || 15,
                message: o.message || o.notes || '',
                status: o.status || 'pending',
                createdAt: o.createdAt || null,
              };
            });

            const { bestOfferId } = rankOffers(
              offers.filter((o) => o.status !== 'rejected'),
              r.budget?.min,
              r.budget?.max
            );

            const pendingOffers = offers.filter((o) => o.status === 'pending');
            const lowestPriceOfferId =
              pendingOffers.length > 0
                ? [...pendingOffers].sort((a, b) => a.price - b.price)[0].id
                : null;
            const fastestEtaOfferId =
              pendingOffers.length > 0
                ? [...pendingOffers].sort((a, b) => a.etaMinutes - b.etaMinutes)[0].id
                : null;

            const execName =
              r.assignedExecutor?.name ||
              r.assignedExecutorName ||
              (r.assignedExecutorId ? t('chat.helperRoleLabel') : '');
            const execPhone =
              r.assignedExecutor?.phone || r.assignedExecutorPhone || '';
            const execAvatar =
              r.assignedExecutor?.avatar || r.assignedExecutorAvatar || '';

            return {
              id: rid,
              title: r.title || t('appName'),
              category: r.category || 'other',
              categoryLabel: getCategoryDisplay(r.category, t),
              description: r.description || '',
              status: r.status || 'open',
              date: r.createdAt
                ? new Date(r.createdAt).toLocaleDateString('ar-EG', {
                    month: 'short',
                    day: 'numeric',
                  })
                : t('chat.timeNow'),
              address:
                r.addressName ||
                r.location?.addressName ||
                t('defaultAddress'),
              lat: r.location?.coordinates?.[1] ?? r.lat,
              lng: r.location?.coordinates?.[0] ?? r.lng,
              budget: `${r.budget?.min || 100} - ${r.budget?.max || 250}`,
              budgetMin: r.budget?.min || 100,
              budgetMax: r.budget?.max || 250,
              requesterName: r.requesterName || r.requester?.name || '',
              requesterPhone: r.requesterPhone || r.requester?.phone || '',
              requesterAvatar:
                r.requesterAvatar || r.requester?.avatar || '',
              images: Array.isArray(r.images) ? r.images : [],
              voiceNote: r.voiceNote || null,
              voiceTranscription: r.voiceTranscription || '',
              securityPin: r.securityPin || '',
              rating: r.rating || null,
              review: r.review || '',
              isRated: Boolean(r.isRated || r.rating),
              tip: Number(r.tip) || 0,
              assignedHelper: execName
                ? {
                    id: String(r.assignedExecutor?._id || r.assignedExecutorId || ''),
                    name: execName,
                    phone: execPhone,
                    avatar: execAvatar,
                    rating: String(r.assignedExecutor?.rating?.average || '5.0'),
                    price: r.finalPrice || r.budget?.min || 150,
                  }
                : null,
              offers,
              pendingOffersCount: pendingOffers.length,
              bestOfferId,
              lowestPriceOfferId,
              fastestEtaOfferId,
            };
          });

          setMyRequests(mapped);
          setExpandedOffersReqId((prev) => {
            if (prev && mapped.some((m) => m.id === prev && m.offers.length > 0)) {
              return prev;
            }
            const firstWithOffers = mapped.find(
              (m) => m.status === 'open' && m.pendingOffersCount > 0
            );
            return firstWithOffers ? firstWithOffers.id : null;
          });

          let completedFromRequests = [];
          const completed = mapped.filter(
            (m) => m.status === 'completed' || m.status === 'done'
          );
          completedFromRequests = completed.map((c) => ({
            id: c.id,
            title: c.title,
            category: c.category,
            categoryLabel: c.categoryLabel,
            description: c.description,
            address: c.address,
            lat: c.lat,
            lng: c.lng,
            date: c.date,
            role: 'requester',
            requesterName: c.requesterName || user?.name || '',
            requesterPhone: c.requesterPhone || user?.phone || '',
            requesterAvatar: c.requesterAvatar || user?.avatar || '',
            helperName: c.assignedHelper?.name || t('chat.helperRoleLabel'),
            helperPhone: c.assignedHelper?.phone || '',
            price: String(c.assignedHelper?.price || c.budgetMin || '150'),
            budgetMin: c.budgetMin,
            budgetMax: c.budgetMax,
            images: c.images,
            voiceNote: c.voiceNote,
            voiceTranscription: c.voiceTranscription,
            rating: c.rating ? String(c.rating) : '5',
            review: c.review || '',
            isRated: Boolean(c.isRated),
            tip: Number(c.tip) || 0,
            invoiceId: `INV-${String(c.id).slice(-6).toUpperCase()}`,
            status: 'completed',
          }));

          try {
            const uid = user?._id || user?.id || '';
            const uphone = user?.phone || '';
            const myBids =
              uid || uphone
                ? await offerService.getMyOffers(uid, uphone)
                : [];
            let completedFromOffers = [];
            if (Array.isArray(myBids)) {
              const mappedBids = myBids.map((b) => {
                const rObj =
                  b.request && typeof b.request === 'object' ? b.request : null;
                const coords = rObj?.location?.coordinates;
                const lat =
                  Array.isArray(coords) && coords.length >= 2 ? coords[1] : undefined;
                const lng =
                  Array.isArray(coords) && coords.length >= 2 ? coords[0] : undefined;
                const reqStatus = rObj?.status || b.requestStatus || 'open';
                return {
                  id: String(b._id || b.id),
                  requestId: String(rObj?._id || b.requestId || b.request || b._id),
                  requestTitle:
                    rObj?.title ||
                    b.requestTitle ||
                    t('marketplace.screenTitle'),
                  category: rObj?.category || 'maintenance',
                  categoryLabel: getCategoryDisplay(rObj?.category || 'maintenance', t),
                  description: rObj?.description || '',
                  clientName:
                    rObj?.requesterName || t('orderDetails.requesterLabel'),
                  clientPhone: rObj?.requesterPhone || '',
                  clientAvatar: rObj?.requesterAvatar || '',
                  helperName:
                    rObj?.assignedExecutorName ||
                    b.executorName ||
                    user?.name ||
                    t('chat.helperRoleLabel'),
                  helperPhone:
                    rObj?.assignedExecutorPhone || b.executorPhone || user?.phone || '',
                  address:
                    rObj?.addressName ||
                    rObj?.location?.addressName ||
                    t('defaultAddress'),
                  lat,
                  lng,
                  budgetMin: rObj?.budget?.min || Number(b.price) || 0,
                  budgetMax: rObj?.budget?.max || Number(b.price) || 0,
                  images: Array.isArray(rObj?.images) ? rObj.images : [],
                  voiceNote: rObj?.voiceNote || null,
                  voiceTranscription: rObj?.voiceTranscription || '',
                  securityPin: rObj?.securityPin || '',
                  offeredPrice: String(rObj?.finalPrice || b.price || 150),
                  requestStatus: reqStatus,
                  status: b.status || 'pending',
                  rating: rObj?.rating || null,
                  review: rObj?.review || '',
                  tip: Number(rObj?.tip) || 0,
                  isRated: Boolean(rObj?.isRated || rObj?.rating),
                  etaMinutes: String(b.estimatedArrivalMinutes || 15),
                  date: (rObj?.completedAt || b.createdAt)
                    ? new Date(rObj?.completedAt || b.createdAt).toLocaleDateString('ar-EG', {
                        month: 'short',
                        day: 'numeric',
                      })
                    : t('chat.timeNow'),
                };
              });

              setMyOffers(mappedBids);

              completedFromOffers = mappedBids
                .filter(
                  (off) =>
                    off.status === 'accepted' &&
                    (off.requestStatus === 'completed' || off.requestStatus === 'done')
                )
                .map((off) => ({
                  id: String(off.requestId || off.id),
                  title: off.requestTitle,
                  category: off.category,
                  categoryLabel: off.categoryLabel,
                  description: off.description,
                  address: off.address,
                  lat: off.lat,
                  lng: off.lng,
                  date: off.date,
                  role: 'executor',
                  requesterName: off.clientName,
                  requesterPhone: off.clientPhone,
                  requesterAvatar: off.clientAvatar,
                  helperName: off.helperName,
                  helperPhone: off.helperPhone,
                  price: String(off.offeredPrice || '150'),
                  budgetMin: Number(off.offeredPrice) || off.budgetMin,
                  budgetMax: off.budgetMax,
                  images: off.images,
                  voiceNote: off.voiceNote,
                  voiceTranscription: off.voiceTranscription,
                  rating: off.rating ? String(off.rating) : '5',
                  review: off.review || '',
                  isRated: Boolean(off.isRated),
                  tip: Number(off.tip) || 0,
                  invoiceId: `INV-${String(off.requestId || off.id).slice(-6).toUpperCase()}`,
                  status: 'completed',
                }));
            }

            // Unified Completed Orders ledger: includes orders requested AND missions executed by user!
            const ledgerMap = new Map();
            completedFromRequests.forEach((item) => ledgerMap.set(String(item.id), item));
            completedFromOffers.forEach((item) => {
              if (!ledgerMap.has(String(item.id))) {
                ledgerMap.set(String(item.id), item);
              }
            });
            setCompletedLedger(Array.from(ledgerMap.values()));
          } catch (e) {
            setCompletedLedger(completedFromRequests);
          }
        }
      } catch (err) {
        console.warn('Dashboard fetch error:', err);
      } finally {
        if (isInitial) setLoading(false);
      }
    },
    [t, user?._id, user?.id, user?.phone]
  );

  useEffect(() => {
    if (!isFocused) return undefined;
    let isMounted = true;
    fetchDashboardData(true);

    const unsubscribeRealtime = subscribeRealtimeEvents((evt) => {
      if (!isMounted || !evt) return;
      const kind = evt.data?.kind || evt.type;
      if (kind === 'OFFER_ACCEPTED') {
        const targetOfferId = evt.data?.offerId ? String(evt.data.offerId) : '';
        const targetReqId = evt.data?.requestId || evt.relatedRequestId ? String(evt.data?.requestId || evt.relatedRequestId) : '';
        setMyOffers((prev) =>
          prev.map((off) =>
            (targetOfferId && String(off.id) === targetOfferId) ||
            (targetReqId && String(off.requestId) === targetReqId && off.status === 'pending')
              ? { ...off, status: 'accepted' }
              : off
          )
        );
        fetchDashboardData(false);
        return;
      }
      if (
        kind === 'OFFER_REJECTED' ||
        kind === 'NEW_OFFER' ||
        kind === 'OFFER_RECEIVED' ||
        kind === 'REQUEST_STATUS_CHANGED' ||
        kind === 'TASK_COMPLETED' ||
        kind === 'REQUEST_RATED'
      ) {
        fetchDashboardData(false);
      }
    });

    const interval = setInterval(() => {
      if (isMounted && (typeof document === 'undefined' || !document.hidden)) {
        fetchDashboardData(false);
      }
    }, 6000);
    return () => {
      isMounted = false;
      unsubscribeRealtime();
      clearInterval(interval);
    };
  }, [isFocused, fetchDashboardData]);

  // Derived Executive KPI Metrics
  const kpiStats = useMemo(() => {
    const activeRequestsCount = myRequests.filter(
      (r) => r.status === 'open' || r.status === 'assigned' || r.status === 'in_progress'
    ).length;
    const pendingBidsIncomingCount = myRequests
      .filter((r) => r.status === 'open')
      .reduce((sum, r) => sum + (r.pendingOffersCount || 0), 0);
    const acceptedOffersCount = myOffers.filter((o) => o.status === 'accepted').length;
    return {
      activeRequestsCount,
      pendingBidsIncomingCount,
      myOffersCount: myOffers.length,
      acceptedOffersCount,
      completedCount: completedLedger.length,
    };
  }, [myRequests, myOffers, completedLedger]);

  // Filtered Datasets (prioritize open requests with incoming offers when viewing 'all')
  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = myRequests.filter((req) => {
      // Completed and cancelled requests vanish from default active "My Requests" list
      if (
        requestFilter === 'all' &&
        (req.status === 'completed' ||
          req.status === 'done' ||
          req.status === 'cancelled' ||
          req.status === 'canceled')
      ) {
        return false;
      }
      if (requestFilter === 'open' && req.status !== 'open') return false;
      if (
        requestFilter === 'withOffers' &&
        !(req.status === 'open' && req.offers && req.offers.length > 0)
      ) {
        return false;
      }
      if (
        requestFilter === 'assigned' &&
        req.status !== 'assigned' &&
        req.status !== 'in_progress'
      ) {
        return false;
      }
      if (
        requestFilter === 'completed' &&
        req.status !== 'completed' &&
        req.status !== 'done'
      ) {
        return false;
      }
      if (
        requestFilter === 'cancelled' &&
        req.status !== 'cancelled' &&
        req.status !== 'canceled'
      ) {
        return false;
      }

      if (q) {
        const hay = `${req.title} ${req.categoryLabel} ${req.address} ${req.assignedHelper?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (requestFilter === 'all') {
      return [...list].sort((a, b) => {
        const aPriority = a.status === 'open' && a.pendingOffersCount > 0 ? 2 : a.status === 'assigned' || a.status === 'in_progress' ? 1 : 0;
        const bPriority = b.status === 'open' && b.pendingOffersCount > 0 ? 2 : b.status === 'assigned' || b.status === 'in_progress' ? 1 : 0;
        if (bPriority !== aPriority) return bPriority - aPriority;
        return (b.pendingOffersCount || 0) - (a.pendingOffersCount || 0);
      });
    }
    return list;
  }, [myRequests, requestFilter, searchQuery]);

  const getTravelModeLabel = (mode) => {
    const m = String(mode || '').toLowerCase();
    if (m === 'walking' || m === 'walk') return t('dashboard.modeWalk');
    if (m === 'motorbike' || m === 'motorcycle' || m === 'moto' || m === 'bike') {
      return t('dashboard.modeMoto');
    }
    return t('dashboard.modeCar');
  };

  const getSortedIncomingOffers = (req) => {
    const list = Array.isArray(req?.offers) ? req.offers : [];
    const active = list.filter((o) => o.status !== 'rejected');
    const rejected = list.filter((o) => o.status === 'rejected');

    const sortedActive = [...active].sort((a, b) => {
      if (a.status === 'accepted' && b.status !== 'accepted') return -1;
      if (b.status === 'accepted' && a.status !== 'accepted') return 1;
      if (offerSortMode === 'price') return (a.price || 0) - (b.price || 0);
      if (offerSortMode === 'eta') return (a.etaMinutes || 99) - (b.etaMinutes || 99);
      const aBest = String(req?.bestOfferId) === String(a.id) ? 1 : 0;
      const bBest = String(req?.bestOfferId) === String(b.id) ? 1 : 0;
      if (bBest !== aBest) return bBest - aBest;
      return (a.price || 0) - (b.price || 0);
    });

    return { sortedActive, rejected };
  };

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return myOffers.filter((off) => {
      const isDone = off.requestStatus === 'completed' || off.requestStatus === 'done';
      if (offerFilter === 'all' && isDone) return false;
      if (offerFilter !== 'all' && off.status !== offerFilter) return false;
      if (q) {
        const hay = `${off.requestTitle} ${off.categoryLabel} ${off.address} ${off.clientName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [myOffers, offerFilter, searchQuery]);

  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return completedLedger.filter((ord) => {
      if (ledgerFilter === 'rated' && !ord.isRated) return false;
      if (ledgerFilter === 'unrated' && ord.isRated) return false;
      if (q) {
        const hay = `${ord.title} ${ord.helperName} ${ord.requesterName || ''} ${ord.invoiceId} ${ord.categoryLabel || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [completedLedger, ledgerFilter, searchQuery]);

  // Actions (100% Backend Synced)
  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchDashboardData(false);
    setRefreshing(false);
  }, [fetchDashboardData]);

  const handleAcceptOffer = async (req, offer) => {
    if (busyActionId) return;
    setBusyActionId(offer?.id || req?.id);
    let acceptRes = null;
    try {
      if (offer?.id) {
        acceptRes = await offerService.acceptOffer(offer.id);
      }

      setMyRequests((prev) =>
        prev.map((r) =>
          String(r.id) === String(req.id)
            ? {
                ...r,
                status: 'assigned',
                acceptedOffer: offer.id,
                finalPrice: offer.price,
                assignedHelper: {
                  id: offer.executorId || '',
                  name: offer.helperName,
                  phone: offer.executorPhone || '',
                  avatar: offer.executorAvatar || '',
                  rating: offer.rating || '5.0',
                  price: offer.price,
                },
                offers: (r.offers || []).map((o) => ({
                  ...o,
                  status: String(o.id) === String(offer.id) ? 'accepted' : 'rejected',
                })),
                pendingOffersCount: 0,
              }
            : r
        )
      );

      const resData = acceptRes?.data || acceptRes || {};
      navigation.navigate('ActiveOrder', {
        requestId: req.id,
        serviceName: req.title,
        helperName: offer.helperName,
        peerId: offer.executorId || undefined,
        peerName: offer.helperName,
        peerAvatar: offer.executorAvatar || undefined,
        peerPhone: offer.executorPhone || undefined,
        price: offer.price,
        lat: resData.lat ?? req.lat,
        lng: resData.lng ?? req.lng,
      });
    } catch (err) {
    } finally {
      setBusyActionId(null);
    }
  };

  const handleRejectOffer = async (req, offer) => {
    if (busyActionId) return;
    setBusyActionId(offer?.id);
    try {
      if (offer?.id) await offerService.rejectOffer(offer.id);
      setMyRequests((prev) =>
        prev.map((r) =>
          String(r.id) === String(req.id)
            ? {
                ...r,
                offers: r.offers.map((o) =>
                  String(o.id) === String(offer.id)
                    ? { ...o, status: 'rejected' }
                    : o
                ),
                pendingOffersCount: r.offers.filter(
                  (o) => String(o.id) !== String(offer.id) && o.status === 'pending'
                ).length,
              }
            : r
        )
      );
    } catch (err) {
    } finally {
      setBusyActionId(null);
    }
  };

  const handleCompleteRequest = async (req) => {
    if (busyActionId || !req?.id) return;
    setBusyActionId(`complete-${req.id}`);
    try {
      await requestService.updateStatus(req.id, 'completed');
      await fetchDashboardData(false);
      if (!req.isRated) {
        setSelectedOrderForRating({
          ...req,
          status: 'completed',
          price: String(req.assignedHelper?.price || req.budgetMin || '150'),
          helperName: req.assignedHelper?.name || t('chat.helperRoleLabel'),
        });
        setRatingModalVisible(true);
      }
    } catch (err) {
    } finally {
      setBusyActionId(null);
    }
  };

  const handleOpenCancelModal = (req) => {
    setSelectedReqForCancel(req);
    setCancelModalVisible(true);
  };

  const handleConfirmCancel = async (cancelReason) => {
    if (selectedReqForCancel) {
      setBusyActionId(`cancel-${selectedReqForCancel.id}`);
      try {
        await requestService.updateStatus(selectedReqForCancel.id, 'cancelled', {
          cancelReason,
        });
        setMyRequests((prev) =>
          prev.map((r) =>
            String(r.id) === String(selectedReqForCancel.id)
              ? { ...r, status: 'cancelled' }
              : r
          )
        );
      } catch (err) {
      } finally {
        setBusyActionId(null);
        setCancelModalVisible(false);
        setSelectedReqForCancel(null);
      }
    }
  };

  const handleWithdrawOffer = async (offerId) => {
    if (busyActionId) return;
    setBusyActionId(`withdraw-${offerId}`);
    try {
      await offerService.withdrawOffer(offerId);
      setMyOffers((prev) => prev.filter((o) => String(o.id) !== String(offerId)));
    } catch (e) {
    } finally {
      setBusyActionId(null);
    }
  };

  const handleConfirmRating = async ({ orderId, score, comment, tip = 0 }) => {
    try {
      await requestService.rateRequest(orderId, {
        rating: score,
        review: comment,
        comment,
        tip,
        reviewerId: user?._id || user?.id || '',
        reviewerName: user?.name || '',
      });
      setCompletedLedger((prev) =>
        prev.map((item) =>
          item.id === orderId
            ? {
                ...item,
                rating: String(score),
                review: comment,
                tip,
                isRated: true,
              }
            : item
        )
      );
      setMyRequests((prev) =>
        prev.map((item) =>
          item.id === orderId
            ? { ...item, rating: score, review: comment, tip, isRated: true }
            : item
        )
      );
    } catch (err) {
      console.warn('Rating error:', err);
    } finally {
      setRatingModalVisible(false);
      setSelectedOrderForRating(null);
    }
  };

  const handleReorder = (item) => {
    requireAuth(() => {
      setReorderPrefill({
        category: item.category || 'maintenance',
        title: item.title || '',
        description: item.description || '',
        budgetMin: item.budgetMin || 120,
        budgetMax: item.budgetMax || 250,
      });
      setCreateRequestVisible(true);
    }, 'publish');
  };

  const openDetailsSheet = (item) => {
    setSelectedOrderForDetails({
      id: item.id,
      serviceName: item.title,
      category: item.categoryLabel || item.category,
      status: item.status,
      date: item.date,
      address: item.address,
      lat: item.lat,
      lng: item.lng,
      price: item.budget || item.price,
      budgetMin: item.budgetMin,
      budgetMax: item.budgetMax,
      notes: item.description,
      requesterName: item.requesterName,
      requesterPhone: item.requesterPhone,
      requesterAvatar: item.requesterAvatar,
      helperName: item.assignedHelper?.name || item.helperName,
      helperPhone: item.assignedHelper?.phone || item.helperPhone,
      images: item.images,
      voiceNote: item.voiceNote,
      voiceTranscription: item.voiceTranscription,
      rating: item.rating ? Number(item.rating) : null,
      review: item.review || '',
    });
    setDetailsModalVisible(true);
  };

  const getStatusPresentation = (status) => {
    if (status === 'open') {
      return {
        label: t('dashboard.statusOpen'),
        badgeStyle: styles.statusBadgeOpen,
        textStyle: styles.statusBadgeTextOpen,
      };
    }
    if (status === 'assigned' || status === 'in_progress') {
      return {
        label: t('dashboard.statusAssigned'),
        badgeStyle: styles.statusBadgeAssigned,
        textStyle: styles.statusBadgeTextAssigned,
      };
    }
    if (status === 'completed' || status === 'done') {
      return {
        label: t('dashboard.statusCompleted'),
        badgeStyle: styles.statusBadgeCompleted,
        textStyle: styles.statusBadgeTextCompleted,
      };
    }
    return {
      label: t('dashboard.statusCancelled'),
      badgeStyle: styles.statusBadgeRejected,
      textStyle: styles.statusBadgeTextRejected,
    };
  };

  const activeFilterChips =
    activeTab === 'myRequests'
      ? [
          { id: 'all', label: t('dashboard.filterAll') },
          { id: 'open', label: t('dashboard.filterOpen') },
          { id: 'withOffers', label: t('dashboard.filterWithOffers') },
          { id: 'assigned', label: t('dashboard.filterAssigned') },
          { id: 'completed', label: t('dashboard.filterCompleted') },
          { id: 'cancelled', label: t('dashboard.filterCancelled') },
        ]
      : activeTab === 'myOffers'
      ? [
          { id: 'all', label: t('dashboard.filterAll') },
          { id: 'pending', label: t('dashboard.filterPending') },
          { id: 'accepted', label: t('dashboard.filterAccepted') },
          { id: 'rejected', label: t('dashboard.filterRejected') },
        ]
      : [
          { id: 'all', label: t('dashboard.filterAll') },
          { id: 'unrated', label: t('dashboard.filterUnrated') },
          { id: 'rated', label: t('dashboard.filterRated') },
        ];

  const currentFilterVal =
    activeTab === 'myRequests'
      ? requestFilter
      : activeTab === 'myOffers'
      ? offerFilter
      : ledgerFilter;

  const handleSelectFilterChip = (chipId) => {
    if (activeTab === 'myRequests') setRequestFilter(chipId);
    else if (activeTab === 'myOffers') setOfferFilter(chipId);
    else setLedgerFilter(chipId);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title={t('dashboard.screenTitle')}
        subtitle={t('dashboard.screenSubtitle')}
        showBack={true}
        onBack={() => navigation.navigate('Home')}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleManualRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* 1. Executive KPI Overview Grid */}
        <View
          style={[
            styles.kpiGrid,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dashboard.kpiActive')}
            onPress={() => {
              setActiveTab('myRequests');
              setRequestFilter('open');
            }}
            style={({ pressed }) => [
              styles.kpiCard,
              activeTab === 'myRequests' &&
                requestFilter === 'open' &&
                styles.kpiCardActive,
              pressed && styles.pressedFade,
            ]}
          >
            <Text style={styles.kpiValue}>{kpiStats.activeRequestsCount}</Text>
            <Text style={styles.kpiLabel} numberOfLines={1}>
              {t('dashboard.kpiActive')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dashboard.kpiIncoming')}
            onPress={() => {
              setActiveTab('myRequests');
              setRequestFilter('withOffers');
            }}
            style={({ pressed }) => [
              styles.kpiCard,
              kpiStats.pendingBidsIncomingCount > 0 && styles.kpiCardHighlight,
              activeTab === 'myRequests' &&
                requestFilter === 'withOffers' &&
                styles.kpiCardActive,
              pressed && styles.pressedFade,
            ]}
          >
            <Text
              style={[
                styles.kpiValue,
                kpiStats.pendingBidsIncomingCount > 0 && styles.kpiValuePrimary,
              ]}
            >
              {kpiStats.pendingBidsIncomingCount}
            </Text>
            <Text style={styles.kpiLabel} numberOfLines={1}>
              {t('dashboard.kpiIncoming')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dashboard.kpiMyBids')}
            onPress={() => {
              setActiveTab('myOffers');
              setOfferFilter('all');
            }}
            style={({ pressed }) => [
              styles.kpiCard,
              activeTab === 'myOffers' && styles.kpiCardActive,
              pressed && styles.pressedFade,
            ]}
          >
            <Text style={styles.kpiValue}>{kpiStats.myOffersCount}</Text>
            <Text style={styles.kpiLabel} numberOfLines={1}>
              {t('dashboard.kpiMyBids')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dashboard.kpiCompleted')}
            onPress={() => {
              setActiveTab('ledger');
              setLedgerFilter('all');
            }}
            style={({ pressed }) => [
              styles.kpiCard,
              activeTab === 'ledger' && styles.kpiCardActive,
              pressed && styles.pressedFade,
            ]}
          >
            <Text style={styles.kpiValue}>{kpiStats.completedCount}</Text>
            <Text style={styles.kpiLabel} numberOfLines={1}>
              {t('dashboard.kpiCompleted')}
            </Text>
          </Pressable>
        </View>

        {/* 2. Primary Segmented Tabs with Live Counters */}
        <View
          style={[
            styles.segmentedContainer,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          {[
            {
              id: 'myRequests',
              label: t('dashboard.tabMyRequests'),
              count: myRequests.length,
            },
            {
              id: 'myOffers',
              label: t('dashboard.tabMyOffers'),
              count: myOffers.length,
            },
            {
              id: 'ledger',
              label: t('dashboard.tabActivityLedger'),
              count: completedLedger.length,
            },
          ].map((tabItem) => {
            const selected = activeTab === tabItem.id;
            return (
              <Pressable
                key={tabItem.id}
                accessibilityRole="tab"
                accessibilityLabel={tabItem.label}
                accessibilityState={{ selected }}
                onPress={() => setActiveTab(tabItem.id)}
                style={[
                  styles.segmentButton,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  selected && styles.segmentButtonActive,
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.segmentText,
                    selected && styles.segmentTextActive,
                  ]}
                >
                  {tabItem.label}
                </Text>
                <View
                  style={[
                    styles.tabCountBadge,
                    selected && styles.tabCountBadgeActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tabCountText,
                      selected && styles.tabCountTextActive,
                    ]}
                  >
                    {tabItem.count}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* 3. Search Bar & Quick Action Strip */}
        <View
          style={[
            styles.toolbarRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          <View
            style={[
              styles.searchInputWrap,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Search size={17} color={colors.textMuted} strokeWidth={2.2} />
            <TextInput
              style={[
                styles.searchInput,
                { textAlign: isRTL ? 'right' : 'left' },
              ]}
              placeholder={t('dashboard.searchPlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.trim() ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('actions.clear')}
                onPress={() => setSearchQuery('')}
                style={styles.searchClearBtn}
              >
                <X size={16} color={colors.textMuted} strokeWidth={2.2} />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dashboard.refreshingLabel')}
            onPress={handleManualRefresh}
            disabled={refreshing}
            style={({ pressed }) => [
              styles.refreshSquareBtn,
              pressed && styles.pressedFade,
            ]}
          >
            {refreshing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <RefreshCw size={17} color={colors.primary} strokeWidth={2.2} />
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dashboard.newRequestBtn')}
            onPress={() =>
              requireAuth(() => {
                setReorderPrefill(null);
                setCreateRequestVisible(true);
              }, 'publish')
            }
            style={({ pressed }) => [
              styles.quickNewReqBtn,
              pressed && styles.pressedFade,
            ]}
          >
            <Text style={styles.quickNewReqBtnText}>
              + {t('dashboard.newRequestBtn')}
            </Text>
          </Pressable>
        </View>

        {/* 4. Context Sub-Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.filterChipsScroll,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          {activeFilterChips.map((chip) => {
            const isSelected = currentFilterVal === chip.id;
            return (
              <Pressable
                key={chip.id}
                accessibilityRole="button"
                accessibilityLabel={chip.label}
                accessibilityState={{ selected: isSelected }}
                onPress={() => handleSelectFilterChip(chip.id)}
                style={[
                  styles.filterChip,
                  isSelected && styles.filterChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isSelected && styles.filterChipTextActive,
                  ]}
                >
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Loading Skeletons on Initial Sync */}
        {loading && myRequests.length === 0 ? (
          <View style={styles.tabSection}>
            {[1, 2, 3].map((sk) => (
              <Animated.View
                key={sk}
                style={[styles.skeletonCard, { opacity: skeletonPulseAnim }]}
              >
                <View style={[styles.skeletonRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={styles.skeletonPillSm} />
                  <View style={styles.skeletonPillSm} />
                </View>
                <View style={styles.skeletonLineWide} />
                <View style={styles.skeletonLineMed} />
                <View style={styles.skeletonBox} />
              </Animated.View>
            ))}
          </View>
        ) : null}

        {/* ======================================================
            TAB 1: MY REQUESTS
        ====================================================== */}
        {activeTab === 'myRequests' && !loading ? (
          <View style={styles.tabSection}>
            {filteredRequests.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyTitle}>
                  {searchQuery.trim() || requestFilter !== 'all'
                    ? t('dashboard.emptyFiltered')
                    : t('dashboard.noRequests')}
                </Text>
                {searchQuery.trim() || requestFilter !== 'all' ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setSearchQuery('');
                      setRequestFilter('all');
                    }}
                    style={styles.emptyActionBtn}
                  >
                    <Text style={styles.emptyActionBtnText}>
                      {t('dashboard.resetFilterBtn')}
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      requireAuth(() => {
                        setReorderPrefill(null);
                        setCreateRequestVisible(true);
                      }, 'publish')
                    }
                    style={styles.emptyPrimaryBtn}
                  >
                    <Text style={styles.emptyPrimaryBtnText}>
                      {t('dashboard.newRequestBtn')}
                    </Text>
                  </Pressable>
                )}
              </View>
            ) : (
              filteredRequests.map((req) => {
                const isOpen = req.status === 'open';
                const isAssigned =
                  req.status === 'assigned' || req.status === 'in_progress';
                const isCompleted =
                  req.status === 'completed' || req.status === 'done';
                const hasOffers = req.offers && req.offers.length > 0;
                const isExpanded = expandedOffersReqId === req.id;
                const statusInfo = getStatusPresentation(req.status);

                return (
                  <View key={req.id} style={styles.card}>
                    {/* Card Header: Category + Date + Status */}
                    <View
                      style={[
                        styles.cardTopMetaRow,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <View
                        style={[
                          styles.categoryDateCluster,
                          { flexDirection: isRTL ? 'row-reverse' : 'row' },
                        ]}
                      >
                        <View style={styles.categoryTagPill}>
                          <Text style={styles.categoryTagText}>
                            {req.categoryLabel}
                          </Text>
                        </View>
                        <Text style={styles.dateMetaText}>{req.date}</Text>
                      </View>

                      <View style={[styles.statusBadge, statusInfo.badgeStyle]}>
                        <Text style={[styles.statusBadgeText, statusInfo.textStyle]}>
                          {statusInfo.label}
                        </Text>
                      </View>
                    </View>

                    {/* Title & Address */}
                    <Text
                      style={[
                        styles.cardTitle,
                        { textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {req.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.cardAddress,
                        { textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {req.address}
                    </Text>

                    {/* Budget Summary Strip */}
                    <View
                      style={[
                        styles.metaRow,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <Text style={styles.metaPriceLabel}>
                        {isAssigned || isCompleted
                          ? t('dashboard.agreedPriceLabel')
                          : t('dashboard.budgetLabel')}
                      </Text>
                      <Text style={styles.metaPriceValue}>
                        {isAssigned || isCompleted
                          ? `${req.assignedHelper?.price || req.budgetMin}`
                          : req.budget}{' '}
                        {t('publishRequest.currencyEgp')}
                      </Text>
                    </View>

                    {/* Assigned Provider Active Banner */}
                    {isAssigned && req.assignedHelper ? (
                      <View style={styles.assignedHelperBox}>
                        <View
                          style={[
                            styles.assignedHelperTopRow,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          <View
                            style={[
                              styles.offerHelperWrap,
                              { flexDirection: isRTL ? 'row-reverse' : 'row' },
                            ]}
                          >
                            {req.assignedHelper.avatar ? (
                              <Image
                                source={{ uri: req.assignedHelper.avatar }}
                                style={styles.offerAvatarImg}
                              />
                            ) : (
                              <View style={styles.offerAvatarFallback}>
                                <Text style={styles.offerAvatarInitials}>
                                  {(req.assignedHelper.name || '?').trim().charAt(0).toUpperCase()}
                                </Text>
                              </View>
                            )}
                            <View
                              style={{
                                flex: 1,
                                alignItems: isRTL ? 'flex-end' : 'flex-start',
                              }}
                            >
                              <Text style={styles.assignedHelperLabel}>
                                {t('orderDetails.assignedTech')}
                              </Text>
                              <Text style={styles.assignedHelperName}>
                                {req.assignedHelper.name}
                              </Text>
                            </View>
                          </View>

                          {req.securityPin ? (
                            <View style={styles.pinBadgeBox}>
                              <Text style={styles.pinBadgeText}>
                                {t('dashboard.securityPinLabel')}: {req.securityPin}
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <View
                          style={[
                            styles.assignedQuickActions,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          {req.assignedHelper.phone ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={t('dashboard.callClientBtn')}
                              onPress={() =>
                                Linking.openURL(
                                  `tel:${req.assignedHelper.phone}`
                                ).catch(() => {})
                              }
                              style={styles.callSquareBtn}
                            >
                              <PhoneCall
                                size={17}
                                color={colors.primary}
                                strokeWidth={2.2}
                              />
                            </Pressable>
                          ) : null}

                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('dashboard.trackOnMapBtn')}
                            onPress={() =>
                              navigation.navigate('Map', {
                                selectedRequestId: req.id,
                                targetLocation:
                                  req.lat && req.lng
                                    ? [req.lat, req.lng]
                                    : undefined,
                                autoStartRoute: true,
                              })
                            }
                            style={styles.secondaryOutlineBtn}
                          >
                            <Text style={styles.secondaryOutlineBtnText}>
                              {t('dashboard.trackOnMapBtn')}
                            </Text>
                          </Pressable>

                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('dashboard.openChatOrderBtn')}
                            onPress={() =>
                              navigation.navigate('ActiveOrder', {
                                requestId: req.id,
                                serviceName: req.title,
                                helperName: req.assignedHelper.name,
                                peerId: req.assignedHelper.id || undefined,
                                peerName: req.assignedHelper.name,
                                peerAvatar: req.assignedHelper.avatar || undefined,
                                peerPhone: req.assignedHelper.phone || undefined,
                                price: req.assignedHelper.price,
                              })
                            }
                            style={styles.primarySolidBtn}
                          >
                            <Text style={styles.primarySolidBtnText}>
                              {t('dashboard.openChatOrderBtn')}
                            </Text>
                          </Pressable>
                        </View>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('dashboard.markCompletedBtn')}
                          onPress={() => handleCompleteRequest(req)}
                          disabled={busyActionId === `complete-${req.id}`}
                          style={({ pressed }) => [
                            styles.markCompletedBtn,
                            pressed && styles.pressedFade,
                          ]}
                        >
                          {busyActionId === `complete-${req.id}` ? (
                            <ActivityIndicator size="small" color={colors.status.success} />
                          ) : (
                            <Text style={styles.markCompletedBtnText}>
                              {t('dashboard.markCompletedBtn')}
                            </Text>
                          )}
                        </Pressable>
                      </View>
                    ) : null}

                    {/* Completed Request Rating Pill */}
                    {isCompleted && req.isRated ? (
                      <View style={styles.ratedStripCard}>
                        <View
                          style={[
                            styles.ratedStripTopRow,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          <View style={styles.ratedStarsGroup}>
                            {[1, 2, 3, 4, 5].map((sv) => (
                              <Star
                                key={sv}
                                size={14}
                                color={
                                  sv <= Math.round(Number(req.rating) || 5)
                                    ? colors.status.rating
                                    : colors.borderStrong
                                }
                                fill={
                                  sv <= Math.round(Number(req.rating) || 5)
                                    ? colors.status.rating
                                    : 'transparent'
                                }
                              />
                            ))}
                            <Text style={styles.ratedScoreText}>
                              {Number(req.rating || 5).toFixed(1)}
                            </Text>
                          </View>
                          <View style={styles.ratedPillBadge}>
                            <Text style={styles.ratedPillText}>
                              {t('ratingModal.ratedBadge')}
                            </Text>
                          </View>
                        </View>
                      </View>
                    ) : null}

                    {/* Waiting Hint when open & zero offers yet */}
                    {isOpen && !hasOffers ? (
                      <View style={styles.waitingOffersHintBox}>
                        <Text
                          style={[
                            styles.waitingOffersHintText,
                            { textAlign: isRTL ? 'right' : 'left' },
                          ]}
                        >
                          {t('dashboard.noOffersYetHint')}
                        </Text>
                      </View>
                    ) : null}

                    {/* Received Offers Summary & Accordion Toggle */}
                    {hasOffers ? (() => {
                      const activePending = req.offers.filter((o) => o.status === 'pending');
                      const minOfferPrice =
                        activePending.length > 0
                          ? Math.min(...activePending.map((o) => o.price || 0))
                          : null;
                      const minOfferEta =
                        activePending.length > 0
                          ? Math.min(...activePending.map((o) => o.etaMinutes || 15))
                          : null;

                      return (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('dashboard.viewOffers')}
                          onPress={() =>
                            setExpandedOffersReqId(isExpanded ? null : req.id)
                          }
                          style={[
                            styles.accordionToggle,
                            req.pendingOffersCount > 0 && styles.accordionTogglePending,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          <View
                            style={{
                              flex: 1,
                              alignItems: isRTL ? 'flex-end' : 'flex-start',
                              gap: 2,
                            }}
                          >
                            <Text style={styles.accordionToggleText}>
                              {t('dashboard.incomingOffersSummaryTitle')} ({req.offers.length})
                            </Text>
                            {minOfferPrice !== null ? (
                              <Text style={styles.accordionSummaryMeta}>
                                {t('dashboard.bestPriceStat')}: {minOfferPrice}{' '}
                                {t('publishRequest.currencyEgp')} ·{' '}
                                {t('dashboard.fastestEtaStat')}: {minOfferEta}{' '}
                                {t('order.minutes')}
                              </Text>
                            ) : null}
                          </View>
                          {isExpanded ? (
                            <ChevronUp
                              size={18}
                              color={colors.primaryDark}
                              strokeWidth={2.2}
                            />
                          ) : (
                            <ChevronDown
                              size={18}
                              color={colors.primaryDark}
                              strokeWidth={2.2}
                            />
                          )}
                        </Pressable>
                      );
                    })() : null}

                    {/* Organized Offers Panel Body */}
                    {hasOffers && isExpanded ? (() => {
                      const { sortedActive, rejected } = getSortedIncomingOffers(req);

                      const renderOfferCard = (off) => {
                        const isBestPick =
                          off.status === 'pending' &&
                          req.bestOfferId &&
                          String(req.bestOfferId) === String(off.id);
                        const isLowestPrice =
                          off.status === 'pending' &&
                          req.lowestPriceOfferId &&
                          String(req.lowestPriceOfferId) === String(off.id);
                        const isFastestEta =
                          off.status === 'pending' &&
                          req.fastestEtaOfferId &&
                          String(req.fastestEtaOfferId) === String(off.id);
                        const initials = (off.helperName || '?')
                          .trim()
                          .charAt(0)
                          .toUpperCase();
                        const isBusyOffer = busyActionId === off.id;

                        return (
                          <View
                            key={off.id}
                            style={[
                              styles.offerItem,
                              isBestPick && styles.offerItemBest,
                              off.status === 'rejected' && styles.offerItemRejected,
                            ]}
                          >
                            {/* Tier 1: Smart Tags + Offer Status */}
                            {(isBestPick || isLowestPrice || isFastestEta) ? (
                              <View
                                style={[
                                  styles.offerBadgesRow,
                                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                                ]}
                              >
                                {isBestPick ? (
                                  <View style={styles.bestOfferBadge}>
                                    <Text style={styles.bestOfferBadgeText}>
                                      {t('assistant.bestOfferBadge')}
                                    </Text>
                                  </View>
                                ) : null}
                                {isLowestPrice && !isBestPick ? (
                                  <View style={styles.offerStatTag}>
                                    <Text style={styles.offerStatTagText}>
                                      {t('dashboard.lowestPriceTag')}
                                    </Text>
                                  </View>
                                ) : null}
                                {isFastestEta && !isBestPick ? (
                                  <View style={styles.offerStatTag}>
                                    <Text style={styles.offerStatTagText}>
                                      {t('dashboard.fastestTag')}
                                    </Text>
                                  </View>
                                ) : null}
                              </View>
                            ) : null}

                            {/* Tier 2: Bidder Profile & Offered Price */}
                            <View
                              style={[
                                styles.offerItemHeader,
                                { flexDirection: isRTL ? 'row-reverse' : 'row' },
                              ]}
                            >
                              <View
                                style={[
                                  styles.offerHelperWrap,
                                  {
                                    flexDirection: isRTL ? 'row-reverse' : 'row',
                                  },
                                ]}
                              >
                                {off.executorAvatar ? (
                                  <Image
                                    source={{ uri: off.executorAvatar }}
                                    style={styles.offerAvatarImg}
                                  />
                                ) : (
                                  <View style={styles.offerAvatarFallback}>
                                    <Text style={styles.offerAvatarInitials}>
                                      {initials}
                                    </Text>
                                  </View>
                                )}
                                <View
                                  style={{
                                    flex: 1,
                                    alignItems: isRTL ? 'flex-end' : 'flex-start',
                                    gap: 2,
                                  }}
                                >
                                  <Text style={styles.offerHelperName} numberOfLines={1}>
                                    {off.helperName}
                                  </Text>
                                  <View
                                    style={[
                                      styles.offerBidderStatsRow,
                                      {
                                        flexDirection: isRTL ? 'row-reverse' : 'row',
                                      },
                                    ]}
                                  >
                                    <View
                                      style={[
                                        styles.ratingBadge,
                                        {
                                          flexDirection: isRTL ? 'row-reverse' : 'row',
                                        },
                                      ]}
                                    >
                                      <Star
                                        size={11}
                                        color={colors.status.rating}
                                        fill={colors.status.rating}
                                      />
                                      <Text style={styles.ratingText}>
                                        {off.rating}
                                      </Text>
                                    </View>
                                    <Text style={styles.offerMetaTiny}>
                                      {off.etaMinutes} {t('order.minutes')} · {getTravelModeLabel(off.travelMode)}
                                      {off.completedTasksCount > 0
                                        ? ` · ${off.completedTasksCount} ${t('dashboard.completedTasksShort')}`
                                        : ''}
                                    </Text>
                                  </View>
                                </View>
                              </View>

                              <View style={styles.offerPriceBox}>
                                <Text style={styles.offerPrice}>
                                  {off.price} {t('publishRequest.currencyEgp')}
                                </Text>
                              </View>
                            </View>

                            {off.message ? (
                              <Text
                                style={[
                                  styles.offerMessage,
                                  { textAlign: isRTL ? 'right' : 'left' },
                                ]}
                              >
                                {off.message}
                              </Text>
                            ) : null}

                            {/* Tier 3: Backend-Connected Actions */}
                            {off.status === 'rejected' ? (
                              <View style={styles.offerStatusRejectedRow}>
                                <Text style={styles.offerStatusRejectedText}>
                                  {t('dashboard.offerStatusRejected')}
                                </Text>
                              </View>
                            ) : off.status === 'accepted' ? (
                              <View style={styles.offerStatusAcceptedRow}>
                                <Text style={styles.offerStatusAcceptedText}>
                                  {t('dashboard.offerStatusAccepted')}
                                </Text>
                              </View>
                            ) : (
                              <View
                                style={[
                                  styles.offerDecisionRow,
                                  {
                                    flexDirection: isRTL ? 'row-reverse' : 'row',
                                  },
                                ]}
                              >
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={t('dashboard.acceptOffer')}
                                  onPress={() => handleAcceptOffer(req, off)}
                                  disabled={Boolean(busyActionId)}
                                  style={styles.acceptOfferBtn}
                                >
                                  {isBusyOffer ? (
                                    <ActivityIndicator size="small" color={colors.textInverse} />
                                  ) : (
                                    <Text style={styles.acceptOfferBtnText}>
                                      {t('dashboard.acceptOffer')}
                                    </Text>
                                  )}
                                </Pressable>

                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={t('dashboard.chatWithBidderBtn')}
                                  onPress={() =>
                                    navigation.navigate('ActiveOrder', {
                                      requestId: req.id,
                                      serviceName: req.title,
                                      peerId: off.executorId || undefined,
                                      peerName: off.helperName,
                                      peerAvatar: off.executorAvatar || undefined,
                                      peerPhone: off.executorPhone || undefined,
                                      price: off.price,
                                      focusChat: true,
                                    })
                                  }
                                  style={styles.bidderChatBtn}
                                >
                                  <MessageCircle
                                    size={16}
                                    color={colors.primary}
                                    strokeWidth={2.2}
                                  />
                                  <Text style={styles.bidderChatBtnText}>
                                    {t('dashboard.chatWithBidderBtn')}
                                  </Text>
                                </Pressable>

                                {off.executorPhone ? (
                                  <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={t('dashboard.callClientBtn')}
                                    onPress={() =>
                                      Linking.openURL(`tel:${off.executorPhone}`).catch(
                                        () => {}
                                      )
                                    }
                                    style={styles.callSquareBtn}
                                  >
                                    <PhoneCall
                                      size={16}
                                      color={colors.primary}
                                      strokeWidth={2.2}
                                    />
                                  </Pressable>
                                ) : null}

                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={t('dashboard.rejectOffer')}
                                  onPress={() => handleRejectOffer(req, off)}
                                  disabled={Boolean(busyActionId)}
                                  style={styles.rejectOfferBtn}
                                >
                                  <Text style={styles.rejectOfferBtnText}>
                                    {t('dashboard.rejectOffer')}
                                  </Text>
                                </Pressable>
                              </View>
                            )}
                          </View>
                        );
                      };

                      return (
                        <View style={styles.offersContainer}>
                          {sortedActive.length > 1 ? (
                            <View
                              style={[
                                styles.offerSortRow,
                                { flexDirection: isRTL ? 'row-reverse' : 'row' },
                              ]}
                            >
                              {[
                                { id: 'recommended', label: t('dashboard.sortRecommended') },
                                { id: 'price', label: t('dashboard.sortLowestPrice') },
                                { id: 'eta', label: t('dashboard.sortFastestEta') },
                              ].map((opt) => {
                                const activeSort = offerSortMode === opt.id;
                                return (
                                  <Pressable
                                    key={opt.id}
                                    accessibilityRole="button"
                                    accessibilityLabel={opt.label}
                                    onPress={() => setOfferSortMode(opt.id)}
                                    style={[
                                      styles.offerSortChip,
                                      activeSort && styles.offerSortChipActive,
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.offerSortChipText,
                                        activeSort && styles.offerSortChipTextActive,
                                      ]}
                                    >
                                      {opt.label}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          ) : null}

                          {sortedActive.map(renderOfferCard)}

                          {rejected.length > 0 ? (
                            <View style={styles.declinedGroupWrap}>
                              <Text
                                style={[
                                  styles.declinedGroupLabel,
                                  { textAlign: isRTL ? 'right' : 'left' },
                                ]}
                              >
                                {t('dashboard.declinedOffersDivider')} ({rejected.length})
                              </Text>
                              {rejected.map(renderOfferCard)}
                            </View>
                          ) : null}
                        </View>
                      );
                    })() : null}

                    {/* Bottom Actions Bar */}
                    <View
                      style={[
                        styles.cardFooterActionsRow,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('dashboard.viewFullDetailsBtn')}
                        onPress={() => openDetailsSheet(req)}
                        style={styles.detailsOutlineBtnFlex}
                      >
                        <Text style={styles.detailsOutlineBtnText}>
                          {t('dashboard.viewFullDetailsBtn')}
                        </Text>
                      </Pressable>

                      {isOpen ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('dashboard.cancelRequest')}
                          onPress={() => handleOpenCancelModal(req)}
                          style={styles.cancelRequestBtn}
                        >
                          <Text style={styles.cancelRequestBtnText}>
                            {t('dashboard.cancelRequest')}
                          </Text>
                        </Pressable>
                      ) : isCompleted && !req.isRated ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('ratingModal.rateNowBtn')}
                          onPress={() => {
                            setSelectedOrderForRating(req);
                            setRatingModalVisible(true);
                          }}
                          style={styles.rateBtnHighlightFlex}
                        >
                          <Star
                            size={15}
                            color={colors.status.rating}
                            fill={colors.status.rating}
                          />
                          <Text style={styles.rateBtnHighlightText}>
                            {t('ratingModal.rateNowBtn')}
                          </Text>
                        </Pressable>
                      ) : !isAssigned ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('dashboard.reorderBtn')}
                          onPress={() => handleReorder(req)}
                          style={styles.secondaryOutlineBtn}
                        >
                          <Text style={styles.secondaryOutlineBtnText}>
                            {t('dashboard.reorderBtn')}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        ) : null}

        {/* ======================================================
            TAB 2: MY SUBMITTED OFFERS (PROVIDER VIEW)
        ====================================================== */}
        {activeTab === 'myOffers' && !loading ? (
          <View style={styles.tabSection}>
            {filteredOffers.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyTitle}>
                  {searchQuery.trim() || offerFilter !== 'all'
                    ? t('dashboard.emptyFiltered')
                    : t('dashboard.noOffers')}
                </Text>
                {searchQuery.trim() || offerFilter !== 'all' ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setSearchQuery('');
                      setOfferFilter('all');
                    }}
                    style={styles.emptyActionBtn}
                  >
                    <Text style={styles.emptyActionBtnText}>
                      {t('dashboard.resetFilterBtn')}
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => navigation.navigate('RadarOffers')}
                    style={styles.emptyPrimaryBtn}
                  >
                    <Text style={styles.emptyPrimaryBtnText}>
                      {t('dashboard.browseMarketplaceBtn')}
                    </Text>
                  </Pressable>
                )}
              </View>
            ) : (
              filteredOffers.map((off) => {
                const isAccepted = off.status === 'accepted';
                const isRejected = off.status === 'rejected';
                const openOfferDetails = () => {
                  setSelectedOrderForDetails({
                    id: off.requestId || off.id,
                    serviceName: off.requestTitle,
                    category: off.categoryLabel || off.category,
                    status: isAccepted
                      ? 'in_progress'
                      : isRejected
                      ? 'canceled'
                      : 'open',
                    date: off.date,
                    address: off.address,
                    lat: off.lat,
                    lng: off.lng,
                    price: `${off.offeredPrice} (${off.budgetMin} - ${off.budgetMax})`,
                    budgetMin: Number(off.offeredPrice) || off.budgetMin,
                    budgetMax: off.budgetMax,
                    notes: off.description || t('orderDetails.defaultNotes'),
                    requesterName: off.clientName,
                    requesterPhone: off.clientPhone,
                    requesterAvatar: off.clientAvatar,
                    images: off.images,
                    voiceNote: off.voiceNote,
                    voiceTranscription: off.voiceTranscription,
                    securityPin: off.securityPin,
                  });
                  setDetailsModalVisible(true);
                };

                return (
                  <View
                    key={off.id}
                    style={[
                      styles.card,
                      isAccepted && styles.myOfferCardAccepted,
                      isRejected && styles.myOfferCardRejected,
                    ]}
                  >
                    <View
                      style={[
                        styles.cardTopMetaRow,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <View
                        style={[
                          styles.categoryDateCluster,
                          { flexDirection: isRTL ? 'row-reverse' : 'row' },
                        ]}
                      >
                        <View style={styles.categoryTagPill}>
                          <Text style={styles.categoryTagText}>
                            {off.categoryLabel}
                          </Text>
                        </View>
                        <Text style={styles.dateMetaText}>{off.date}</Text>
                      </View>

                      <View
                        style={[
                          styles.statusBadge,
                          isAccepted
                            ? styles.statusBadgeCompleted
                            : isRejected
                            ? styles.statusBadgeRejected
                            : styles.statusBadgePending,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            isAccepted
                              ? styles.statusBadgeTextCompleted
                              : isRejected
                              ? styles.statusBadgeTextRejected
                              : styles.statusBadgeTextPending,
                          ]}
                        >
                          {isAccepted
                            ? t('dashboard.offerStatusAccepted')
                            : isRejected
                            ? t('dashboard.offerStatusRejected')
                            : t('dashboard.offerStatusPending')}
                        </Text>
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.cardTitle,
                        { textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {off.requestTitle}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.cardAddress,
                        { textAlign: isRTL ? 'right' : 'left' },
                      ]}
                    >
                      {t('dashboard.clientLabel')}: {off.clientName} •{' '}
                      {off.address}
                    </Text>

                    <View
                      style={[
                        styles.metaRow,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <Text style={styles.metaPriceLabel}>
                        {t('makeOfferModal.priceLabel')} • {off.etaMinutes}{' '}
                        {t('order.minutes')}
                      </Text>
                      <Text style={styles.metaPriceValue}>
                        {off.offeredPrice} {t('publishRequest.currencyEgp')}
                      </Text>
                    </View>

                    {isAccepted && (off.requestStatus === 'completed' || off.requestStatus === 'done') ? (
                      <View style={styles.acceptedActionGroup}>
                        <View style={styles.offerAcceptedBanner}>
                          <Text
                            style={[
                              styles.offerAcceptedBannerText,
                              { textAlign: isRTL ? 'right' : 'left' },
                            ]}
                          >
                            {t('dashboard.offerCompletedNotice')}
                          </Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('dashboard.viewCompletedLedgerBtn')}
                          onPress={() => setActiveTab('ledger')}
                          style={styles.startMapRouteBtn}
                        >
                          <Text style={styles.primarySolidBtnText}>
                            {t('dashboard.viewCompletedLedgerBtn')}
                          </Text>
                        </Pressable>
                      </View>
                    ) : isAccepted ? (
                      <View style={styles.acceptedActionGroup}>
                        <View style={styles.offerAcceptedBanner}>
                          <Text
                            style={[
                              styles.offerAcceptedBannerText,
                              { textAlign: isRTL ? 'right' : 'left' },
                            ]}
                          >
                            {t('dashboard.offerAcceptedNotice')}
                          </Text>
                        </View>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('dashboard.startMapRouteBtn')}
                          onPress={() =>
                            navigation.navigate('Map', {
                              selectedRequestId: off.requestId || off.id,
                              targetLocation:
                                off.lat && off.lng
                                  ? [off.lat, off.lng]
                                  : undefined,
                              autoStartRoute: true,
                            })
                          }
                          style={styles.startMapRouteBtn}
                        >
                          <Navigation
                            size={16}
                            color={colors.textInverse}
                            strokeWidth={2.2}
                          />
                          <Text style={styles.primarySolidBtnText}>
                            {t('dashboard.startMapRouteBtn')}
                          </Text>
                        </Pressable>

                        <View
                          style={[
                            styles.acceptedSecondaryRow,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          {off.clientPhone ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={t('dashboard.callClientBtn')}
                              onPress={() =>
                                Linking.openURL(`tel:${off.clientPhone}`).catch(
                                  () => {}
                                )
                              }
                              style={styles.callSquareBtn}
                            >
                              <PhoneCall
                                size={17}
                                color={colors.primary}
                                strokeWidth={2.2}
                              />
                            </Pressable>
                          ) : null}

                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t(
                              'dashboard.viewFullDetailsBtn'
                            )}
                            onPress={openOfferDetails}
                            style={styles.detailsOutlineBtnFlex}
                          >
                            <Text style={styles.detailsOutlineBtnText}>
                              {t('dashboard.viewFullDetailsBtn')}
                            </Text>
                          </Pressable>

                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('dashboard.startMission')}
                            onPress={() =>
                              navigation.navigate('ActiveOrder', {
                                requestId: off.requestId || off.id,
                                serviceName: off.requestTitle,
                                price: off.offeredPrice,
                              })
                            }
                            style={styles.startMissionBtnFlex}
                          >
                            <Text style={styles.primarySolidBtnText}>
                              {t('dashboard.startMission')}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    ) : isRejected ? (
                      <View style={styles.acceptedActionGroup}>
                        <View style={styles.offerRejectedBanner}>
                          <Text
                            style={[
                              styles.offerRejectedBannerText,
                              { textAlign: isRTL ? 'right' : 'left' },
                            ]}
                          >
                            {t('dashboard.offerRejectedNotice')}
                          </Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('dashboard.viewFullDetailsBtn')}
                          onPress={openOfferDetails}
                          style={styles.withdrawBtn}
                        >
                          <Text style={styles.withdrawBtnText}>
                            {t('dashboard.viewFullDetailsBtn')}
                          </Text>
                        </Pressable>
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.acceptedSecondaryRow,
                          { flexDirection: isRTL ? 'row-reverse' : 'row' },
                        ]}
                      >
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('dashboard.viewFullDetailsBtn')}
                          onPress={openOfferDetails}
                          style={styles.detailsOutlineBtnFlex}
                        >
                          <Text style={styles.detailsOutlineBtnText}>
                            {t('dashboard.viewFullDetailsBtn')}
                          </Text>
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('dashboard.withdrawOffer')}
                          onPress={() => handleWithdrawOffer(off.id)}
                          style={[styles.withdrawBtn, { flex: 1 }]}
                        >
                          <Text style={styles.withdrawBtnText}>
                            {t('dashboard.withdrawOffer')}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        ) : null}

        {/* ======================================================
            TAB 3: COMPLETED LEDGER & INVOICES
        ====================================================== */}
        {activeTab === 'ledger' && !loading ? (
          <View style={styles.tabSection}>
            {/* Financial Summary Row */}
            <View
              style={[
                styles.summaryRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>
                  {t('dashboard.totalSpent')}
                </Text>
                <Text style={styles.summaryValue}>
                  {completedLedger
                    .filter((cur) => cur.role !== 'executor')
                    .reduce(
                      (acc, cur) => acc + (Number(cur.price) || 0) + (Number(cur.tip) || 0),
                      0
                    )}{' '}
                  {t('publishRequest.currencyEgp')}
                </Text>
              </View>

              <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>
                  {t('dashboard.totalEarned')}
                </Text>
                <Text style={[styles.summaryValue, styles.summaryValueSuccess]}>
                  {completedLedger
                    .filter((cur) => cur.role === 'executor')
                    .reduce(
                      (acc, cur) => acc + (Number(cur.price) || 0) + (Number(cur.tip) || 0),
                      0
                    )}{' '}
                  {t('publishRequest.currencyEgp')}
                </Text>
              </View>
            </View>

            {filteredLedger.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyTitle}>
                  {searchQuery.trim() || ledgerFilter !== 'all'
                    ? t('dashboard.emptyFiltered')
                    : t('dashboard.noActivity')}
                </Text>
                {searchQuery.trim() || ledgerFilter !== 'all' ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setSearchQuery('');
                      setLedgerFilter('all');
                    }}
                    style={styles.emptyActionBtn}
                  >
                    <Text style={styles.emptyActionBtnText}>
                      {t('dashboard.resetFilterBtn')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              filteredLedger.map((ord) => (
                <View key={ord.id} style={styles.card}>
                  <View
                    style={[
                      styles.cardTopMetaRow,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    ]}
                  >
                    <View
                      style={[
                        styles.categoryDateCluster,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <View style={styles.categoryTagPill}>
                        <Text style={styles.categoryTagText}>
                          {ord.invoiceId}
                        </Text>
                      </View>
                      <View style={styles.roleBadgePill}>
                        <Text style={styles.roleBadgeText}>
                          {ord.role === 'executor'
                            ? t('dashboard.completedAsExecutorBadge')
                            : t('dashboard.completedAsRequesterBadge')}
                        </Text>
                      </View>
                      <Text style={styles.dateMetaText}>{ord.date}</Text>
                    </View>
                    <View style={[styles.statusBadge, styles.statusBadgeCompleted]}>
                      <Text
                        style={[
                          styles.statusBadgeText,
                          styles.statusBadgeTextCompleted,
                        ]}
                      >
                        {t('dashboard.statusCompleted')}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.cardTitle,
                      { textAlign: isRTL ? 'right' : 'left' },
                    ]}
                  >
                    {ord.title}
                  </Text>

                  <View
                    style={[
                      styles.metaRow,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    ]}
                  >
                    <Text style={styles.metaHelperText}>
                      {ord.role === 'executor'
                        ? `${t('dashboard.clientLabel')}: ${ord.requesterName || t('orderDetails.requesterLabel')}`
                        : `${t('order.helperLabel')}: ${ord.helperName}`}
                    </Text>
                    <Text style={styles.metaPriceValue}>
                      {ord.price} {t('publishRequest.currencyEgp')}
                      {ord.tip > 0 ? ` (+${ord.tip})` : ''}
                    </Text>
                  </View>

                  {/* Order Rating Visual Strip (Visible for both Requester & Executor) */}
                  {ord.isRated ? (
                    <View style={styles.ratedStripCard}>
                      <View
                        style={[
                          styles.ratedStripTopRow,
                          { flexDirection: isRTL ? 'row-reverse' : 'row' },
                        ]}
                      >
                        <View style={styles.ratedStarsGroup}>
                          {[1, 2, 3, 4, 5].map((sv) => (
                            <Star
                              key={sv}
                              size={14}
                              color={
                                sv <= Math.round(Number(ord.rating) || 5)
                                  ? colors.status.rating
                                  : colors.borderStrong
                              }
                              fill={
                                sv <= Math.round(Number(ord.rating) || 5)
                                  ? colors.status.rating
                                  : 'transparent'
                              }
                            />
                          ))}
                          <Text style={styles.ratedScoreText}>
                            {Number(ord.rating || 5).toFixed(1)}
                          </Text>
                        </View>

                        <View style={styles.ratedPillBadge}>
                          <Text style={styles.ratedPillText}>
                            {t('ratingModal.ratedBadge')}
                          </Text>
                        </View>
                      </View>

                      {ord.review ? (
                        <Text
                          numberOfLines={3}
                          style={[
                            styles.ratedReviewSnippet,
                            { textAlign: isRTL ? 'right' : 'left' },
                          ]}
                        >
                          {ord.review}
                        </Text>
                      ) : null}

                      {ord.tip > 0 ? (
                        <Text
                          style={[
                            styles.tipSummaryText,
                            { textAlign: isRTL ? 'right' : 'left' },
                          ]}
                        >
                          {t('dashboard.tipBonusPrefix')} {ord.tip} {t('publishRequest.currencyEgp')}
                        </Text>
                      ) : null}
                    </View>
                  ) : ord.role === 'executor' ? (
                    <View style={styles.awaitingRatingPill}>
                      <Text style={styles.awaitingRatingText}>
                        {t('dashboard.awaitingClientRating')}
                      </Text>
                    </View>
                  ) : null}

                  <View
                    style={[
                      styles.ledgerActionsRow,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    ]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('history.viewReceipt')}
                      onPress={() => {
                        setSelectedOrderForInvoice(ord);
                        setInvoiceModalVisible(true);
                      }}
                      style={styles.invoiceBtn}
                    >
                      <Text style={styles.invoiceBtnText}>
                        {t('history.viewReceipt')}
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('dashboard.viewFullDetailsBtn')}
                      onPress={() => openDetailsSheet(ord)}
                      style={styles.detailsOutlineBtnFlex}
                    >
                      <Text style={styles.detailsOutlineBtnText}>
                        {t('dashboard.viewFullDetailsBtn')}
                      </Text>
                    </Pressable>

                    {ord.role !== 'executor' ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          ord.isRated
                            ? t('ratingModal.updateRatingBtn')
                            : t('ratingModal.rateNowBtn')
                        }
                        onPress={() => {
                          setSelectedOrderForRating(ord);
                          setRatingModalVisible(true);
                        }}
                        style={[
                          styles.rateBtn,
                          !ord.isRated && styles.rateBtnHighlight,
                        ]}
                      >
                        <Star
                          size={15}
                          color={colors.status.rating}
                          fill={!ord.isRated ? colors.status.rating : 'transparent'}
                          strokeWidth={2.2}
                        />
                        <Text
                          style={[
                            styles.rateBtnText,
                            !ord.isRated && styles.rateBtnHighlightText,
                          ]}
                        >
                          {ord.isRated
                            ? t('ratingModal.updateRatingBtn')
                            : t('ratingModal.rateNowBtn')}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom Navigation Bar */}
      <BottomTabBar
        activeTab="OrderHistory"
        onSelectTab={(tab) => {
          if (tab === 'Home') navigation.navigate('Home');
          if (tab === 'Map') navigation.navigate('Map');
          if (tab === 'OrderHistory') return;
          if (tab === 'Messages') navigation.navigate('Messages');
          if (tab === 'ActiveOrder') navigation.navigate('ActiveOrder');
          if (tab === 'UserProfile') navigation.navigate('UserProfile');
        }}
        onCenterPress={() =>
          requireAuth(() => {
            setReorderPrefill(null);
            setCreateRequestVisible(true);
          }, 'publish')
        }
      />

      <NavigationMenuModal
        visible={menuModalVisible}
        onClose={() => setMenuModalVisible(false)}
        navigation={navigation}
        onOpenSos={() =>
          navigation.navigate('RequestEmergency', { categoryKey: 'roadside' })
        }
      />

      <CreateRequestModal
        visible={createRequestVisible}
        prefillData={reorderPrefill}
        onClose={() => {
          setCreateRequestVisible(false);
          setReorderPrefill(null);
        }}
        onRequestCreated={() => {
          setCreateRequestVisible(false);
          setReorderPrefill(null);
          fetchDashboardData(false);
        }}
      />

      <CancelRequestModal
        visible={cancelModalVisible}
        onClose={() => setCancelModalVisible(false)}
        onConfirmCancel={handleConfirmCancel}
      />

      <RatingModal
        visible={ratingModalVisible}
        order={selectedOrderForRating}
        onClose={() => setRatingModalVisible(false)}
        onSubmitRating={handleConfirmRating}
      />

      <DigitalInvoiceModal
        visible={invoiceModalVisible}
        order={selectedOrderForInvoice}
        onClose={() => setInvoiceModalVisible(false)}
      />

      <OrderDetailsModal
        visible={detailsModalVisible}
        order={selectedOrderForDetails}
        onClose={() => setDetailsModalVisible(false)}
        navigation={navigation}
        onTrackOnMap={(ord) => {
          setDetailsModalVisible(false);
          navigation.navigate('Map', {
            selectedRequestId: ord?.id,
            targetLocation:
              ord?.lat && ord?.lng ? [ord.lat, ord.lng] : undefined,
          });
        }}
        onOpenChat={(ord) => {
          setDetailsModalVisible(false);
          navigation.navigate('ActiveOrder', {
            requestId: ord?.id,
            serviceName: ord?.serviceName,
          });
        }}
      />
    </SafeAreaView>
  );
};

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      paddingHorizontal: spacing.gutter,
      paddingTop: spacing.md,
      paddingBottom: spacing.xxxl,
      gap: spacing.md,
    },
    kpiGrid: {
      gap: spacing.xs,
    },
    kpiCard: {
      flex: 1,
      minHeight: 68,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    kpiCardHighlight: {
      backgroundColor: colors.primaryBg,
      borderColor: colors.primaryBorder,
    },
    kpiCardActive: {
      borderColor: colors.primary,
      borderWidth: 1.5,
    },
    kpiValue: {
      ...typography.h2,
      color: colors.textPrimary,
      fontWeight: '800',
    },
    kpiValuePrimary: {
      color: colors.primary,
    },
    kpiLabel: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '600',
      textAlign: 'center',
    },
    segmentedContainer: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 4,
      gap: 4,
    },
    segmentButton: {
      flex: 1,
      minHeight: spacing.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
      paddingHorizontal: spacing.xs,
      gap: 5,
    },
    segmentButtonActive: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    segmentText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
      flexShrink: 1,
    },
    segmentTextActive: {
      color: colors.primaryDark,
      fontWeight: '800',
    },
    tabCountBadge: {
      minWidth: 20,
      height: 20,
      borderRadius: radius.full,
      backgroundColor: colors.border,
      paddingHorizontal: 5,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabCountBadgeActive: {
      backgroundColor: colors.primaryBg,
    },
    tabCountText: {
      ...typography.caption,
      fontSize: 10.5,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    tabCountTextActive: {
      color: colors.primaryDark,
      fontWeight: '800',
    },
    toolbarRow: {
      alignItems: 'center',
      gap: spacing.sm,
    },
    searchInputWrap: {
      flex: 1,
      minHeight: spacing.minTouchTarget,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      alignItems: 'center',
      gap: spacing.xs,
    },
    searchInput: {
      flex: 1,
      ...typography.bodyMedium,
      color: colors.textPrimary,
      minHeight: spacing.minTouchTarget,
    },
    searchClearBtn: {
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickNewReqBtn: {
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickNewReqBtnText: {
      ...typography.caption,
      color: colors.textInverse,
      fontWeight: '800',
    },
    filterChipsScroll: {
      gap: spacing.xs,
      paddingVertical: 2,
    },
    filterChip: {
      minHeight: 40,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterChipActive: {
      backgroundColor: colors.primaryBg,
      borderColor: colors.primary,
    },
    filterChipText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    filterChipTextActive: {
      color: colors.primaryDark,
      fontWeight: '800',
    },
    loadingCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xxl,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    loadingText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    tabSection: {
      gap: spacing.md,
    },
    emptyContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xxl,
      paddingHorizontal: spacing.lg,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      gap: spacing.md,
    },
    emptyTitle: {
      ...typography.bodyMedium,
      color: colors.textSecondary,
      fontWeight: '600',
      textAlign: 'center',
    },
    emptyActionBtn: {
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.xl,
      borderRadius: radius.md,
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyActionBtnText: {
      ...typography.button,
      color: colors.primaryDark,
      fontWeight: '700',
    },
    emptyPrimaryBtn: {
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.xl,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyPrimaryBtnText: {
      ...typography.button,
      color: colors.textInverse,
      fontWeight: '700',
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: spacing.cardPadding,
      borderWidth: 1,
      borderColor: colors.border,
      gap: spacing.sm,
    },
    cardTopMetaRow: {
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.xs,
      flexWrap: 'wrap',
    },
    categoryDateCluster: {
      alignItems: 'center',
      gap: spacing.xs,
    },
    categoryTagPill: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
    },
    categoryTagText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    dateMetaText: {
      ...typography.caption,
      fontSize: 11.5,
      color: colors.textMuted,
    },
    cardTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      fontWeight: '700',
    },
    cardAddress: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    statusBadge: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: radius.full,
      borderWidth: 1,
    },
    statusBadgeOpen: {
      backgroundColor: colors.primaryBg,
      borderColor: colors.primaryBorder,
    },
    statusBadgeAssigned: {
      backgroundColor: colors.status.infoBg,
      borderColor: colors.status.infoBorder,
    },
    statusBadgeCompleted: {
      backgroundColor: colors.status.successBg,
      borderColor: colors.status.successBorder,
    },
    statusBadgePending: {
      backgroundColor: colors.status.ratingBg,
      borderColor: colors.status.ratingBorder,
    },
    statusBadgeRejected: {
      backgroundColor: colors.status.emergencyBg,
      borderColor: colors.status.emergencyBorder,
    },
    statusBadgeText: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '800',
    },
    statusBadgeTextOpen: {
      color: colors.primaryDark,
    },
    statusBadgeTextAssigned: {
      color: colors.status.info,
    },
    statusBadgeTextCompleted: {
      color: colors.status.success,
    },
    statusBadgeTextPending: {
      color: colors.textPrimary,
    },
    statusBadgeTextRejected: {
      color: colors.status.emergency,
    },
    metaRow: {
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: colors.surfaceSubtle,
    },
    metaPriceLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    metaPriceValue: {
      ...typography.bodyMedium,
      color: colors.primaryDark,
      fontWeight: '800',
    },
    metaHelperText: {
      ...typography.caption,
      color: colors.textPrimary,
      fontWeight: '700',
    },
    assignedHelperBox: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      padding: spacing.md,
      gap: spacing.sm,
    },
    assignedHelperTopRow: {
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    assignedHelperLabel: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textMuted,
    },
    assignedHelperName: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
      fontWeight: '700',
    },
    assignedQuickActions: {
      alignItems: 'center',
      gap: spacing.xs,
    },
    accordionToggle: {
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      minHeight: spacing.minTouchTarget,
    },
    accordionToggleText: {
      ...typography.caption,
      color: colors.primaryDark,
      fontWeight: '800',
    },
    offersContainer: {
      gap: spacing.sm,
    },
    offerItem: {
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      gap: spacing.xs,
    },
    offerItemBest: {
      borderColor: colors.status.successBorder,
      backgroundColor: colors.status.successBg,
    },
    bestOfferBadge: {
      backgroundColor: colors.surface,
      borderRadius: radius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderWidth: 1,
      borderColor: colors.status.successBorder,
    },
    bestOfferBadgeText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.status.success,
      fontWeight: '800',
    },
    offerItemHeader: {
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    offerHelperWrap: {
      flex: 1,
      alignItems: 'center',
      gap: spacing.sm,
    },
    offerAvatarImg: {
      width: 40,
      height: 40,
      borderRadius: radius.full,
      backgroundColor: colors.border,
    },
    offerAvatarFallback: {
      width: 40,
      height: 40,
      borderRadius: radius.full,
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    offerAvatarInitials: {
      ...typography.bodyMedium,
      color: colors.primaryDark,
      fontWeight: '800',
    },
    offerHelperName: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
      fontWeight: '700',
    },
    ratingBadge: {
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.status.ratingBg,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: radius.xs,
    },
    ratingText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textPrimary,
      fontWeight: '700',
    },
    offerPrice: {
      ...typography.h3,
      color: colors.primaryDark,
      fontWeight: '800',
    },
    offerMessage: {
      ...typography.caption,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    offerDecisionRow: {
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: spacing.xs,
      flexWrap: 'wrap',
    },
    acceptOfferBtn: {
      flex: 1,
      minWidth: 112,
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    acceptOfferBtnText: {
      ...typography.button,
      color: colors.textInverse,
      fontWeight: '800',
    },
    rejectOfferBtn: {
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.status.emergencyBg,
      borderWidth: 1,
      borderColor: colors.status.emergencyBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rejectOfferBtnText: {
      ...typography.caption,
      color: colors.status.emergency,
      fontWeight: '800',
    },
    offerStatusAcceptedRow: {
      paddingVertical: 6,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.sm,
      backgroundColor: colors.status.successBg,
      borderWidth: 1,
      borderColor: colors.status.successBorder,
      alignSelf: 'flex-start',
    },
    offerStatusAcceptedText: {
      ...typography.caption,
      color: colors.status.success,
      fontWeight: '700',
    },
    offerStatusRejectedRow: {
      paddingVertical: 6,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.sm,
      backgroundColor: colors.status.emergencyBg,
      borderWidth: 1,
      borderColor: colors.status.emergencyBorder,
      alignSelf: 'flex-start',
    },
    offerStatusRejectedText: {
      ...typography.caption,
      color: colors.status.emergency,
      fontWeight: '700',
    },
    cardFooterActionsRow: {
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: 2,
    },
    detailsOutlineBtnFlex: {
      flex: 1,
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    detailsOutlineBtnText: {
      ...typography.caption,
      color: colors.textPrimary,
      fontWeight: '700',
    },
    secondaryOutlineBtn: {
      flex: 1,
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryOutlineBtnText: {
      ...typography.caption,
      color: colors.primaryDark,
      fontWeight: '700',
    },
    primarySolidBtn: {
      flex: 1.3,
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primarySolidBtnText: {
      ...typography.button,
      fontSize: 13.5,
      color: colors.textInverse,
      fontWeight: '800',
    },
    cancelRequestBtn: {
      flex: 1,
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.status.emergencyBg,
      borderWidth: 1,
      borderColor: colors.status.emergencyBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelRequestBtnText: {
      ...typography.caption,
      color: colors.status.emergency,
      fontWeight: '800',
    },
    callSquareBtn: {
      width: spacing.minTouchTarget,
      height: spacing.minTouchTarget,
      borderRadius: radius.md,
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    myOfferCardAccepted: {
      borderColor: colors.status.successBorder,
    },
    myOfferCardRejected: {
      borderColor: colors.status.emergencyBorder,
    },
    acceptedActionGroup: {
      gap: spacing.xs,
    },
    offerAcceptedBanner: {
      backgroundColor: colors.status.successBg,
      borderWidth: 1,
      borderColor: colors.status.successBorder,
      borderRadius: radius.md,
      padding: spacing.sm,
    },
    offerAcceptedBannerText: {
      ...typography.caption,
      color: colors.status.success,
      fontWeight: '700',
      lineHeight: 18,
    },
    offerRejectedBanner: {
      backgroundColor: colors.status.emergencyBg,
      borderWidth: 1,
      borderColor: colors.status.emergencyBorder,
      borderRadius: radius.md,
      padding: spacing.sm,
    },
    offerRejectedBannerText: {
      ...typography.caption,
      color: colors.status.emergency,
      fontWeight: '700',
      lineHeight: 18,
    },
    startMapRouteBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      minHeight: spacing.minTouchTarget,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
    },
    acceptedSecondaryRow: {
      alignItems: 'center',
      gap: spacing.sm,
    },
    startMissionBtnFlex: {
      flex: 1,
      minHeight: spacing.minTouchTarget,
      borderRadius: radius.md,
      backgroundColor: colors.status.success,
      alignItems: 'center',
      justifyContent: 'center',
    },
    withdrawBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: spacing.minTouchTarget,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    withdrawBtnText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    summaryRow: {
      gap: spacing.sm,
    },
    summaryCard: {
      flex: 1,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 4,
      alignItems: 'center',
    },
    summaryLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    summaryValue: {
      ...typography.h2,
      color: colors.textPrimary,
      fontWeight: '800',
    },
    summaryValueSuccess: {
      color: colors.status.success,
    },
    ledgerActionsRow: {
      gap: spacing.xs,
      marginTop: spacing.xs,
      flexWrap: 'wrap',
    },
    invoiceBtn: {
      flex: 1,
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    invoiceBtnText: {
      ...typography.caption,
      color: colors.textPrimary,
      fontWeight: '700',
    },
    rateBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
    },
    rateBtnHighlight: {
      backgroundColor: colors.status.ratingBg,
      borderColor: colors.status.ratingBorder,
    },
    rateBtnHighlightFlex: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.status.ratingBg,
      borderWidth: 1,
      borderColor: colors.status.ratingBorder,
    },
    rateBtnText: {
      ...typography.caption,
      color: colors.primaryDark,
      fontWeight: '800',
    },
    rateBtnHighlightText: {
      ...typography.caption,
      color: colors.textPrimary,
      fontWeight: '800',
    },
    ratedStripCard: {
      backgroundColor: colors.status.ratingBg,
      borderWidth: 1,
      borderColor: colors.status.ratingBorder,
      borderRadius: radius.md,
      padding: spacing.sm,
      gap: 4,
    },
    ratedStripTopRow: {
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    ratedStarsGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    ratedScoreText: {
      ...typography.caption,
      color: colors.textPrimary,
      fontWeight: '800',
      marginStart: 4,
    },
    ratedPillBadge: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.status.successBorder,
      borderRadius: radius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    ratedPillText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.status.success,
      fontWeight: '700',
    },
    ratedReviewSnippet: {
      ...typography.caption,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    refreshSquareBtn: {
      width: spacing.minTouchTarget,
      height: spacing.minTouchTarget,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    skeletonCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.sm,
    },
    skeletonRow: {
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    skeletonPillSm: {
      width: 78,
      height: 20,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceSubtle,
    },
    skeletonLineWide: {
      width: '72%',
      height: 18,
      borderRadius: radius.sm,
      backgroundColor: colors.surfaceSubtle,
    },
    skeletonLineMed: {
      width: '48%',
      height: 13,
      borderRadius: radius.sm,
      backgroundColor: colors.surfaceSubtle,
    },
    skeletonBox: {
      width: '100%',
      height: 44,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceSubtle,
    },
    pinBadgeBox: {
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
    },
    pinBadgeText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.primaryDark,
      fontWeight: '800',
    },
    markCompletedBtn: {
      minHeight: spacing.minTouchTarget,
      borderRadius: radius.md,
      backgroundColor: colors.status.successBg,
      borderWidth: 1,
      borderColor: colors.status.successBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    markCompletedBtnText: {
      ...typography.button,
      fontSize: 13.5,
      color: colors.status.success,
      fontWeight: '800',
    },
    waitingOffersHintBox: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    waitingOffersHintText: {
      ...typography.caption,
      color: colors.textMuted,
    },
    accordionTogglePending: {
      paddingVertical: spacing.sm,
    },
    accordionSummaryMeta: {
      ...typography.caption,
      fontSize: 11.5,
      color: colors.textSecondary,
    },
    offerSortRow: {
      gap: spacing.xs,
      alignItems: 'center',
    },
    offerSortChip: {
      flex: 1,
      minHeight: 34,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    offerSortChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    offerSortChipText: {
      ...typography.caption,
      fontSize: 11.5,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    offerSortChipTextActive: {
      color: colors.textInverse,
      fontWeight: '800',
    },
    offerBadgesRow: {
      gap: spacing.xs,
      flexWrap: 'wrap',
    },
    offerStatTag: {
      backgroundColor: colors.primaryBg,
      borderRadius: radius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
    },
    offerStatTagText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.primaryDark,
      fontWeight: '700',
    },
    offerBidderStatsRow: {
      alignItems: 'center',
      gap: spacing.xs,
      flexWrap: 'wrap',
    },
    offerMetaTiny: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
    },
    offerPriceBox: {
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
    offerItemRejected: {
      opacity: 0.72,
    },
    bidderChatBtn: {
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
    },
    bidderChatBtnText: {
      ...typography.caption,
      color: colors.primaryDark,
      fontWeight: '800',
    },
    declinedGroupWrap: {
      marginTop: spacing.xs,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: spacing.xs,
    },
    declinedGroupLabel: {
      ...typography.caption,
      fontSize: 11.5,
      color: colors.textMuted,
      fontWeight: '700',
    },
    roleBadgePill: {
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      borderRadius: radius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    roleBadgeText: {
      ...typography.caption,
      fontSize: 10.5,
      color: colors.primaryDark,
      fontWeight: '800',
    },
    tipSummaryText: {
      ...typography.caption,
      fontSize: 11.5,
      color: colors.status.success,
      fontWeight: '800',
      marginTop: 2,
    },
    awaitingRatingPill: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      alignSelf: 'flex-start',
    },
    awaitingRatingText: {
      ...typography.caption,
      fontSize: 11.5,
      color: colors.textMuted,
      fontWeight: '700',
    },
    pressedFade: {
      opacity: 0.78,
    },
  });
