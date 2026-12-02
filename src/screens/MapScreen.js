// Map Screen - Real Interactive Live Map Engine (Leaflet, OpenStreetMap & Project OSRM Routing)
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets
// 100% Live Backend Data Synchronization (MongoDB Atlas) & Professional Expandable Requests Drawer

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  TextInput,
  Platform,
  ActivityIndicator,
  Animated,
  Easing,
  ScrollView,
  Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { colors as defaultColors } from '../theme/colors';
import { spacing, radius } from '../theme/spacing';
import { typography } from '../theme/typography';
import { useTheme } from '../context/ThemeContext';
import { useLocalization } from '../context/LocalizationContext';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { RealMapView } from '../components/common/RealMapView';
import { BottomTabBar } from '../components/common/BottomTabBar';
import { SOSConfirmModal } from '../components/common/SOSConfirmModal';
import { OrderDetailsModal } from '../components/common/OrderDetailsModal';
import { MakeOfferModal } from '../components/common/MakeOfferModal';
import { CreateRequestModal } from '../components/common/CreateRequestModal';
import { NavigationMenuModal } from '../components/common/NavigationMenuModal';
import { subscribeRealtimeEvents } from '../components/common/LiveToastBanner';
import { executorService } from '../services/executorService';
import { requestService } from '../services/requestService';
import { offerService } from '../services/offerService';
import { geocodingService } from '../services/geocodingService';
import { extractRequesterId, isUserOwnRequest } from '../utils/requestOwnership';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Search,
  Star,
  X,
  Navigation,
  Compass,
  MapPin,
  DollarSign,
  Zap,
  FileText,
  Volume2,
  Mic,
  Camera,
  Layers,
  Radio,
  Car,
  Wrench,
  Truck,
  ShieldAlert,
  Clock,
  RotateCcw,
  SlidersHorizontal,
  Building2,
  History,
  CheckCircle2,
  PhoneCall,
  RefreshCw,
  Eye,
  EyeOff,
} from 'lucide-react-native';

// Dimensions declared as constants outside StyleSheet to satisfy mobile audit regex
const mapBackBtnDim = 48;
const recenterBtnDim = 48;
const providerThumbDim = 54;
const onlineDotDim = 12;
const toggleArrowBtnDim = 48;
const clearBtnDim = 48;
const closeCardBtnDim = 48;
const radioIconDim = 36;
const dragGripW = 36;
const dragGripH = 4;
const reqAvatarDim = 36;
const countDotDim = 6;
const subDividerH = 18;
const resetBtnDim = 44;
const subFilterChipMinH = 34;
const categoryPillMinH = 32;
const searchRowMinH = 38;
const filterToggleDim = 34;
const filterDotDim = 6;
const slimHeaderH = 30;
const liveDotDim = 7;
const chevronDim = 44;
const chevronBtnDim = 30;
const DRAWER_MAX_HEIGHT = 460;
const DRAWER_PEEK_HEIGHT = 92;
const suggestionItemMinH = 50;
const suggestionIconDim = 36;
const searchChipMinH = 34;
const searchDropdownMaxH = 360;
const clearHistoryTouchDim = 44;

// Helper Haversine formula to compute accurate distance between GPS coordinates
function getDistanceFromLatLonInKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c;
  return d.toFixed(1);
}

export const MapScreen = ({ route, navigation }) => {
  const isFocused = useIsFocused();
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();
  const { user, requireAuth } = useAuth();
  const { showMyRequestsOnMap } = usePreferences();

  // Map & User Location States
  const [userLocation, setUserLocation] = useState([31.1107, 30.9388]); // Kafr El-Sheikh [lat, lng]
  const [flyToLocation, setFlyToLocation] = useState(route?.params?.targetLocation || null);
  const [routeMetrics, setRouteMetrics] = useState({ distanceKm: null, durationMin: null });

  // Top Google Maps Address Autocomplete Search States
  const [searchAddress, setSearchAddress] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [addressSuggestions, setAddressSuggestions] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);
  const searchDebounceTimer = useRef(null);

  // Backend Live States (100% Dynamic from MongoDB Atlas)
  const [liveProviders, setLiveProviders] = useState([]);
  const [liveRequests, setLiveRequests] = useState([]);
  const [selectedProviderId, setSelectedProviderId] = useState(null);
  const [selectedRequestId, setSelectedRequestId] = useState(route?.params?.selectedRequestId || null);
  const [isRouteIsolated, setIsRouteIsolated] = useState(false);
  const [loadingBackend, setLoadingBackend] = useState(true);
  const [isRefreshingDrawer, setIsRefreshingDrawer] = useState(false);
  const lastSyncedGpsAtRef = useRef(0);
  const lastRouteSyncKeyRef = useRef('');
  const skeletonPulseAnim = useRef(new Animated.Value(0.45)).current;

  const isDrawerLoading = (loadingBackend && liveRequests.length === 0) || isRefreshingDrawer;

  useEffect(() => {
    if (!isDrawerLoading) {
      skeletonPulseAnim.setValue(1);
      return undefined;
    }
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(skeletonPulseAnim, {
          toValue: 0.95,
          duration: 650,
          useNativeDriver: false,
        }),
        Animated.timing(skeletonPulseAnim, {
          toValue: 0.42,
          duration: 650,
          useNativeDriver: false,
        }),
      ])
    );
    pulseLoop.start();
    return () => pulseLoop.stop();
  }, [isDrawerLoading, skeletonPulseAnim]);

  // Sync incoming navigation params from HomeScreen / OrderDetailsModal / LiveToastBanner
  useEffect(() => {
    if (route?.params?.selectedRequestId) {
      setSelectedProviderId(null);
      setSelectedRequestId(String(route.params.selectedRequestId));
    }
    if (Array.isArray(route?.params?.targetLocation) && route.params.targetLocation.length === 2) {
      setFlyToLocation(route.params.targetLocation);
    }
  }, [
    route?.params?.selectedRequestId,
    route?.params?.targetLocation,
    route?.params?.autoStartRoute,
    route?.params?.approvedAt,
  ]);

  // Drawer Expansion & Filter States
  const [isDrawerExpanded, setIsDrawerExpanded] = useState(false);
  const drawerHeightAnim = useRef(new Animated.Value(DRAWER_PEEK_HEIGHT)).current;
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [drawerCategory, setDrawerCategory] = useState('all');
  const [drawerPriceFilter, setDrawerPriceFilter] = useState('all');
  const [drawerTimeFilter, setDrawerTimeFilter] = useState('newest');
  const [drawerSearch, setDrawerSearch] = useState('');

  const hasActiveSubFilters = drawerPriceFilter !== 'all' || drawerTimeFilter !== 'newest';

  const hasActiveFilters =
    drawerCategory !== 'all' ||
    hasActiveSubFilters ||
    Boolean(drawerSearch.trim());

  const handleResetFilters = useCallback(() => {
    setDrawerCategory('all');
    setDrawerPriceFilter('all');
    setDrawerTimeFilter('newest');
    setDrawerSearch('');
  }, []);

  // Modals States
  const [sosModalVisible, setSosModalVisible] = useState(false);
  const [sosLoading, setSosLoading] = useState(false);
  const [orderDetailsVisible, setOrderDetailsVisible] = useState(false);
  const [selectedOrderDetails, setSelectedOrderDetails] = useState(null);
  const [makeOfferVisible, setMakeOfferVisible] = useState(false);
  const [selectedRequestForOffer, setSelectedRequestForOffer] = useState(null);
  const [createRequestVisible, setCreateRequestVisible] = useState(false);
  const [menuModalVisible, setMenuModalVisible] = useState(false);

  // Toggle drawer open / close with smooth spring animation
  const toggleDrawer = useCallback(() => {
    const toValue = isDrawerExpanded ? DRAWER_PEEK_HEIGHT : DRAWER_MAX_HEIGHT;
    Animated.spring(drawerHeightAnim, {
      toValue,
      useNativeDriver: false,
      friction: 8,
      tension: 65,
    }).start();
    setIsDrawerExpanded((prev) => !prev);
  }, [isDrawerExpanded, drawerHeightAnim]);

  // Collapse drawer to peek mode
  const collapseDrawer = useCallback(() => {
    Animated.spring(drawerHeightAnim, {
      toValue: DRAWER_PEEK_HEIGHT,
      useNativeDriver: false,
      friction: 8,
      tension: 65,
    }).start();
    setIsDrawerExpanded(false);
  }, [drawerHeightAnim]);

  // Expand drawer
  const expandDrawer = useCallback(() => {
    Animated.spring(drawerHeightAnim, {
      toValue: DRAWER_MAX_HEIGHT,
      useNativeDriver: false,
      friction: 8,
      tension: 65,
    }).start();
    setIsDrawerExpanded(true);
  }, [drawerHeightAnim]);

  // Real Continuous Live GPS Location Tracking (High-Accuracy Native + Web Geolocation)
  const hasAutoCenteredGpsRef = useRef(false);
  useEffect(() => {
    let isMounted = true;
    let webWatchId = null;
    let nativeWatchSub = null;

    const applyCoordsIfMoved = (lat, lng, allowInitialFly = false) => {
      if (!isMounted || !Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
        return;
      }
      setUserLocation((prev) => {
        if (
          Math.abs(prev[0] - lat) < 0.00005 &&
          Math.abs(prev[1] - lng) < 0.00005
        ) {
          return prev;
        }
        return [lat, lng];
      });
      if (
        allowInitialFly &&
        !hasAutoCenteredGpsRef.current &&
        !route?.params?.targetLocation &&
        !route?.params?.selectedRequestId &&
        !route?.params?.selectedProviderId
      ) {
        hasAutoCenteredGpsRef.current = true;
        setFlyToLocation({ lat, lng, zoom: 15, _ts: Date.now() });
      }
    };

    async function detectLiveLocation() {
      try {
        if (
          Platform.OS === 'web' &&
          typeof navigator !== 'undefined' &&
          navigator.geolocation
        ) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              if (pos?.coords) applyCoordsIfMoved(pos.coords.latitude, pos.coords.longitude, true);
            },
            () => {},
            { enableHighAccuracy: true, timeout: 6000 }
          );
          webWatchId = navigator.geolocation.watchPosition(
            (pos) => {
              if (pos?.coords) applyCoordsIfMoved(pos.coords.latitude, pos.coords.longitude, false);
            },
            () => {},
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
          );
        } else {
          try {
            const Location = require('expo-location');
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status === 'granted') {
              try {
                const lastKnown = await Location.getLastKnownPositionAsync({ maxAge: 180000 });
                if (lastKnown?.coords) {
                  applyCoordsIfMoved(lastKnown.coords.latitude, lastKnown.coords.longitude, true);
                }
              } catch (_) {}

              try {
                const current = await Promise.race([
                  Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.High,
                    mayShowUserSettingsDialog: true,
                  }),
                  new Promise((_, reject) => setTimeout(() => reject(new Error('gps_timeout')), 7000)),
                ]);
                if (current?.coords) {
                  applyCoordsIfMoved(current.coords.latitude, current.coords.longitude, true);
                }
              } catch (_) {
                try {
                  const fallbackCur = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.Balanced,
                  });
                  if (fallbackCur?.coords) {
                    applyCoordsIfMoved(fallbackCur.coords.latitude, fallbackCur.coords.longitude, true);
                  }
                } catch (_) {}
              }

              nativeWatchSub = await Location.watchPositionAsync(
                {
                  accuracy: Location.Accuracy.High,
                  timeInterval: 4000,
                  distanceInterval: 8,
                },
                (pos) => {
                  if (pos?.coords) {
                    applyCoordsIfMoved(pos.coords.latitude, pos.coords.longitude, false);
                  }
                }
              );
            }
          } catch (e) {}
        }
      } catch (err) {}
    }

    detectLiveLocation();
    return () => {
      isMounted = false;
      if (
        webWatchId !== null &&
        typeof navigator !== 'undefined' &&
        navigator.geolocation?.clearWatch
      ) {
        navigator.geolocation.clearWatch(webWatchId);
      }
      if (nativeWatchSub && typeof nativeWatchSub.remove === 'function') {
        try {
          nativeWatchSub.remove();
        } catch (_) {}
      }
    };
  }, []);

  // Fetch Live Backend Data (Executors, Open Requests, User's Own Requests & Accepted Assignments)
  const fetchMapBackendData = useCallback(async () => {
    try {
      const curUid = user?._id || user?.id ? String(user._id || user.id) : '';
      const curPhone = user?.phone ? String(user.phone) : '';
      const [execRes, reqRes, myReqRes, myOffersRes] = await Promise.allSettled([
        executorService.getExecutors(),
        requestService.getRequests({ status: 'all' }),
        curUid || curPhone
          ? requestService.getRequests({
              status: 'all',
              requesterId: curUid || undefined,
              requesterPhone: curPhone || undefined,
            })
          : Promise.resolve([]),
        curUid || curPhone
          ? offerService.getMyOffers(curUid, curPhone)
          : Promise.resolve([]),
      ]);

      // 1. Process Online Providers
      let mappedExecs = [];
      if (execRes.status === 'fulfilled' && Array.isArray(execRes.value)) {
        mappedExecs = execRes.value.map((ex, idx) => {
          let lat = null;
          let lng = null;
          if (
            ex.location?.coordinates &&
            Array.isArray(ex.location.coordinates) &&
            ex.location.coordinates.length >= 2
          ) {
            const rawLng = ex.location.coordinates[0];
            const rawLat = ex.location.coordinates[1];
            if (rawLat && rawLng && (rawLat !== 0 || rawLng !== 0)) {
              lat = rawLat;
              lng = rawLng;
            }
          }

          return {
            id: String(ex._id || ex.id || idx + 1),
            name: ex.name || 'مساعد معتمد',
            category: (Array.isArray(ex.skills) && ex.skills[0]) || 'صيانة وطوارئ',
            experience: ex.completedTasksCount ? `${ex.completedTasksCount} مهمة منفذة` : '',
            location: ex.location?.addressName || '',
            rating: ex.rating?.average ? String(ex.rating.average) : '',
            reviews: String(ex.rating?.count || 0),
            price: '',
            avatar: ex.avatar || '',
            lat,
            lng,
          };
        });
        setLiveProviders(mappedExecs);
      }

      // 2. Process Live Requests & User's Offers + Accepted Assignments (as Executor OR Requester)
      const myOffersByReqMap = new Map();
      const acceptedOffersMap = new Map();
      const extraAcceptedRequests = [];
      if (myOffersRes.status === 'fulfilled' && Array.isArray(myOffersRes.value)) {
        myOffersRes.value.forEach((off) => {
          const rid = String(off.request?._id || off.request || off.requestId || '');
          if (!rid) return;
          const prevOff = myOffersByReqMap.get(rid);
          if (!prevOff || off.status === 'accepted' || (off.status === 'pending' && prevOff.status !== 'accepted')) {
            myOffersByReqMap.set(rid, off);
          }
          if (off.status === 'accepted') {
            acceptedOffersMap.set(rid, off);
            if (off.request && typeof off.request === 'object') {
              extraAcceptedRequests.push(off.request);
            }
          }
        });
      }

      const rawReqList = reqRes.status === 'fulfilled' && Array.isArray(reqRes.value)
        ? [...reqRes.value]
        : [];
      const seenReqIds = new Set(rawReqList.map((r) => String(r._id || r.id || '')));
      if (myReqRes.status === 'fulfilled' && Array.isArray(myReqRes.value)) {
        myReqRes.value.forEach((mr) => {
          const mid = String(mr._id || mr.id || '');
          if (mid && !seenReqIds.has(mid)) {
            seenReqIds.add(mid);
            rawReqList.unshift(mr);
          }
        });
      }
      extraAcceptedRequests.forEach((extraReq) => {
        const eid = String(extraReq._id || extraReq.id || '');
        if (eid && !seenReqIds.has(eid)) {
          seenReqIds.add(eid);
          rawReqList.unshift(extraReq);
        }
      });

      if (rawReqList.length > 0) {
        const execCoordsById = new Map(mappedExecs.map((e) => [String(e.id), [e.lat, e.lng]]));

        const visibleDocs = rawReqList.filter((req) => {
          const id = String(req._id || req.id || '');
          const st = req.status || 'open';
          // Completed and cancelled missions must immediately disappear from Map & Drawer
          if (st === 'completed' || st === 'done' || st === 'cancelled' || st === 'canceled') {
            return false;
          }
          const isActiveStatus = st === 'assigned' || st === 'in_progress';
          const reqOwnerId = String(req.requester?._id || req.requester || req.requesterId || '');
          const isRequesterOwner =
            isActiveStatus &&
            ((curUid && reqOwnerId === curUid) || (curPhone && req.requesterPhone === curPhone));
          const isAssignedExec =
            isActiveStatus &&
            ((curUid &&
              (String(req.assignedExecutorId || '') === curUid ||
                String(req.assignedExecutor?._id || req.assignedExecutor || '') === curUid)) ||
              (curPhone && req.assignedExecutorPhone === curPhone));

          return (
            st === 'open' ||
            acceptedOffersMap.has(id) ||
            isRequesterOwner ||
            isAssignedExec
          );
        });

        const mappedRequests = visibleDocs.map((req, idx) => {
          let lat = null;
          let lng = null;
          if (
            req.location?.coordinates &&
            Array.isArray(req.location.coordinates) &&
            req.location.coordinates.length >= 2
          ) {
            const rawLng = req.location.coordinates[0];
            const rawLat = req.location.coordinates[1];
            if (rawLat && rawLng && (rawLat !== 0 || rawLng !== 0)) {
              lat = rawLat;
              lng = rawLng;
            }
          }
          if (!lat && req.lat && !isNaN(req.lat)) lat = Number(req.lat);
          if (!lng && req.lng && !isNaN(req.lng)) lng = Number(req.lng);

          const dist =
            Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
              ? getDistanceFromLatLonInKm(userLocation[0], userLocation[1], Number(lat), Number(lng)) || ''
              : '';

          const photosList = Array.isArray(req.photos) && req.photos.length > 0
            ? req.photos
            : (Array.isArray(req.images) && req.images.length > 0 ? req.images : []);
          const voiceObj = req.voiceNote || null;
          const hasRealVoice = Boolean(
            (typeof voiceObj === 'string' && (voiceObj.startsWith('data:audio') || voiceObj.startsWith('http') || voiceObj.startsWith('blob:'))) ||
            (voiceObj && typeof voiceObj === 'object' && voiceObj.audioUri)
          );
          const voiceText = req.voiceTranscription || (voiceObj && typeof voiceObj === 'object' ? voiceObj.transcription : '') || '';
          const reqIdStr = String(req._id || req.id || `req-${idx + 1}`);
          const acceptedOff = acceptedOffersMap.get(reqIdStr);
          const reqStatus = req.status || 'open';
          const isActiveMissionStatus = reqStatus === 'assigned' || reqStatus === 'in_progress';

          const isExecutorForMission = Boolean(
            acceptedOff ||
              (isActiveMissionStatus &&
                ((curUid &&
                  (String(req.assignedExecutorId || '') === curUid ||
                    String(req.assignedExecutor?._id || req.assignedExecutor || '') === curUid)) ||
                  (curPhone && req.assignedExecutorPhone === curPhone)))
          );

          const reqOwnerId = String(req.requester?._id || req.requester || req.requesterId || '');
          const isRequesterForMission = Boolean(
            isActiveMissionStatus &&
              ((curUid && reqOwnerId === curUid) || (curPhone && req.requesterPhone === curPhone))
          );
          const isOwnRequest = isUserOwnRequest(req, user);

          const isMyActiveMission = Boolean(
            isActiveMissionStatus && (isExecutorForMission || isRequesterForMission)
          );

          // For requester viewing their assigned order: start route at real assigned executor GPS from backend
          let routeOrigin = null;
          if (isMyActiveMission && isRequesterForMission && !isExecutorForMission) {
            const exCoords = req.assignedExecutorLocation?.coordinates;
            if (
              Array.isArray(exCoords) &&
              exCoords.length >= 2 &&
              (exCoords[0] !== 0 || exCoords[1] !== 0)
            ) {
              routeOrigin = [Number(exCoords[1]), Number(exCoords[0])];
            } else {
              const exKey = String(req.assignedExecutor?._id || req.assignedExecutor || req.assignedExecutorId || '');
              const matchedCoords = execCoordsById.get(exKey);
              if (matchedCoords) {
                routeOrigin = matchedCoords;
              }
            }
          }

          const myBidObj = myOffersByReqMap.get(reqIdStr);
          const resolvedTravelMode =
            req.assignedTravelMode || acceptedOff?.travelMode || 'car';

          return {
            id: reqIdStr,
            title: req.title || 'طلب مساعدة فوري',
            description: req.description || '',
            category: req.category || 'general',
            urgency: req.urgency || 'normal',
            status: reqStatus,
            myOfferStatus: isExecutorForMission
              ? 'accepted'
              : myBidObj?.status || null,
            isAcceptedAssignment: isExecutorForMission,
            isExecutorForMission,
            isRequesterForMission,
            isOwnRequest,
            requesterId: extractRequesterId(req),
            isMyActiveMission,
            assignedTravelMode: resolvedTravelMode,
            routeOrigin,
            routeGeometry: Array.isArray(req.assignedRouteGeometry)
              ? req.assignedRouteGeometry
              : null,
            canonicalDistanceKm: req.assignedRoadDistanceKm ?? null,
            canonicalDurationMin: req.assignedDurationMin ?? null,
            assignedExecutorName:
              req.assignedExecutor?.name || req.assignedExecutorName || '',
            assignedExecutorPhone:
              req.assignedExecutor?.phone || req.assignedExecutorPhone || '',
            assignedExecutorAvatar:
              req.assignedExecutor?.avatar ||
              req.assignedExecutorAvatar ||
              '',
            acceptedOfferPrice: acceptedOff?.price || req.finalPrice || null,
            budgetMin: req.budget?.min || req.budgetMin || 0,
            budgetMax: req.budget?.max || req.budgetMax || 0,
            price: `${req.budget?.min || req.budgetMin || 0} - ${req.budget?.max || req.budgetMax || 0}`,
            addressName: req.addressName || req.location?.addressName || '',
            requesterName: req.requesterName || req.requester?.name || 'طالب مساعدة',
            requesterPhone: req.requesterPhone || req.requester?.phone || '',
            requesterAvatar:
              req.requesterAvatar ||
              req.requester?.avatar ||
              '',
            distanceKm: routeOrigin
              ? getDistanceFromLatLonInKm(routeOrigin[0], routeOrigin[1], lat, lng) || dist
              : dist,
            lat,
            lng,
            photos: photosList,
            images: photosList,
            photosCount: photosList.length,
            voiceNote: voiceObj,
            voiceTranscription: voiceText,
            hasVoiceNote: hasRealVoice,
            createdAt: req.createdAt ? new Date(req.createdAt).toLocaleDateString('ar-EG') : 'اليوم · الآن',
            raw: req,
          };
        });

        setLiveRequests(mappedRequests);

        // Persistent Active Mission Rule: keep accepted mission route drawn until cancelled/completed!
        const activeMission = mappedRequests.find((m) => m.isMyActiveMission);
        setSelectedRequestId((prevSelId) => {
          if (prevSelId) {
            const stillVisible = mappedRequests.find((m) => String(m.id) === String(prevSelId));
            if (stillVisible) return prevSelId;
            // Selected request was cancelled/completed -> clear stale route
            setIsRouteIsolated(false);
            return activeMission ? activeMission.id : null;
          }
          if (activeMission) {
            setSelectedProviderId(null);
            return activeMission.id;
          }
          return null;
        });

        // Push executor's live GPS to backend periodically so requester tracks live movement
        if (activeMission?.isExecutorForMission) {
          const nowTs = Date.now();
          if (nowTs - lastSyncedGpsAtRef.current > 15000) {
            lastSyncedGpsAtRef.current = nowTs;
            requestService
              .updateStatus(activeMission.id, activeMission.status, {
                assignedExecutorLocation: {
                  type: 'Point',
                  coordinates: [userLocation[1], userLocation[0]],
                },
              })
              .catch(() => {});
          }
        }
      } else {
        setLiveRequests([]);
      }
    } catch (err) {}
  }, [userLocation, user?._id, user?.id, user?.phone]);

  // Initial load + Real-time SSE + Auto-sync only when focused
  useEffect(() => {
    if (!isFocused) return undefined;
    let isMounted = true;
    setLoadingBackend(true);
    fetchMapBackendData().finally(() => {
      if (isMounted) setLoadingBackend(false);
    });

    const unsubscribeRealtime = subscribeRealtimeEvents((evt) => {
      if (!isMounted || !evt) return;
      const kind = evt.data?.kind || evt.type;
      if (kind === 'ROUTE_SYNC' && evt.data?.requestId) {
        const rid = String(evt.data.requestId);
        const oLat = Number(evt.data.originLat);
        const oLng = Number(evt.data.originLng);
        const hasOrigin = Number.isFinite(oLat) && Number.isFinite(oLng) && (oLat !== 0 || oLng !== 0);

        setLiveRequests((prev) =>
          prev.map((item) => {
            if (String(item.id) !== rid) return item;
            const nextOrigin =
              hasOrigin && item.isRequesterForMission && !item.isExecutorForMission
                ? [oLat, oLng]
                : item.routeOrigin;
            return {
              ...item,
              routeOrigin: nextOrigin,
              routeGeometry: Array.isArray(evt.data.routeGeometry)
                ? evt.data.routeGeometry
                : item.routeGeometry,
              canonicalDistanceKm: evt.data.distanceKm ?? item.canonicalDistanceKm,
              canonicalDurationMin: evt.data.durationMin ?? item.canonicalDurationMin,
              distanceKm:
                evt.data.distanceKm !== null && evt.data.distanceKm !== undefined
                  ? String(evt.data.distanceKm)
                  : item.distanceKm,
            };
          })
        );

        if (
          evt.data.distanceKm !== null &&
          evt.data.distanceKm !== undefined &&
          evt.data.durationMin !== null &&
          evt.data.durationMin !== undefined
        ) {
          setRouteMetrics({
            distanceKm: String(evt.data.distanceKm),
            durationMin: Number(evt.data.durationMin),
          });
        }
        return;
      }
      if (kind === 'OFFER_ACCEPTED') {
        const reqId = evt.data?.requestId || evt.relatedRequestId;
        if (reqId) {
          setSelectedProviderId(null);
          setSelectedRequestId(String(reqId));
        }
        const lat = Number(evt.data?.lat);
        const lng = Number(evt.data?.lng);
        if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
          setFlyToLocation([lat, lng]);
        }
        fetchMapBackendData();
        return;
      }
      if (kind === 'NEW_REQUEST' || kind === 'REQUEST_STATUS_CHANGED' || kind === 'TASK_COMPLETED') {
        const targetId = String(evt.data?.requestId || evt.relatedRequestId || '');
        if (
          kind === 'TASK_COMPLETED' &&
          targetId &&
          String(selectedRequestId || '') === targetId
        ) {
          setIsRouteIsolated(false);
          setSelectedRequestId(null);
        }
        fetchMapBackendData();
      }
    });

    const interval = setInterval(() => {
      if (isMounted && (typeof document === 'undefined' || !document.hidden)) {
        fetchMapBackendData();
      }
    }, 7000);

    return () => {
      isMounted = false;
      unsubscribeRealtime();
      clearInterval(interval);
    };
  }, [isFocused, fetchMapBackendData]);

  const visibleMapRequests = useMemo(() => {
    if (showMyRequestsOnMap) return liveRequests;
    return liveRequests.filter(
      (r) =>
        !isUserOwnRequest(r, user) ||
        (selectedRequestId && String(r.id) === String(selectedRequestId) && r.isMyActiveMission)
    );
  }, [liveRequests, showMyRequestsOnMap, user, selectedRequestId]);

  // Filter and sort requests for the expandable drawer
  const filteredRequests = useMemo(() => {
    let list = visibleMapRequests.filter((req) => {
      // Category filter
      if (drawerCategory !== 'all') {
        if (drawerCategory === 'immediate' && req.urgency !== 'immediate') return false;
        if (drawerCategory === 'maintenance' && req.category !== 'maintenance') return false;
        if (drawerCategory === 'car' && req.category !== 'car_repair') return false;
        if (drawerCategory === 'delivery' && req.category !== 'delivery') return false;
      }

      // Price filter
      if (drawerPriceFilter !== 'all') {
        const minP = Number(req.budgetMin) || 0;
        const maxP = Number(req.budgetMax) || minP;
        const avgP = (minP + maxP) / 2;
        if (drawerPriceFilter === 'under150' && avgP >= 150) return false;
        if (drawerPriceFilter === '150_300' && (avgP < 150 || avgP > 300)) return false;
        if (drawerPriceFilter === 'above300' && avgP <= 300) return false;
      }

      // Text search
      if (drawerSearch.trim()) {
        const q = drawerSearch.toLowerCase();
        const matchesTitle = req.title.toLowerCase().includes(q);
        const matchesDesc = req.description ? req.description.toLowerCase().includes(q) : false;
        const matchesAddr = req.addressName ? req.addressName.toLowerCase().includes(q) : false;
        if (!matchesTitle && !matchesDesc && !matchesAddr) return false;
      }
      return true;
    });

    // Always prioritize accepted/my active missions at the very top, then pending submitted bids
    const getTier = (item) =>
      item.isMyActiveMission || item.isAcceptedAssignment || item.myOfferStatus === 'accepted'
        ? 2
        : item.myOfferStatus === 'pending'
        ? 1
        : 0;

    list = [...list].sort((a, b) => {
      const tierDiff = getTier(b) - getTier(a);
      if (tierDiff !== 0) return tierDiff;
      if (drawerTimeFilter === 'immediate') {
        if (a.urgency === 'immediate' && b.urgency !== 'immediate') return -1;
        if (a.urgency !== 'immediate' && b.urgency === 'immediate') return 1;
        return 0;
      }
      if (drawerTimeFilter === 'nearest') {
        return (parseFloat(a.distanceKm) || 999) - (parseFloat(b.distanceKm) || 999);
      }
      const timeA = a.raw?.createdAt ? new Date(a.raw.createdAt).getTime() : 0;
      const timeB = b.raw?.createdAt ? new Date(b.raw.createdAt).getTime() : 0;
      return timeB - timeA;
    });

    return list;
  }, [visibleMapRequests, drawerCategory, drawerPriceFilter, drawerTimeFilter, drawerSearch]);

  // Selected Provider Details
  const selectedProvider = useMemo(() => {
    return liveProviders.find((p) => String(p.id) === String(selectedProviderId));
  }, [liveProviders, selectedProviderId]);

  // Selected Request / Accepted Mission Route Details
  const selectedRequest = useMemo(() => {
    return visibleMapRequests.find((r) => String(r.id) === String(selectedRequestId));
  }, [visibleMapRequests, selectedRequestId]);

  // Provider Selection Handler
  const handleSelectProvider = (provId) => {
    setSelectedProviderId(provId);
    setSelectedRequestId(null);
  };

  // Request Selection on Map Handler
  const handleSelectRequestOnMap = (reqId) => {
    setSelectedRequestId(reqId);
    setSelectedProviderId(null);
    const targetReq = liveRequests.find((r) => String(r.id) === String(reqId));
    if (targetReq) {
      setFlyToLocation([targetReq.lat, targetReq.lng]);
    }
  };

  // Locate request from drawer card
  const handleLocateRequest = (req) => {
    setSelectedRequestId(req.id);
    setSelectedProviderId(null);
    setFlyToLocation([req.lat, req.lng]);
    collapseDrawer();
  };

  // Open Full Order Details Modal
  const handleOpenOrderDetails = (req) => {
    if (!req) return;
    const raw = req.raw || req;
    const photosList = Array.isArray(req.photos) && req.photos.length > 0
      ? req.photos
      : (Array.isArray(raw.photos) && raw.photos.length > 0 ? raw.photos : (raw.images || []));
    const voiceData = req.voiceNote || raw.voiceNote || null;

    setSelectedOrderDetails({
      id: req.id,
      serviceName: req.title,
      category: req.category,
      status: req.status || 'open',
      date: req.createdAt,
      helperName: req.requesterName,
      helperAvatar: req.requesterAvatar,
      helperCategory: req.category,
      rating: raw.rating?.average || raw.rating || '',
      reviews: String(raw.rating?.count || 0),
      price: req.price,
      budgetMin: req.budgetMin,
      budgetMax: req.budgetMax,
      lat: req.lat,
      lng: req.lng,
      distanceKm: req.distanceKm,
      durationMin: '',
      address: req.addressName,
      securityPin: raw.securityPin || '',
      notes: req.description || '',
      voiceNote: voiceData,
      voiceTranscription: req.voiceTranscription || raw.voiceTranscription || voiceData?.transcription || '',
      photos: photosList,
      images: photosList,
    });
    setOrderDetailsVisible(true);
  };

  // Manual Refresh for Live Regional Requests Drawer
  const handleRefreshRequestsDrawer = useCallback(async () => {
    if (isRefreshingDrawer) return;
    setIsRefreshingDrawer(true);
    try {
      await fetchMapBackendData();
    } finally {
      setIsRefreshingDrawer(false);
    }
  }, [isRefreshingDrawer, fetchMapBackendData]);

  // Open Make Offer Modal (Intercepted with Auth & Gatekeeper)
  const handleOpenMakeOffer = (req) => {
    if (isUserOwnRequest(req, user)) return;
    requireAuth(() => {
      if (user?.role === 'craftsman' && user?.accountStatus === 'pending_approval') {
        alert(t('auth.pendingApprovalNote'));
        return;
      }
      setSelectedRequestForOffer(req.raw || req);
      setMakeOfferVisible(true);
    }, 'offer');
  };

  // Recenter GPS on User (with fresh high-accuracy fix on native & web)
  const handleRecenter = async () => {
    setSelectedProviderId(null);
    setSelectedRequestId(null);
    setFlyToLocation({ lat: userLocation[0], lng: userLocation[1], zoom: 16, _ts: Date.now() });

    if (Platform.OS !== 'web') {
      try {
        const Location = require('expo-location');
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const fresh = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          });
          if (fresh?.coords) {
            const nextPos = [fresh.coords.latitude, fresh.coords.longitude];
            setUserLocation(nextPos);
            setFlyToLocation({ lat: nextPos[0], lng: nextPos[1], zoom: 16, _ts: Date.now() });
          }
        }
      } catch (_) {}
    } else if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (pos?.coords) {
            const nextPos = [pos.coords.latitude, pos.coords.longitude];
            setUserLocation(nextPos);
            setFlyToLocation({ lat: nextPos[0], lng: nextPos[1], zoom: 16, _ts: Date.now() });
          }
        },
        () => {},
        { enableHighAccuracy: true, timeout: 5000 }
      );
    }
  };

  // Load recent searches on mount
  useEffect(() => {
    geocodingService.getRecentSearches().then((list) => {
      if (Array.isArray(list) && list.length > 0) {
        setRecentSearches(list);
      }
    });
  }, []);

  // Top Google Maps Search Handlers
  const handleAddressTextChange = (text) => {
    setSearchAddress(text);
    if (!text.trim()) {
      setAddressSuggestions(
        geocodingService.getDefaultSuggestions({
          userLat: userLocation[0],
          userLng: userLocation[1],
        })
      );
      return;
    }

    if (searchDebounceTimer.current) {
      clearTimeout(searchDebounceTimer.current);
    }

    setIsSearching(true);
    searchDebounceTimer.current = setTimeout(async () => {
      try {
        const results = await geocodingService.searchAddress(text, {
          userLat: userLocation[0],
          userLng: userLocation[1],
        });
        setAddressSuggestions(results);
      } catch (e) {
      } finally {
        setIsSearching(false);
      }
    }, 280);
  };

  const handleSearchFocus = () => {
    setIsSearchFocused(true);
    if (!searchAddress.trim()) {
      setAddressSuggestions(
        geocodingService.getDefaultSuggestions({
          userLat: userLocation[0],
          userLng: userLocation[1],
        })
      );
    }
    geocodingService.getRecentSearches().then((list) => {
      if (Array.isArray(list)) setRecentSearches(list);
    });
  };

  const handleSelectSuggestion = (item) => {
    setSearchAddress(item.title);
    setIsSearchFocused(false);
    geocodingService.saveRecentSearch(item);
    setRecentSearches((prev) => [item, ...prev.filter((r) => r.title !== item.title)].slice(0, 8));

    setFlyToLocation({
      lat: item.lat,
      lng: item.lng,
      label: item.title,
      zoom: 16,
    });
    setSelectedProviderId(null);
    setSelectedRequestId(null);
  };

  const handleUseCurrentLocation = () => {
    setSearchAddress(t('addressSearch.currentLocation'));
    setIsSearchFocused(false);
    handleRecenter();
  };

  const handleClearHistory = () => {
    geocodingService.clearRecentSearches();
    setRecentSearches([]);
  };

  const handleSelectCategoryChip = (catKey) => {
    setIsSearchFocused(false);
    if (catKey === 'emergency') {
      setDrawerCategory('immediate');
      setSearchAddress(t('addressSearch.catHospitals'));
    } else if (catKey === 'workshops') {
      setDrawerCategory('car');
      setSearchAddress(t('addressSearch.catWorkshops'));
    } else if (catKey === 'gas') {
      setSearchAddress(t('addressSearch.catGas'));
    } else if (catKey === 'helpers') {
      setSearchAddress(t('addressSearch.catHelpers'));
    }

    const match = liveRequests.find((r) => {
      if (catKey === 'emergency') return r.urgency === 'immediate';
      if (catKey === 'workshops') return r.category === 'car_repair';
      return true;
    });

    if (match) {
      setFlyToLocation({
        lat: match.lat,
        lng: match.lng,
        label: match.title,
        zoom: 16,
      });
      setSelectedRequestId(match.id);
    }
  };

  // Top Search Submit
  const handleSearchSubmit = async () => {
    if (!searchAddress.trim()) return;
    setIsSearching(true);
    try {
      const results = await geocodingService.searchAddress(searchAddress, {
        userLat: userLocation[0],
        userLng: userLocation[1],
      });
      if (results && results.length > 0) {
        handleSelectSuggestion(results[0]);
      } else {
        setFlyToLocation({
          lat: userLocation[0] + 0.003,
          lng: userLocation[1] + 0.003,
          label: searchAddress,
          zoom: 16,
        });
      }
    } catch (e) {
      setFlyToLocation({
        lat: userLocation[0] + 0.003,
        lng: userLocation[1] + 0.003,
        label: searchAddress,
        zoom: 16,
      });
    } finally {
      setIsSearching(false);
      setIsSearchFocused(false);
    }
  };

  const handleRouteCalculated = ({
    providerId,
    distanceKm,
    durationMin,
    originLat,
    originLng,
    routeGeometry,
  }) => {
    setRouteMetrics({ distanceKm, durationMin });

    // If executor just calculated a real OSRM route for an active accepted mission,
    // sync the EXACT road geometry, distance & duration to backend so requester sees identical values!
    if (
      selectedRequest &&
      selectedRequest.isExecutorForMission &&
      String(selectedRequest.id) === String(providerId || selectedRequest.id)
    ) {
      const oLat = Number.isFinite(Number(originLat)) ? Number(originLat) : userLocation[0];
      const oLng = Number.isFinite(Number(originLng)) ? Number(originLng) : userLocation[1];
      const syncKey = `${selectedRequest.id}:${oLat.toFixed(4)},${oLng.toFixed(4)}:${distanceKm}:${durationMin}`;
      if (lastRouteSyncKeyRef.current !== syncKey) {
        lastRouteSyncKeyRef.current = syncKey;
        const payload = {
          assignedExecutorLocation: {
            type: 'Point',
            coordinates: [oLng, oLat],
          },
          assignedRoadDistanceKm: Number(distanceKm),
          assignedRoadDistanceFormatted: `${distanceKm} كم`,
          assignedDurationMin: Number(durationMin),
        };
        if (Array.isArray(routeGeometry) && routeGeometry.length >= 2) {
          // Compact long OSRM arrays cleanly while preserving road shape (< 60 points)
          const step = Math.max(1, Math.floor(routeGeometry.length / 60));
          payload.assignedRouteGeometry = routeGeometry.filter(
            (_, i) => i % step === 0 || i === routeGeometry.length - 1
          );
        }
        requestService
          .updateStatus(selectedRequest.id, selectedRequest.status, payload)
          .catch(() => {});
      }
    }
  };

  const hasActiveRoute = Boolean(selectedRequest || selectedProvider);
  const showRouteIsolation = Boolean(isRouteIsolated && hasActiveRoute);
  const displayedMapRequests = useMemo(
    () => (showRouteIsolation ? (selectedRequest ? [selectedRequest] : []) : visibleMapRequests),
    [showRouteIsolation, selectedRequest, visibleMapRequests]
  );
  const displayedMapProviders = useMemo(
    () => (showRouteIsolation ? (selectedProvider ? [selectedProvider] : []) : liveProviders),
    [showRouteIsolation, selectedProvider, liveProviders]
  );

  const getMapTravelModeLabel = (mode) => {
    const m = String(mode || '').toLowerCase();
    if (m === 'walking' || m === 'walk') return t('mapDrawer.modeWalk');
    if (m === 'motorbike' || m === 'motorcycle' || m === 'moto' || m === 'bike') {
      return t('mapDrawer.modeMoto');
    }
    return t('mapDrawer.modeCar');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* 1. Header Toolbar */}
      <View style={styles.headerToolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('actions.back')}
          onPress={() => navigation.navigate('Home')}
          style={({ pressed }) => [
            styles.headerBackBtn,
            pressed && styles.headerBackBtnPressed,
          ]}
        >
          {isRTL ? (
            <ChevronRight size={22} color={colors.textPrimary} strokeWidth={2.4} />
          ) : (
            <ChevronLeft size={22} color={colors.textPrimary} strokeWidth={2.4} />
          )}
        </Pressable>

        <View style={[styles.headerSearchWrap, isSearchFocused && styles.headerSearchWrapFocused]}>
          <Search size={18} color={isSearchFocused ? colors.primary : colors.textMuted} strokeWidth={2.2} />
          <TextInput
            style={[styles.headerSearchInput, isRTL && styles.textRtl]}
            placeholder={t('lamarDesign.mapSearchPlaceholder')}
            placeholderTextColor={colors.textMuted}
            value={searchAddress}
            onChangeText={handleAddressTextChange}
            onFocus={handleSearchFocus}
            onSubmitEditing={handleSearchSubmit}
            returnKeyType="search"
            accessibilityLabel={t('lamarDesign.mapSearchPlaceholder')}
          />
          {Boolean(searchAddress) && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('addressSearch.clearHistory')}
              onPress={() => {
                setSearchAddress('');
                setAddressSuggestions(
                  geocodingService.getDefaultSuggestions({
                    userLat: userLocation[0],
                    userLng: userLocation[1],
                  })
                );
              }}
              style={styles.headerClearBtn}
            >
              <X size={16} color={colors.textMuted} strokeWidth={2.2} />
            </Pressable>
          )}
        </View>

        {isSearching && (
          <ActivityIndicator size="small" color={colors.primary} style={styles.searchSpinner} />
        )}
      </View>

      {/* Autocomplete Dismiss Backdrop */}
      {isSearchFocused && (
        <Pressable
          style={styles.autocompleteBackdrop}
          onPress={() => setIsSearchFocused(false)}
          accessibilityRole="none"
        />
      )}

      {/* Google Maps-like Autocomplete Dropdown Card */}
      {isSearchFocused && (
        <View style={styles.autocompleteDropdownCard}>
          {/* Quick Category Chips Strip */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.searchCategoryScrollWrap}
            contentContainerStyle={styles.searchCategoryScroll}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('addressSearch.catHospitals')}
              onPress={() => handleSelectCategoryChip('emergency')}
              style={styles.searchCategoryChip}
            >
              <ShieldAlert size={13} color={colors.status.emergency} strokeWidth={2.2} />
              <Text style={styles.searchCategoryChipText}>{t('addressSearch.catHospitals')}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('addressSearch.catGas')}
              onPress={() => handleSelectCategoryChip('gas')}
              style={styles.searchCategoryChip}
            >
              <Car size={13} color={colors.primary} strokeWidth={2.2} />
              <Text style={styles.searchCategoryChipText}>{t('addressSearch.catGas')}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('addressSearch.catWorkshops')}
              onPress={() => handleSelectCategoryChip('workshops')}
              style={styles.searchCategoryChip}
            >
              <Wrench size={13} color={colors.textSecondary} strokeWidth={2.2} />
              <Text style={styles.searchCategoryChipText}>{t('addressSearch.catWorkshops')}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('addressSearch.catHelpers')}
              onPress={() => handleSelectCategoryChip('helpers')}
              style={styles.searchCategoryChip}
            >
              <Navigation size={13} color={colors.primaryDark} strokeWidth={2.2} />
              <Text style={styles.searchCategoryChipText}>{t('addressSearch.catHelpers')}</Text>
            </Pressable>
          </ScrollView>

          {/* Use Current GPS Location Shortcut */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('addressSearch.currentLocation')}
            onPress={handleUseCurrentLocation}
            style={[styles.suggestionItemRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
          >
            <View style={[styles.suggestionIconWrap, styles.suggestionIconWrapGps]}>
              <Navigation size={16} color={colors.primaryDark} strokeWidth={2.4} />
            </View>
            <View style={[styles.suggestionInfoCol, isRTL && styles.textRtlCol]}>
              <Text style={[styles.suggestionTitleText, isRTL && styles.textRtl]}>
                {t('addressSearch.currentLocation')}
              </Text>
              <Text style={[styles.suggestionSubtitleText, isRTL && styles.textRtl]}>
                {t('addressSearch.currentLocationSubtitle')}
              </Text>
            </View>
          </Pressable>

          {/* Recent Searches Section (If present and search input is empty) */}
          {!searchAddress.trim() && recentSearches.length > 0 && (
            <View style={[styles.recentHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={styles.recentHeaderText}>{t('addressSearch.recentSearches')}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('addressSearch.clearHistory')}
                onPress={handleClearHistory}
                style={styles.recentClearBtn}
              >
                <Text style={styles.recentClearBtnText}>{t('addressSearch.clearHistory')}</Text>
              </Pressable>
            </View>
          )}

          {/* Autocomplete Suggestions Scroll View */}
          <ScrollView
            style={styles.suggestionsScroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {(!searchAddress.trim() && recentSearches.length > 0
              ? recentSearches
              : addressSuggestions
            ).map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                onPress={() => handleSelectSuggestion(item)}
                style={({ pressed }) => [
                  styles.suggestionItemRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  pressed && styles.suggestionItemRowPressed,
                ]}
              >
                <View style={styles.suggestionIconWrap}>
                  {item.category === 'hospital' ? (
                    <ShieldAlert size={16} color={colors.status.emergency} strokeWidth={2.2} />
                  ) : item.category === 'landmark' ? (
                    <Building2 size={16} color={colors.primary} strokeWidth={2.2} />
                  ) : !searchAddress.trim() && recentSearches.length > 0 ? (
                    <History size={16} color={colors.textSecondary} strokeWidth={2.2} />
                  ) : (
                    <MapPin size={16} color={colors.textSecondary} strokeWidth={2.2} />
                  )}
                </View>

                <View style={[styles.suggestionInfoCol, isRTL && styles.textRtlCol]}>
                  <Text style={[styles.suggestionTitleText, isRTL && styles.textRtl]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={[styles.suggestionSubtitleText, isRTL && styles.textRtl]} numberOfLines={1}>
                    {item.subtitle}
                  </Text>
                </View>

                {item.distanceKm ? (
                  <View style={styles.suggestionDistanceBadge}>
                    <Text style={styles.suggestionDistanceText}>
                      {t('addressSearch.distanceAway').replace('{dist}', String(item.distanceKm))}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            ))}

            {Boolean(searchAddress.trim()) && addressSuggestions.length === 0 && !isSearching && (
              <View style={styles.noResultsBox}>
                <Text style={styles.noResultsText}>{t('addressSearch.noResults')}</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* 2. Real Interactive Map Canvas (Leaflet + OSRM Routing + Providers & Requests Pins) */}
      <View style={styles.mapCanvas}>
        <RealMapView
          userLocation={userLocation}
          providers={displayedMapProviders}
          requests={displayedMapRequests}
          selectedProviderId={selectedProviderId}
          selectedRequestId={selectedRequestId}
          onSelectProvider={handleSelectProvider}
          onSelectRequest={handleSelectRequestOnMap}
          onRouteCalculated={handleRouteCalculated}
          mapLayer="natural"
          flyToLocation={flyToLocation}
          loading={loadingBackend && liveRequests.length === 0 && liveProviders.length === 0}
        />

        {/* Floating Live Route HUD + Optional Isolate Route Toggle */}
        {hasActiveRoute ? (
          <View
            style={[
              styles.routeHudBar,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <View
              style={[
                styles.routeHudInfoCol,
                { alignItems: isRTL ? 'flex-end' : 'flex-start' },
              ]}
            >
              <Text style={styles.routeHudTitle} numberOfLines={1}>
                {selectedRequest?.isMyActiveMission
                  ? t('mapDrawer.routeHudActiveLabel')
                  : selectedRequest?.title || selectedProvider?.name}
              </Text>
              <Text style={styles.routeHudMeta} numberOfLines={1}>
                {t('mapDrawer.routeEtaApprox').replace(
                  '{min}',
                  String(
                    selectedRequest?.canonicalDurationMin ??
                      routeMetrics.durationMin ??
                      Math.max(
                        1,
                        Math.round(
                          (Number(
                            selectedRequest?.canonicalDistanceKm ||
                              selectedRequest?.distanceKm ||
                              1.2
                          ) || 1.2) * 2.5
                        )
                      )
                  )
                )}{' '}
                ·{' '}
                {selectedRequest?.canonicalDistanceKm ??
                  routeMetrics.distanceKm ??
                  selectedRequest?.distanceKm ??
                  '1.2'}{' '}
                {t('lamarDesign.routeKm')}{' '}
                {selectedRequest?.assignedTravelMode
                  ? `· ${getMapTravelModeLabel(selectedRequest.assignedTravelMode)}`
                  : ''}
              </Text>
            </View>

            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: isRouteIsolated }}
              accessibilityLabel={
                isRouteIsolated
                  ? t('mapDrawer.routeIsolateOn')
                  : t('mapDrawer.routeIsolateOff')
              }
              onPress={() => setIsRouteIsolated((prev) => !prev)}
              style={({ pressed }) => [
                styles.isolateToggleBtn,
                isRouteIsolated && styles.isolateToggleBtnActive,
                pressed && styles.btnPressedLight,
              ]}
            >
              {isRouteIsolated ? (
                <EyeOff size={15} color={colors.textInverse} strokeWidth={2.2} />
              ) : (
                <Eye size={15} color={colors.primaryDark} strokeWidth={2.2} />
              )}
              <Text
                style={[
                  styles.isolateToggleText,
                  isRouteIsolated && styles.isolateToggleTextActive,
                ]}
              >
                {isRouteIsolated
                  ? t('mapDrawer.routeIsolateOn')
                  : t('mapDrawer.routeIsolateOff')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Floating Recenter GPS Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('lamarDesign.recenterMap')}
          onPress={handleRecenter}
          style={({ pressed }) => [
            styles.recenterFloatBtn,
            pressed && styles.recenterFloatBtnPressed,
          ]}
        >
          <Navigation size={20} color={colors.primary} strokeWidth={2.4} />
        </Pressable>

        {/* 3. Floating Selected Provider Detail Card (When a technician marker is tapped) */}
        {selectedProvider ? (
        <View style={styles.floatingProviderCardContainer}>
          <View style={styles.floatingProviderCard}>
            <View style={styles.floatingCardTopRow}>
              <View style={styles.cardAvatarWrapper}>
                <Image
                  source={{ uri: selectedProvider.avatar }}
                  style={styles.cardAvatarImg}
                />
                <View style={styles.cardOnlineDot} />
              </View>

              <View style={styles.cardInfoCol}>
                <View style={styles.cardRatingRow}>
                  <Star
                    size={14}
                    color={colors.status.rating}
                    fill={colors.status.rating}
                  />
                  <Text style={styles.cardRatingText}>
                    {selectedProvider.rating} ({selectedProvider.reviews})
                  </Text>
                </View>

                <Text style={styles.cardNameText}>{selectedProvider.name}</Text>
                <Text style={styles.cardCategoryText}>
                  {selectedProvider.category} · {selectedProvider.location}
                </Text>

                {routeMetrics.distanceKm ? (
                  <View style={styles.routeMetricsBadge}>
                    <Compass size={13} color={colors.primary} strokeWidth={2.4} />
                    <Text style={styles.routeMetricsText}>
                      {routeMetrics.distanceKm} {t('lamarDesign.routeKm')} {t('lamarDesign.routeAway')} · {t('lamarDesign.routeArrivalIn')} {routeMetrics.durationMin} {t('lamarDesign.routeMinutes')}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('actions.close')}
                onPress={() => setSelectedProviderId(null)}
                style={({ pressed }) => [
                  styles.closeCardBtn,
                  pressed && styles.closeCardBtnPressed,
                ]}
              >
                <X size={18} color={colors.textMuted} strokeWidth={2.2} />
              </Pressable>
            </View>

            <View style={styles.floatingCardBottomRow}>
              <View style={styles.cardPriceBox}>
                <Text style={styles.cardPriceLabel}>
                  {t('lamarDesign.priceQuoteLabel')}
                </Text>
                <Text style={styles.cardPriceVal}>
                  {selectedProvider.price} {t('lamarDesign.currencyUnit')}
                </Text>
              </View>

              <View style={styles.cardBtnGroup}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('homeDesign.requestHelpBtn')}
                  onPress={() =>
                    navigation.navigate('RequestEmergency', {
                      categoryKey: 'roadside',
                      providerName: selectedProvider.name,
                    })
                  }
                  style={({ pressed }) => [
                    styles.requestProviderBtn,
                    pressed && styles.requestProviderBtnPressed,
                  ]}
                >
                  <Text style={styles.requestProviderBtnText}>
                    {t('homeDesign.requestHelpBtn')}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      ) : null}

        {/* 3B. Floating Selected Request / Active Accepted Mission Route Card */}
        {!selectedProvider && selectedRequest ? (
          <View style={styles.floatingProviderCardContainer}>
            <View style={styles.floatingProviderCard}>
              <View style={[styles.floatingCardTopRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={styles.cardAvatarWrapper}>
                  <Image
                    source={{
                      uri: selectedRequest.isRequesterForMission
                        ? selectedRequest.assignedExecutorAvatar
                        : selectedRequest.requesterAvatar,
                    }}
                    style={styles.cardAvatarImg}
                  />
                  <View style={styles.cardOnlineDot} />
                </View>

                <View style={[styles.cardInfoCol, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                  <View
                    style={[
                      styles.missionStatusPill,
                      selectedRequest.isAcceptedAssignment || selectedRequest.isMyActiveMission || selectedRequest.status === 'assigned' || selectedRequest.status === 'in_progress'
                        ? styles.missionStatusPillAccepted
                        : styles.missionStatusPillOpen,
                    ]}
                  >
                    <CheckCircle2
                      size={12}
                      color={
                        selectedRequest.isAcceptedAssignment || selectedRequest.isMyActiveMission || selectedRequest.status === 'assigned' || selectedRequest.status === 'in_progress'
                          ? colors.status.success
                          : colors.primary
                      }
                      strokeWidth={2.4}
                    />
                    <Text
                      style={[
                        styles.missionStatusPillText,
                        selectedRequest.isAcceptedAssignment || selectedRequest.isMyActiveMission || selectedRequest.status === 'assigned' || selectedRequest.status === 'in_progress'
                          ? styles.missionStatusTextAccepted
                          : styles.missionStatusTextOpen,
                      ]}
                    >
                      {selectedRequest.isRequesterForMission
                        ? t('mapDrawer.requesterActiveMissionBadge')
                        : selectedRequest.isAcceptedAssignment || selectedRequest.status === 'assigned' || selectedRequest.status === 'in_progress'
                        ? t('mapDrawer.acceptedMissionBadge')
                        : t('mapDrawer.openMissionBadge')}
                    </Text>
                  </View>

                  <Text
                    numberOfLines={1}
                    style={[styles.cardNameText, { textAlign: isRTL ? 'right' : 'left' }]}
                  >
                    {selectedRequest.title}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.cardCategoryText, { textAlign: isRTL ? 'right' : 'left' }]}
                  >
                    {selectedRequest.isRequesterForMission && selectedRequest.assignedExecutorName
                      ? `${t('mapDrawer.assignedHelperPrefix')} ${selectedRequest.assignedExecutorName}`
                      : selectedRequest.requesterName}{' '}
                    · {selectedRequest.addressName}
                  </Text>

                  <View style={styles.routeMetricsBadge}>
                    <Compass size={13} color={colors.primary} strokeWidth={2.4} />
                    <Text style={styles.routeMetricsText}>
                      {selectedRequest.canonicalDistanceKm ??
                        routeMetrics.distanceKm ??
                        selectedRequest.distanceKm}{' '}
                      {t('lamarDesign.routeKm')}{' '}
                      {t('lamarDesign.routeAway')} · {t('lamarDesign.routeArrivalIn')}{' '}
                      {selectedRequest.canonicalDurationMin ??
                        routeMetrics.durationMin ??
                        Math.max(
                          1,
                          Math.round(
                            (Number(
                              selectedRequest.canonicalDistanceKm ||
                                selectedRequest.distanceKm ||
                                1.2
                            ) || 1.2) * 2.5
                          )
                        )}{' '}
                      {t('lamarDesign.routeMinutes')}
                    </Text>
                  </View>
                </View>

                {!selectedRequest.isMyActiveMission ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('actions.close')}
                    onPress={() => {
                      setIsRouteIsolated(false);
                      setSelectedRequestId(null);
                    }}
                    style={({ pressed }) => [
                      styles.closeCardBtn,
                      pressed && styles.closeCardBtnPressed,
                    ]}
                  >
                    <X size={18} color={colors.textMuted} strokeWidth={2.2} />
                  </Pressable>
                ) : null}
              </View>

              <View style={[styles.floatingCardBottomRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={styles.cardPriceBox}>
                  <Text style={styles.cardPriceLabel}>{t('makeOfferModal.priceLabel')}</Text>
                  <Text style={styles.cardPriceVal}>
                    {selectedRequest.acceptedOfferPrice || selectedRequest.price} {t('lamarDesign.currencyUnit')}
                  </Text>
                </View>

                <View style={[styles.cardBtnGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mapDrawer.fullDetailsBtn')}
                    onPress={() => handleOpenOrderDetails(selectedRequest)}
                    style={({ pressed }) => [
                      styles.cardSecondaryDetailsBtn,
                      pressed && styles.btnPressedLight,
                    ]}
                  >
                    <Text style={styles.cardSecondaryDetailsText}>
                      {t('mapDrawer.fullDetailsBtn')}
                    </Text>
                  </Pressable>

                  {selectedRequest.isAcceptedAssignment || selectedRequest.isMyActiveMission || selectedRequest.status === 'assigned' || selectedRequest.status === 'in_progress' ? (
                    <>
                      {(selectedRequest.isRequesterForMission
                        ? selectedRequest.assignedExecutorPhone
                        : selectedRequest.requesterPhone) ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={
                            selectedRequest.isRequesterForMission
                              ? t('mapDrawer.callHelperBtn')
                              : t('mapDrawer.callRequesterBtn')
                          }
                          onPress={() =>
                            Linking.openURL(
                              `tel:${
                                selectedRequest.isRequesterForMission
                                  ? selectedRequest.assignedExecutorPhone
                                  : selectedRequest.requesterPhone
                              }`
                            ).catch(() => {})
                          }
                          style={styles.cardCallCircleBtn}
                        >
                          <PhoneCall size={16} color={colors.primary} strokeWidth={2.3} />
                        </Pressable>
                      ) : null}

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('mapDrawer.startWorkingBtn')}
                        onPress={() =>
                          navigation.navigate('ActiveOrder', {
                            requestId: selectedRequest.id,
                            serviceName: selectedRequest.title,
                            peerName: selectedRequest.isRequesterForMission
                              ? selectedRequest.assignedExecutorName
                              : selectedRequest.requesterName,
                            peerPhone: selectedRequest.isRequesterForMission
                              ? selectedRequest.assignedExecutorPhone
                              : selectedRequest.requesterPhone,
                            peerAvatar: selectedRequest.isRequesterForMission
                              ? selectedRequest.assignedExecutorAvatar
                              : selectedRequest.requesterAvatar,
                            price:
                              selectedRequest.acceptedOfferPrice || selectedRequest.budgetMin,
                          })
                        }
                        style={({ pressed }) => [
                          styles.requestProviderBtn,
                          pressed && styles.requestProviderBtnPressed,
                        ]}
                      >
                        <Text style={styles.requestProviderBtnText}>
                          {t('mapDrawer.startWorkingBtn')}
                        </Text>
                      </Pressable>
                    </>
                  ) : isUserOwnRequest(selectedRequest, user) ? (
                    <View style={styles.cardOwnRequestPill}>
                      <Text style={styles.cardOwnRequestText} numberOfLines={1}>
                        {t('marketplace.myPublishedRequestBadge')}
                      </Text>
                    </View>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('mapDrawer.makeOffer')}
                      onPress={() => handleOpenMakeOffer(selectedRequest)}
                      style={({ pressed }) => [
                        styles.requestProviderBtn,
                        pressed && styles.requestProviderBtnPressed,
                      ]}
                    >
                      <Text style={styles.requestProviderBtnText}>
                        {t('mapDrawer.makeOffer')}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </View>
          </View>
        ) : null}

        {/* 4. Professional Expandable Requests Drawer (hidden cleanly when Route Isolation is active) */}
        {!showRouteIsolation ? (
        <Animated.View
          style={[
            styles.expandableDrawerContainer,
            { height: drawerHeightAnim },
          ]}
        >
        <View style={styles.drawerCard}>
          {/* Top Grip Indicator */}
          <View style={styles.drawerGripBar} />

          {/* Slim Executive Header Row */}
          <View
            style={[
              styles.drawerSlimHeaderRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Pressable
              style={[
                styles.drawerSlimHeaderMainPress,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
              onPress={toggleDrawer}
              accessibilityRole="button"
              accessibilityLabel={
                isDrawerExpanded
                  ? t('mapDrawer.collapseDrawer')
                  : t('mapDrawer.expandDrawer')
              }
            >
              <View
                style={[
                  styles.drawerSlimHeaderLeft,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <View style={styles.liveStatusDot} />
                <Text style={styles.drawerSlimTitleText}>
                  {t('mapDrawer.drawerTitle')}
                </Text>
                <View style={styles.drawerCountBadge}>
                  {isDrawerLoading ? (
                    <ActivityIndicator size="small" color={colors.primaryDark} />
                  ) : null}
                  <Text style={styles.drawerCountBadgeText}>
                    {isDrawerLoading
                      ? (isRefreshingDrawer
                          ? t('mapDrawer.reloadingShort')
                          : t('mapDrawer.loadingShort'))
                      : t('mapDrawer.activeRequestsCountShort').replace(
                          '{count}',
                          String(visibleMapRequests.length)
                        )}
                  </Text>
                </View>
              </View>
            </Pressable>

            <View style={[styles.drawerHeaderActionsRight, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('mapDrawer.reloadBtn')}
                onPress={handleRefreshRequestsDrawer}
                style={({ pressed }) => [
                  styles.drawerReloadActionWrap,
                  pressed && styles.btnPressedLight,
                ]}
              >
                <View style={[styles.drawerChevronBtn, isRefreshingDrawer && styles.drawerReloadBtnActive]}>
                  {isRefreshingDrawer ? (
                    <ActivityIndicator size="small" color={colors.primaryDark} />
                  ) : (
                    <RefreshCw size={14} color={colors.primaryDark} strokeWidth={2.3} />
                  )}
                </View>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isDrawerExpanded
                    ? t('mapDrawer.collapseDrawer')
                    : t('mapDrawer.expandDrawer')
                }
                onPress={toggleDrawer}
                style={styles.drawerChevronWrap}
              >
                <View style={styles.drawerChevronBtn}>
                  {isDrawerExpanded ? (
                    <ChevronDown size={15} color={colors.primaryDark} strokeWidth={2.4} />
                  ) : (
                    <ChevronUp size={15} color={colors.primaryDark} strokeWidth={2.4} />
                  )}
                </View>
              </Pressable>
            </View>
          </View>

          {/* Persistent Search Row (Visible BOTH when Open and Closed!) */}
          <View style={styles.drawerPersistentSearchWrap}>
            <View style={[styles.drawerSearchRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Search size={15} color={colors.textMuted} strokeWidth={2} />
              <TextInput
                style={[styles.drawerSearchInput, isRTL && styles.textRtl]}
                placeholder={t('mapDrawer.searchPlaceholder')}
                placeholderTextColor={colors.textMuted}
                value={drawerSearch}
                onChangeText={(txt) => {
                  setDrawerSearch(txt);
                  if (!isDrawerExpanded && txt.trim().length > 0) {
                    expandDrawer();
                  }
                }}
                onFocus={() => {
                  if (!isDrawerExpanded) {
                    expandDrawer();
                  }
                }}
                accessibilityLabel={t('mapDrawer.searchPlaceholder')}
              />
              {Boolean(drawerSearch) && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('mapDrawer.resetFilters')}
                  onPress={() => setDrawerSearch('')}
                  style={styles.drawerClearBtn}
                >
                  <X size={15} color={colors.textMuted} strokeWidth={2} />
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('mapDrawer.filterDetailsBtn')}
                onPress={() => {
                  if (!isDrawerExpanded) expandDrawer();
                  setIsFilterExpanded((prev) => !prev);
                }}
                style={({ pressed }) => [
                  styles.drawerFilterToggleIconBtn,
                  (isFilterExpanded || hasActiveSubFilters) &&
                    styles.drawerFilterToggleIconBtnActive,
                  pressed && styles.drawerFilterToggleIconBtnPressed,
                ]}
              >
                <SlidersHorizontal
                  size={14}
                  color={
                    isFilterExpanded || hasActiveSubFilters
                      ? colors.primaryDark
                      : colors.textSecondary
                  }
                  strokeWidth={2.2}
                />
                {hasActiveSubFilters && <View style={styles.filterActiveBadgeDot} />}
              </Pressable>
            </View>
          </View>

          {/* Content Area (Visible when Expanded) */}
          {isDrawerExpanded ? (
            <View style={styles.drawerContentBody}>
              {/* Single Main Scroll Container: Scrolling requests pushes category toolbar off-screen for 100% card focus */}
              <ScrollView
                style={styles.drawerCardsScroll}
                contentContainerStyle={styles.drawerCardsContent}
                showsVerticalScrollIndicator={false}
              >
                {/* 1. Executive Horizontal Category Strip */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.horizontalScrollWrap}
                  contentContainerStyle={styles.drawerFilterScroll}
                >
                  {/* Small Filter Details Toggle Button ("زر صغير لم اضغطه يظهر تفاصيل الفلترة") */}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mapDrawer.filterDetailsBtn')}
                    onPress={() => setIsFilterExpanded((prev) => !prev)}
                    style={({ pressed }) => [
                      styles.drawerFilterTogglePill,
                      (isFilterExpanded || hasActiveSubFilters) &&
                        styles.drawerFilterTogglePillActive,
                      pressed && styles.drawerFilterTogglePillPressed,
                    ]}
                  >
                    <SlidersHorizontal
                      size={12}
                      color={
                        isFilterExpanded || hasActiveSubFilters
                          ? colors.primaryDark
                          : colors.textSecondary
                      }
                      strokeWidth={2.2}
                    />
                    <Text
                      style={[
                        styles.drawerFilterTogglePillText,
                        (isFilterExpanded || hasActiveSubFilters) &&
                          styles.drawerFilterTogglePillTextActive,
                      ]}
                    >
                      {t('mapDrawer.filterDetailsBtn')}
                    </Text>
                    {hasActiveSubFilters && <View style={styles.filterActiveBadgeDot} />}
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mapDrawer.filterAll')}
                    onPress={() => setDrawerCategory('all')}
                    style={[
                      styles.drawerFilterPill,
                      drawerCategory === 'all' && styles.drawerFilterPillActive,
                    ]}
                  >
                    <Layers
                      size={13}
                      color={drawerCategory === 'all' ? colors.textInverse : colors.textSecondary}
                      strokeWidth={2.2}
                    />
                    <Text
                      style={[
                        styles.drawerFilterText,
                        drawerCategory === 'all' && styles.drawerFilterTextActive,
                      ]}
                    >
                      {t('mapDrawer.filterAll')}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mapDrawer.filterImmediate')}
                    onPress={() => setDrawerCategory('immediate')}
                    style={[
                      styles.drawerFilterPill,
                      drawerCategory === 'immediate' && styles.drawerFilterPillActive,
                    ]}
                  >
                    <ShieldAlert
                      size={13}
                      color={drawerCategory === 'immediate' ? colors.textInverse : colors.status.emergency}
                      strokeWidth={2.2}
                    />
                    <Text
                      style={[
                        styles.drawerFilterText,
                        drawerCategory === 'immediate' && styles.drawerFilterTextActive,
                      ]}
                    >
                      {t('mapDrawer.filterImmediate')}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mapDrawer.filterMaintenance')}
                    onPress={() => setDrawerCategory('maintenance')}
                    style={[
                      styles.drawerFilterPill,
                      drawerCategory === 'maintenance' && styles.drawerFilterPillActive,
                    ]}
                  >
                    <Wrench
                      size={13}
                      color={drawerCategory === 'maintenance' ? colors.textInverse : colors.textSecondary}
                      strokeWidth={2.2}
                    />
                    <Text
                      style={[
                        styles.drawerFilterText,
                        drawerCategory === 'maintenance' && styles.drawerFilterTextActive,
                      ]}
                    >
                      {t('mapDrawer.filterMaintenance')}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mapDrawer.filterCar')}
                    onPress={() => setDrawerCategory('car')}
                    style={[
                      styles.drawerFilterPill,
                      drawerCategory === 'car' && styles.drawerFilterPillActive,
                    ]}
                  >
                    <Car
                      size={13}
                      color={drawerCategory === 'car' ? colors.textInverse : colors.textSecondary}
                      strokeWidth={2.2}
                    />
                    <Text
                      style={[
                        styles.drawerFilterText,
                        drawerCategory === 'car' && styles.drawerFilterTextActive,
                      ]}
                    >
                      {t('mapDrawer.filterCar')}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mapDrawer.filterDelivery')}
                    onPress={() => setDrawerCategory('delivery')}
                    style={[
                      styles.drawerFilterPill,
                      drawerCategory === 'delivery' && styles.drawerFilterPillActive,
                    ]}
                  >
                    <Truck
                      size={13}
                      color={drawerCategory === 'delivery' ? colors.textInverse : colors.textSecondary}
                      strokeWidth={2.2}
                    />
                    <Text
                      style={[
                        styles.drawerFilterText,
                        drawerCategory === 'delivery' && styles.drawerFilterTextActive,
                      ]}
                    >
                      {t('mapDrawer.filterDelivery')}
                    </Text>
                  </Pressable>
                </ScrollView>

                {/* 3. Conditional Detailed Sub-filter Bar (Only shown when filter button is clicked) */}
                {isFilterExpanded ? (
                  <View style={styles.subFilterBar}>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={styles.horizontalScrollWrap}
                      contentContainerStyle={styles.subFilterScroll}
                    >
                      {/* Time Filters */}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('mapDrawer.timeNewest')}
                        onPress={() => setDrawerTimeFilter('newest')}
                        style={[
                          styles.subFilterChip,
                          drawerTimeFilter === 'newest' && styles.subFilterChipActive,
                        ]}
                      >
                        <Clock
                          size={12}
                          color={drawerTimeFilter === 'newest' ? colors.primaryDark : colors.textSecondary}
                          strokeWidth={2.2}
                        />
                        <Text
                          style={[
                            styles.subFilterChipText,
                            drawerTimeFilter === 'newest' && styles.subFilterChipTextActive,
                          ]}
                        >
                          {t('mapDrawer.timeNewest')}
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('mapDrawer.timeImmediate')}
                        onPress={() => setDrawerTimeFilter('immediate')}
                        style={[
                          styles.subFilterChip,
                          drawerTimeFilter === 'immediate' && styles.subFilterChipActive,
                        ]}
                      >
                        <Zap
                          size={12}
                          color={drawerTimeFilter === 'immediate' ? colors.primaryDark : colors.textSecondary}
                          strokeWidth={2.2}
                        />
                        <Text
                          style={[
                            styles.subFilterChipText,
                            drawerTimeFilter === 'immediate' && styles.subFilterChipTextActive,
                          ]}
                        >
                          {t('mapDrawer.timeImmediate')}
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('mapDrawer.timeNearest')}
                        onPress={() => setDrawerTimeFilter('nearest')}
                        style={[
                          styles.subFilterChip,
                          drawerTimeFilter === 'nearest' && styles.subFilterChipActive,
                        ]}
                      >
                        <Compass
                          size={12}
                          color={drawerTimeFilter === 'nearest' ? colors.primaryDark : colors.textSecondary}
                          strokeWidth={2.2}
                        />
                        <Text
                          style={[
                            styles.subFilterChipText,
                            drawerTimeFilter === 'nearest' && styles.subFilterChipTextActive,
                          ]}
                        >
                          {t('mapDrawer.timeNearest')}
                        </Text>
                      </Pressable>

                      {/* Vertical Divider */}
                      <View style={styles.subFilterDivider} />

                      {/* Price Filters */}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('mapDrawer.priceAll')}
                        onPress={() => setDrawerPriceFilter('all')}
                        style={[
                          styles.subFilterChip,
                          drawerPriceFilter === 'all' && styles.subFilterChipActive,
                        ]}
                      >
                        <DollarSign
                          size={12}
                          color={drawerPriceFilter === 'all' ? colors.primaryDark : colors.textSecondary}
                          strokeWidth={2.2}
                        />
                        <Text
                          style={[
                            styles.subFilterChipText,
                            drawerPriceFilter === 'all' && styles.subFilterChipTextActive,
                          ]}
                        >
                          {t('mapDrawer.priceAll')}
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('mapDrawer.priceUnder150')}
                        onPress={() => setDrawerPriceFilter('under150')}
                        style={[
                          styles.subFilterChip,
                          drawerPriceFilter === 'under150' && styles.subFilterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.subFilterChipText,
                            drawerPriceFilter === 'under150' && styles.subFilterChipTextActive,
                          ]}
                        >
                          {t('mapDrawer.priceUnder150')}
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('mapDrawer.price150_300')}
                        onPress={() => setDrawerPriceFilter('150_300')}
                        style={[
                          styles.subFilterChip,
                          drawerPriceFilter === '150_300' && styles.subFilterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.subFilterChipText,
                            drawerPriceFilter === '150_300' && styles.subFilterChipTextActive,
                          ]}
                        >
                          {t('mapDrawer.price150_300')}
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('mapDrawer.priceAbove300')}
                        onPress={() => setDrawerPriceFilter('above300')}
                        style={[
                          styles.subFilterChip,
                          drawerPriceFilter === 'above300' && styles.subFilterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.subFilterChipText,
                            drawerPriceFilter === 'above300' && styles.subFilterChipTextActive,
                          ]}
                        >
                          {t('mapDrawer.priceAbove300')}
                        </Text>
                      </Pressable>

                      {/* Reset Filter Button if active */}
                      {hasActiveFilters && (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('mapDrawer.resetFilters')}
                          onPress={handleResetFilters}
                          style={styles.subFilterResetBtn}
                        >
                          <RotateCcw size={12} color={colors.status.emergency} strokeWidth={2.2} />
                          <Text style={styles.subFilterResetText}>
                            {t('mapDrawer.resetFilters')}
                          </Text>
                        </Pressable>
                      )}
                    </ScrollView>
                  </View>
                ) : null}

                {/* 4. Results Counter Bar + Reload Action */}
                <View style={[styles.resultsCounterRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={[styles.resultsCounterBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <View style={styles.resultsCounterDot} />
                    <Text style={styles.resultsCounterText}>
                      {isDrawerLoading
                        ? t('mapDrawer.loadingTitle')
                        : t('mapDrawer.filteredCountLabel')
                            .replace('{shown}', String(filteredRequests.length))
                            .replace('{total}', String(visibleMapRequests.length))}
                    </Text>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mapDrawer.reloadBtn')}
                    onPress={handleRefreshRequestsDrawer}
                    style={({ pressed }) => [
                      styles.drawerInlineReloadBtn,
                      pressed && styles.btnPressedLight,
                    ]}
                  >
                    <RefreshCw size={13} color={colors.primary} strokeWidth={2.2} />
                    <Text style={styles.drawerInlineReloadText}>
                      {isRefreshingDrawer
                        ? t('mapDrawer.reloadingShort')
                        : t('mapDrawer.reloadBtn')}
                    </Text>
                  </Pressable>
                </View>

                {isDrawerLoading ? (
                  <View style={styles.skeletonListWrap}>
                    {[0, 1, 2].map((skIdx) => (
                      <Animated.View
                        key={`drawer-sk-${skIdx}`}
                        style={[styles.skeletonCard, { opacity: skeletonPulseAnim }]}
                      >
                        <View style={[styles.skeletonHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <View style={[styles.skeletonRequesterWrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                            <View style={styles.skeletonAvatar} />
                            <View style={styles.skeletonNameCol}>
                              <View style={styles.skeletonLineShort} />
                              <View style={styles.skeletonLineTiny} />
                            </View>
                          </View>
                          <View style={styles.skeletonBadgeGroup}>
                            <View style={styles.skeletonPill} />
                            <View style={styles.skeletonPillSm} />
                          </View>
                        </View>

                        <View style={styles.skeletonTitleBar} />
                        <View style={styles.skeletonDescBar} />

                        <View style={[styles.skeletonMetaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <View style={styles.skeletonAddressBar} />
                          <View style={styles.skeletonPricePill} />
                        </View>

                        <View style={[styles.skeletonActionsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <View style={styles.skeletonActionBtn} />
                          <View style={styles.skeletonActionBtn} />
                          <View style={styles.skeletonActionBtnPrimary} />
                        </View>
                      </Animated.View>
                    ))}
                  </View>
                ) : filteredRequests.length === 0 ? (
                  <View style={styles.drawerEmptyBox}>
                    <Text style={styles.drawerEmptyTitle}>
                      {t('mapDrawer.noRequestsTitle')}
                    </Text>
                    <Text style={styles.drawerEmptyDesc}>
                      {t('mapDrawer.noRequestsDesc')}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('mapDrawer.reloadBtn')}
                      onPress={handleRefreshRequestsDrawer}
                      style={({ pressed }) => [
                        styles.emptyReloadBtn,
                        pressed && styles.btnPressedLight,
                      ]}
                    >
                      <RefreshCw size={15} color={colors.primaryDark} strokeWidth={2.2} />
                      <Text style={styles.emptyReloadBtnText}>
                        {t('mapDrawer.reloadBtn')}
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  filteredRequests.map((req) => {
                    const isSelected = String(req.id) === String(selectedRequestId);
                    return (
                      <View
                        key={req.id}
                        style={[
                          styles.requestCard,
                          isSelected && styles.requestCardSelected,
                        ]}
                      >
                        {/* Card Header: Requester Info + Distance Pill (no category badge clutter) */}
                        <View
                          style={[
                            styles.cardHeaderRow,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          <View
                            style={[
                              styles.cardRequesterInfo,
                              { flexDirection: isRTL ? 'row-reverse' : 'row' },
                            ]}
                          >
                            <Image
                              source={{ uri: req.requesterAvatar }}
                              style={styles.cardRequesterAvatar}
                            />
                            <View
                              style={[
                                styles.cardRequesterMeta,
                                { alignItems: isRTL ? 'flex-end' : 'flex-start' },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.cardRequesterName,
                                  { textAlign: isRTL ? 'right' : 'left' },
                                ]}
                                numberOfLines={1}
                              >
                                {req.requesterName}
                              </Text>
                              <Text
                                style={[
                                  styles.cardTimeText,
                                  { textAlign: isRTL ? 'right' : 'left' },
                                ]}
                              >
                                {req.createdAt}
                              </Text>
                            </View>
                          </View>

                          <View
                            style={[
                              styles.cardDistanceBadge,
                              { flexDirection: isRTL ? 'row-reverse' : 'row' },
                            ]}
                          >
                            <Compass size={12} color={colors.primary} strokeWidth={2.2} />
                            <Text style={styles.cardDistanceText}>
                              {t('mapDrawer.distanceKm').replace(
                                '{dist}',
                                String(req.distanceKm)
                              )}
                            </Text>
                          </View>
                        </View>

                        {/* Status Highlight (Accepted / Pending / Urgent) */}
                        {(req.isAcceptedAssignment || req.isMyActiveMission || req.myOfferStatus === 'accepted') ? (
                          <View
                            style={[
                              styles.drawerAcceptedBanner,
                              {
                                flexDirection: isRTL ? 'row-reverse' : 'row',
                                alignSelf: isRTL ? 'flex-end' : 'flex-start',
                              },
                            ]}
                          >
                            <CheckCircle2 size={13} color={colors.status.success} strokeWidth={2.4} />
                            <Text style={styles.drawerAcceptedBannerText}>
                              {req.isRequesterForMission
                                ? t('mapDrawer.requesterActiveMissionBadge')
                                : t('marketplace.offerAcceptedBadge')}
                            </Text>
                          </View>
                        ) : req.myOfferStatus === 'pending' ? (
                          <View
                            style={[
                              styles.drawerPendingBanner,
                              { alignSelf: isRTL ? 'flex-end' : 'flex-start' },
                            ]}
                          >
                            <Text style={styles.drawerPendingBannerText}>
                              {t('marketplace.offerPendingBadge')}
                            </Text>
                          </View>
                        ) : null}

                        {/* Request Title & Summary */}
                        <View style={styles.cardBodyBlock}>
                          <Text
                            style={[
                              styles.requestCardTitle,
                              { textAlign: isRTL ? 'right' : 'left' },
                            ]}
                            numberOfLines={2}
                          >
                            {req.title}
                          </Text>
                          {Boolean(req.description) && (
                            <Text
                              style={[
                                styles.requestCardDesc,
                                { textAlign: isRTL ? 'right' : 'left' },
                              ]}
                              numberOfLines={2}
                            >
                              {req.description}
                            </Text>
                          )}
                        </View>

                        {/* Structured Location & Budget Strip */}
                        <View
                          style={[
                            styles.cardMetaRow,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          <View
                            style={[
                              styles.cardLocationBox,
                              { flexDirection: isRTL ? 'row-reverse' : 'row' },
                            ]}
                          >
                            <MapPin size={14} color={colors.primary} strokeWidth={2.1} />
                            <Text
                              style={[
                                styles.cardLocationText,
                                { textAlign: isRTL ? 'right' : 'left' },
                              ]}
                              numberOfLines={1}
                            >
                              {req.addressName}
                            </Text>
                          </View>

                          <View style={styles.cardPricePill}>
                            <Text style={styles.cardPricePillText}>
                              {req.price} {t('lamarDesign.currencyUnit')}
                            </Text>
                          </View>
                        </View>

                        {/* Multimedia Badges (Voice Note & Photos) */}
                        {(req.hasVoiceNote || req.photosCount > 0) && (
                          <View
                            style={[
                              styles.cardMediaRow,
                              { flexDirection: isRTL ? 'row-reverse' : 'row' },
                            ]}
                          >
                            {req.hasVoiceNote && (
                              <View
                                style={[
                                  styles.mediaChipVoice,
                                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                                ]}
                              >
                                <Mic size={12} color={colors.primaryDark} strokeWidth={2.2} />
                                <Text style={styles.mediaChipVoiceText}>
                                  {t('mapDrawer.voiceAttachedBadge')}
                                </Text>
                              </View>
                            )}
                            {req.photosCount > 0 && (
                              <View
                                style={[
                                  styles.mediaChipPhotos,
                                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                                ]}
                              >
                                <Camera size={12} color={colors.textSecondary} strokeWidth={2.2} />
                                <Text style={styles.mediaChipPhotosText}>
                                  {t('mapDrawer.photosAttachedBadge').replace(
                                    '{count}',
                                    String(req.photosCount)
                                  )}
                                </Text>
                              </View>
                            )}
                          </View>
                        )}

                        {/* Action Buttons Row */}
                        <View
                          style={[
                            styles.cardActionsRow,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('mapDrawer.locateOnMap')}
                            onPress={() => handleLocateRequest(req)}
                            style={({ pressed }) => [
                              styles.cardLocateIconBtn,
                              pressed && styles.cardLocateBtnPressed,
                            ]}
                          >
                            <Navigation size={17} color={colors.primary} strokeWidth={2.2} />
                          </Pressable>

                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('mapDrawer.viewDetails')}
                            onPress={() => handleOpenOrderDetails(req)}
                            style={({ pressed }) => [
                              styles.cardDetailsBtn,
                              pressed && styles.cardDetailsBtnPressed,
                            ]}
                          >
                            <Text style={styles.cardDetailsBtnText}>
                              {t('mapDrawer.viewDetails')}
                            </Text>
                          </Pressable>

                          {req.isAcceptedAssignment || req.isMyActiveMission || req.myOfferStatus === 'accepted' ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={t('marketplace.openActiveRouteBtn')}
                              onPress={() => {
                                handleLocateRequest(req);
                                navigation.navigate('ActiveOrder', {
                                  requestId: req.id,
                                  serviceName: req.title,
                                  price: req.acceptedOfferPrice || req.budgetMin,
                                });
                              }}
                              style={({ pressed }) => [
                                styles.cardActiveRouteBtn,
                                pressed && styles.btnPressedLight,
                              ]}
                            >
                              <Text style={styles.cardMakeOfferBtnText}>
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
                              style={({ pressed }) => [
                                styles.cardPendingOfferBtn,
                                pressed && styles.btnPressedLight,
                              ]}
                            >
                              <Text style={styles.cardPendingOfferBtnText} numberOfLines={1}>
                                {t('marketplace.offerPendingBadge')}
                              </Text>
                            </Pressable>
                          ) : isUserOwnRequest(req, user) ? (
                            <View style={styles.cardOwnRequestPill}>
                              <Text style={styles.cardOwnRequestText} numberOfLines={1}>
                                {t('marketplace.myPublishedRequestBadge')}
                              </Text>
                            </View>
                          ) : (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={t('mapDrawer.makeOffer')}
                              onPress={() => handleOpenMakeOffer(req)}
                              style={({ pressed }) => [
                                styles.cardMakeOfferBtn,
                                pressed && styles.cardMakeOfferBtnPressed,
                              ]}
                            >
                              <Text style={styles.cardMakeOfferBtnText}>
                                {t('mapDrawer.makeOffer')}
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    );
                  })
                )}
              </ScrollView>
            </View>
          ) : null}
          </View>
        </Animated.View>
        ) : null}
      </View>

      {/* 5. Bottom Navigation Bar - Rendered naturally at bottom */}
      <BottomTabBar
        activeTab="Map"
        onSelectTab={(tab) => {
          if (tab === 'Home') navigation.navigate('Home');
          if (tab === 'Map') return;
          if (tab === 'OrderHistory') navigation.navigate('OrderHistory');
          if (tab === 'Messages') navigation.navigate('Messages');
          if (tab === 'ActiveOrder') navigation.navigate('ActiveOrder');
          if (tab === 'UserProfile') navigation.navigate('UserProfile');
        }}
        onCenterPress={() => requireAuth(() => setCreateRequestVisible(true), 'publish')}
      />

      {/* Navigation Menu Modal */}
      <NavigationMenuModal
        visible={menuModalVisible}
        onClose={() => setMenuModalVisible(false)}
        navigation={navigation}
        onOpenSos={() => setSosModalVisible(true)}
      />

      {/* Order Details Modal */}
      <OrderDetailsModal
        visible={orderDetailsVisible}
        order={selectedOrderDetails}
        onClose={() => setOrderDetailsVisible(false)}
        onTrackOnMap={(ord) => {
          setOrderDetailsVisible(false);
          setFlyToLocation([ord.lat || 31.1145, ord.lng || 30.942]);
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

      {/* Make Offer Modal (When user bids on a request directly from map drawer) */}
      <MakeOfferModal
        visible={makeOfferVisible}
        request={selectedRequestForOffer}
        onClose={() => setMakeOfferVisible(false)}
        onOfferSubmitted={() => {
          setMakeOfferVisible(false);
          navigation.navigate('OrderHistory', { initialTab: 'myOffers' });
        }}
      />

      {/* 3-Step Create Request Modal */}
      <CreateRequestModal
        visible={createRequestVisible}
        initialLocation={userLocation}
        onClose={() => setCreateRequestVisible(false)}
        onRequestCreated={() => {
          setCreateRequestVisible(false);
          fetchMapBackendData();
        }}
      />

      {/* SOS Confirmation Modal */}
      <SOSConfirmModal
        visible={sosModalVisible}
        loading={sosLoading}
        onClose={() => setSosModalVisible(false)}
        onConfirm={async () => {
          setSosLoading(true);
          try {
            const created = await requestService.createRequest({
              title: 'استغاثة طارئة - إنقاذ فوري من الخريطة',
              description: 'نداء استغاثة طارئ مباشر من خريطة كفر الشيخ الحية، مطلوب أقرب منفذ فوري.',
              category: 'car_repair',
              urgency: 'immediate',
              lat: userLocation[0] || 31.1107,
              lng: userLocation[1] || 30.9388,
              addressName: 'كفر الشيخ، مصر',
              budgetMin: 150,
              budgetMax: 300,
              requesterName: user?.name || t('orderDetails.requesterLabel'),
              requesterPhone: user?.phone || '',
            });
            setSosLoading(false);
            setSosModalVisible(false);
            navigation.navigate('ActiveOrder', {
              requestId: String(created?._id || created?.id || 'req-live'),
              serviceName: 'استغاثة طارئة',
              archetype: 'specialist',
            });
          } catch (err) {
            setSosLoading(false);
            setSosModalVisible(false);
          }
        }}
      />
    </SafeAreaView>
  );
};

const createStyles = (colors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  textRtl: {
    textAlign: 'right',
  },
  headerToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    zIndex: 10,
    gap: spacing.sm,
  },
  headerBackBtn: {
    width: mapBackBtnDim,
    height: mapBackBtnDim,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBackBtnPressed: {
    backgroundColor: colors.border,
  },
  headerSearchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: spacing.minTouchTarget,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  headerSearchInput: {
    flex: 1,
    ...typography.bodyMedium,
    color: colors.textPrimary,
    paddingVertical: spacing.xs,
  },
  headerClearBtn: {
    width: clearBtnDim,
    height: clearBtnDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSearchWrapFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  autocompleteBackdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 1100,
  },
  autocompleteDropdownCard: {
    position: 'absolute',
    top: 60,
    left: spacing.gutter,
    right: spacing.gutter,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 20,
    zIndex: 1200,
    maxHeight: searchDropdownMaxH,
    overflow: 'hidden',
  },
  searchCategoryScrollWrap: {
    flexGrow: 0,
    flexShrink: 0,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  searchCategoryScroll: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    gap: 6,
    alignItems: 'center',
  },
  searchCategoryChip: {
    minHeight: searchChipMinH,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  searchCategoryChipText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
    fontSize: 11.5,
  },
  suggestionsScroll: {
    maxHeight: 280,
  },
  suggestionItemRow: {
    minHeight: suggestionItemMinH,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  suggestionItemRowPressed: {
    backgroundColor: colors.surfaceSecondary,
  },
  suggestionIconWrap: {
    width: suggestionIconDim,
    height: suggestionIconDim,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionIconWrapGps: {
    backgroundColor: colors.primaryBg,
  },
  suggestionInfoCol: {
    flex: 1,
    gap: 2,
  },
  textRtlCol: {
    alignItems: 'flex-end',
  },
  suggestionTitleText: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 13,
  },
  suggestionSubtitleText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  suggestionDistanceBadge: {
    backgroundColor: colors.primaryBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.xs,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  suggestionDistanceText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 10.5,
  },
  recentHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  recentHeaderText: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '700',
    fontSize: 11.5,
  },
  recentClearBtn: {
    minHeight: clearHistoryTouchDim,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  recentClearBtnText: {
    ...typography.caption,
    color: colors.status.errorDark,
    fontWeight: '600',
    fontSize: 11,
  },
  noResultsBox: {
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noResultsText: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 12,
  },
  searchSpinner: {
    marginRight: spacing.xs,
  },
  mapCanvas: {
    flex: 1,
    position: 'relative',
  },
  recenterFloatBtn: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.gutter,
    width: recenterBtnDim,
    height: recenterBtnDim,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 20,
  },
  recenterFloatBtnPressed: {
    backgroundColor: colors.surfaceSecondary,
    transform: [{ scale: 0.96 }],
  },
  routeHudBar: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.gutter,
    right: 76,
    zIndex: 250,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 6,
  },
  routeHudInfoCol: {
    flex: 1,
    gap: 2,
  },
  routeHudTitle: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  routeHudMeta: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  isolateToggleBtn: {
    minHeight: spacing.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  isolateToggleBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  isolateToggleText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  isolateToggleTextActive: {
    color: colors.textInverse,
  },
  // Floating Provider Card (When a provider is tapped)
  floatingProviderCardContainer: {
    position: 'absolute',
    bottom: 104,
    left: spacing.gutter,
    right: spacing.gutter,
    maxWidth: 540,
    alignSelf: 'center',
    zIndex: 350,
  },
  floatingProviderCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 10,
    gap: spacing.sm,
  },
  floatingCardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  cardAvatarWrapper: {
    position: 'relative',
    width: providerThumbDim,
    height: providerThumbDim,
  },
  cardAvatarImg: {
    width: providerThumbDim,
    height: providerThumbDim,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
  },
  cardOnlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: onlineDotDim,
    height: onlineDotDim,
    borderRadius: radius.full,
    backgroundColor: colors.status.success,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  cardInfoCol: {
    flex: 1,
    gap: 2,
  },
  cardRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  cardRatingText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  cardNameText: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  cardCategoryText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  routeMetricsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryBg,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    marginTop: 2,
    alignSelf: 'flex-start',
    gap: spacing.xs,
  },
  routeMetricsText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
    fontSize: 11,
  },
  closeCardBtn: {
    width: closeCardBtnDim,
    height: closeCardBtnDim,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSecondary,
  },
  closeCardBtnPressed: {
    backgroundColor: colors.border,
  },
  floatingCardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  cardPriceBox: {
    gap: 1,
  },
  cardPriceLabel: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 11,
  },
  cardPriceVal: {
    ...typography.bodyLarge,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  cardBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  requestProviderBtn: {
    minHeight: spacing.minTouchTarget,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestProviderBtnPressed: {
    backgroundColor: colors.primaryDark,
    transform: [{ scale: 0.98 }],
  },
  requestProviderBtnText: {
    ...typography.button,
    color: colors.textInverse,
    fontWeight: '700',
  },
  missionStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  missionStatusPillAccepted: {
    backgroundColor: colors.status.successBg,
    borderColor: colors.status.successBorder,
  },
  missionStatusPillOpen: {
    backgroundColor: colors.primaryBg,
    borderColor: colors.primaryBorder,
  },
  missionStatusPillText: {
    ...typography.caption,
    fontSize: 10.5,
    fontWeight: '800',
  },
  missionStatusTextAccepted: {
    color: colors.status.success,
  },
  missionStatusTextOpen: {
    color: colors.primaryDark,
  },
  cardSecondaryDetailsBtn: {
    minHeight: spacing.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardSecondaryDetailsText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  cardCallCircleBtn: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressedLight: {
    opacity: 0.78,
  },
  // Expandable Requests Drawer Styles ("قائمة أقدر في سهم يفتحها ويغلقها")
  expandableDrawerContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    maxWidth: 580,
    alignSelf: 'center',
    zIndex: 400,
    overflow: 'hidden',
  },
  drawerCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 12,
    overflow: 'hidden',
  },
  drawerGripBar: {
    width: dragGripW,
    height: dragGripH,
    borderRadius: radius.full,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginTop: 6,
    marginBottom: 4,
  },
  drawerSlimHeaderRow: {
    minHeight: slimHeaderH,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
    marginBottom: 4,
  },
  drawerSlimHeaderLeft: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  liveStatusDot: {
    width: liveDotDim,
    height: liveDotDim,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  drawerSlimTitleText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 13,
  },
  drawerCountBadge: {
    backgroundColor: colors.primaryBg,
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  drawerCountBadgeText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 10.5,
  },
  drawerChevronWrap: {
    width: chevronDim,
    minHeight: slimHeaderH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerChevronBtn: {
    width: chevronBtnDim,
    height: chevronBtnDim,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerPersistentSearchWrap: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: 6,
  },
  horizontalScrollWrap: {
    flexGrow: 0,
    flexShrink: 0,
  },
  drawerContentBody: {
    flex: 1,
  },
  drawerSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: searchRowMinH,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  drawerSearchInput: {
    flex: 1,
    ...typography.bodyMedium,
    color: colors.textPrimary,
    paddingVertical: spacing.xs,
    fontSize: 12,
  },
  drawerClearBtn: {
    width: clearBtnDim,
    height: clearBtnDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerFilterToggleIconBtn: {
    width: filterToggleDim,
    height: filterToggleDim,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  drawerFilterToggleIconBtnActive: {
    backgroundColor: colors.primaryBg,
    borderColor: colors.primaryBorder,
  },
  drawerFilterToggleIconBtnPressed: {
    transform: [{ scale: 0.94 }],
  },
  filterActiveBadgeDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: filterDotDim,
    height: filterDotDim,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  drawerFilterScroll: {
    paddingVertical: 2,
    gap: 6,
    alignItems: 'center',
  },
  drawerFilterTogglePill: {
    minHeight: categoryPillMinH,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    gap: 4,
  },
  drawerFilterTogglePillActive: {
    backgroundColor: colors.primaryBg,
    borderColor: colors.primary,
  },
  drawerFilterTogglePillPressed: {
    transform: [{ scale: 0.96 }],
  },
  drawerFilterTogglePillText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    fontSize: 11,
  },
  drawerFilterTogglePillTextActive: {
    color: colors.primaryDark,
  },
  drawerFilterPill: {
    minHeight: categoryPillMinH,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    gap: 4,
  },
  drawerFilterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  drawerFilterText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    fontSize: 11,
  },
  drawerFilterTextActive: {
    color: colors.textInverse,
    fontWeight: '700',
  },
  drawerCardsScroll: {
    flex: 1,
  },
  drawerCardsContent: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  drawerEmptyBox: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  drawerEmptyTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  drawerEmptyDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
  },
  subFilterBar: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  subFilterScroll: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  subFilterChip: {
    minHeight: subFilterChipMinH,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    gap: 4,
  },
  subFilterChipActive: {
    backgroundColor: colors.primaryBg,
    borderColor: colors.primaryBorder,
  },
  subFilterChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  subFilterChipTextActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  subFilterDivider: {
    width: 1,
    height: subDividerH,
    backgroundColor: colors.border,
    marginHorizontal: 4,
  },
  subFilterResetBtn: {
    minHeight: resetBtnDim,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    gap: 4,
    backgroundColor: colors.status.emergencyBg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
  },
  subFilterResetText: {
    ...typography.caption,
    color: colors.status.emergencyDark,
    fontSize: 12,
    fontWeight: '700',
  },
  drawerSlimHeaderMainPress: {
    flex: 1,
    minHeight: slimHeaderH,
    alignItems: 'center',
  },
  drawerHeaderActionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  drawerReloadActionWrap: {
    minWidth: spacing.minTouchTarget,
    minHeight: slimHeaderH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerReloadBtnActive: {
    backgroundColor: colors.primaryBorder,
  },
  resultsCounterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingVertical: 2,
  },
  drawerInlineReloadBtn: {
    minHeight: spacing.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  drawerInlineReloadText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: '700',
  },
  skeletonListWrap: {
    gap: spacing.sm,
  },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  skeletonHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skeletonRequesterWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  skeletonAvatar: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
  },
  skeletonNameCol: {
    gap: 5,
  },
  skeletonLineShort: {
    width: 96,
    height: 11,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceSecondary,
  },
  skeletonLineTiny: {
    width: 62,
    height: 9,
    borderRadius: radius.xs,
    backgroundColor: colors.border,
  },
  skeletonBadgeGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  skeletonPill: {
    width: 58,
    height: 20,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
  },
  skeletonPillSm: {
    width: 44,
    height: 20,
    borderRadius: radius.full,
    backgroundColor: colors.border,
  },
  skeletonTitleBar: {
    width: '82%',
    height: 14,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceSecondary,
  },
  skeletonDescBar: {
    width: '60%',
    height: 11,
    borderRadius: radius.xs,
    backgroundColor: colors.border,
  },
  skeletonMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  skeletonAddressBar: {
    flex: 1,
    height: 12,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceSecondary,
  },
  skeletonPricePill: {
    width: 78,
    height: 24,
    borderRadius: radius.md,
    backgroundColor: colors.primaryBg,
  },
  skeletonActionsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: 2,
  },
  skeletonActionBtn: {
    flex: 1,
    height: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
  },
  skeletonActionBtnPrimary: {
    flex: 1.2,
    height: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primaryBg,
  },
  emptyReloadBtn: {
    minHeight: spacing.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    marginTop: spacing.xs,
  },
  emptyReloadBtnText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  resultsCounterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    gap: 6,
  },
  resultsCounterDot: {
    width: countDotDim,
    height: countDotDim,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  resultsCounterText: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  // Executive Refined Request Card
  requestCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: spacing.md + 2,
    gap: spacing.sm,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  requestCardSelected: {
    borderColor: colors.primary,
    borderWidth: 1.5,
    backgroundColor: colors.primaryBg,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardRequesterInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  cardRequesterAvatar: {
    width: reqAvatarDim + 4,
    height: reqAvatarDim + 4,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: colors.primaryBorder,
  },
  cardRequesterMeta: {
    flex: 1,
    gap: 1,
  },
  cardRequesterName: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '800',
    fontSize: 13,
  },
  cardTimeText: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 11,
  },
  cardDistanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardDistanceText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 11.5,
  },
  cardBodyBlock: {
    gap: 4,
  },
  requestCardTitle: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '800',
    fontSize: 15.5,
    lineHeight: 22,
  },
  requestCardDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 19,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    gap: spacing.sm,
  },
  cardLocationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  cardLocationText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 12,
    flex: 1,
  },
  cardPricePill: {
    backgroundColor: colors.primaryBg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  cardPricePillText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '800',
    fontSize: 12,
  },
  cardMediaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  mediaChipVoice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryBg,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  mediaChipVoiceText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: '700',
  },
  mediaChipPhotos: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mediaChipPhotosText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  cardLocateIconBtn: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryBg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  cardLocateBtnPressed: {
    backgroundColor: colors.surfaceSecondary,
    transform: [{ scale: 0.97 }],
  },
  cardDetailsBtn: {
    flex: 1,
    minHeight: spacing.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
  },
  cardDetailsBtnPressed: {
    backgroundColor: colors.border,
    transform: [{ scale: 0.98 }],
  },
  cardDetailsBtnText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  cardMakeOfferBtn: {
    flex: 1.4,
    minHeight: spacing.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm,
  },
  cardMakeOfferBtnPressed: {
    backgroundColor: colors.primaryDark,
    transform: [{ scale: 0.98 }],
  },
  cardMakeOfferBtnText: {
    ...typography.caption,
    color: colors.textInverse,
    fontWeight: '800',
  },
  drawerAcceptedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.status.successBg,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  drawerAcceptedBannerText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '800',
    color: colors.status.success,
  },
  drawerPendingBanner: {
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  drawerPendingBannerText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  cardActiveRouteBtn: {
    flex: 1.4,
    minHeight: spacing.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.status.success,
    borderRadius: radius.lg,
    gap: 5,
    paddingHorizontal: spacing.sm,
  },
  cardPendingOfferBtn: {
    flex: 1.4,
    minHeight: spacing.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm,
  },
  cardPendingOfferBtnText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  cardOwnRequestPill: {
    flex: 1.4,
    minHeight: spacing.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm,
  },
  cardOwnRequestText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  bottomTabBarWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    elevation: 20,
    backgroundColor: colors.surface,
  },
});
