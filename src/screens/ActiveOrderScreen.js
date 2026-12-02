// Active Order Screen - Live Dispatch & In-App Coordination Chat
// Governed by AGENTS.md & GEMINI.md - NLP Shield for Off-Platform Prevention, Zero Hardcoded Strings, Zero Emojis

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Image,
  Animated,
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
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { CompletionModal } from '../components/common/CompletionModal';
import { DigitalInvoiceModal } from '../components/common/DigitalInvoiceModal';
import { BottomTabBar } from '../components/common/BottomTabBar';
import { EmergencyHotlinesModal } from '../components/common/EmergencyHotlinesModal';
import { NavigationMenuModal } from '../components/common/NavigationMenuModal';
import { CreateRequestModal } from '../components/common/CreateRequestModal';
import { ImageGalleryModal } from '../components/common/ImageGalleryModal';
import {
  speakText,
  stopSpeaking,
  buildTitleAndDescriptionSpeech,
  extractVoiceNoteText,
} from '../utils/mediaUtils';
import {
  ShieldAlert,
  Send,
  PhoneCall,
  ShieldCheck,
  Clock,
  MapPin,
  CheckCircle2,
  KeyRound,
  MessageCircle,
  RefreshCw,
  Zap,
  Navigation,
  FileText,
  Info,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CheckCheck,
  Volume2,
  VolumeX,
  Maximize2,
  Mic,
} from 'lucide-react-native';
import { subscribeRealtimeEvents } from '../components/common/LiveToastBanner';
import { messageService } from '../services/messageService';
import { requestService } from '../services/requestService';

const formatMessageMeta = (isoDate, t, locale) => {
  const dateObj = isoDate ? new Date(isoDate) : new Date();
  const safeDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;
  const intlLocale = locale === 'ar' ? 'ar-EG' : 'en-US';

  const dayKey = `${safeDate.getFullYear()}-${String(safeDate.getMonth() + 1).padStart(2, '0')}-${String(safeDate.getDate()).padStart(2, '0')}`;

  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

  const shortCalendarDate = safeDate.toLocaleDateString(intlLocale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const dividerLabel =
    dayKey === todayKey
      ? `${t('chat.todayLabel')} ${t('chat.sentAtSeparator')} ${shortCalendarDate}`
      : dayKey === yesterdayKey
      ? `${t('chat.yesterdayLabel')} ${t('chat.sentAtSeparator')} ${shortCalendarDate}`
      : shortCalendarDate;

  const bubbleDate = safeDate.toLocaleDateString(intlLocale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const bubbleTime = safeDate.toLocaleTimeString(intlLocale, {
    hour: '2-digit',
    minute: '2-digit',
  });

  return {
    dayKey,
    dividerLabel,
    bubbleDate,
    bubbleTime,
    fullStamp: `${bubbleDate} ${t('chat.sentAtSeparator')} ${bubbleTime}`,
  };
};

export const ActiveOrderScreen = ({ route, navigation }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL, locale } = useLocalization();
  const { requireAuth, user } = useAuth();
  const serviceName = route?.params?.serviceName || t('appName');
  const archetype = route?.params?.archetype || 'specialist';
  const requestId = route?.params?.requestId || '';
  const paramPeerId = route?.params?.peerId || null;
  const paramPeerName = route?.params?.peerName || null;
  const paramPeerAvatar = route?.params?.peerAvatar || null;
  const paramPeerPhone = route?.params?.peerPhone || null;
  const paramPeerRating = route?.params?.peerRating ?? null;
  const paramPeerCompleted = route?.params?.peerCompletedTasks ?? null;
  const paramPeerSpecialty = route?.params?.peerSpecialty || null;
  const focusChat = Boolean(route?.params?.focusChat);
  const fromToastAt = route?.params?.fromToastAt || 0;
  const paramPeerRequestIds = Array.isArray(route?.params?.peerRequestIds)
    ? route.params.peerRequestIds
    : null;
  const unifiedRequestIdsRef = useRef(
    Array.from(new Set([requestId, ...(paramPeerRequestIds || [])].filter(Boolean).map(String)))
  );

  const [orderDetails, setOrderDetails] = useState(null);
  const [isChatOnlyMode, setIsChatOnlyMode] = useState(focusChat);
  const [chatDetailsExpanded, setChatDetailsExpanded] = useState(false);
  const [peerAvatarFailed, setPeerAvatarFailed] = useState(false);
  const [isPlayingBriefTts, setIsPlayingBriefTts] = useState(false);
  const [extractedBriefVoice, setExtractedBriefVoice] = useState('');
  const [briefVoiceNotice, setBriefVoiceNotice] = useState('');
  const [briefExtractProgress, setBriefExtractProgress] = useState('');
  const [isExtractingBriefVoice, setIsExtractingBriefVoice] = useState(false);
  const [briefGalleryVisible, setBriefGalleryVisible] = useState(false);
  const [briefGalleryIndex, setBriefGalleryIndex] = useState(0);

  useEffect(() => {
    setIsChatOnlyMode(focusChat);
    setChatDetailsExpanded(false);
    setExtractedBriefVoice('');
    setBriefVoiceNotice('');
    setBriefExtractProgress('');
    setIsPlayingBriefTts(false);
    try {
      stopSpeaking();
    } catch (_) {}
  }, [focusChat, fromToastAt, requestId]);

  useEffect(() => {
    return () => {
      try {
        stopSpeaking();
      } catch (_) {}
    };
  }, []);
  const [failedMsgAvatars, setFailedMsgAvatars] = useState({});
  const [isTyping, setIsTyping] = useState(false);
  const [livePopupMsg, setLivePopupMsg] = useState(null);
  const mainScrollRef = useRef(null);
  const chatSectionYRef = useRef(0);
  const chatScrollRef = useRef(null);
  const lastSeenMsgIdRef = useRef(null);
  const hasHydratedChatRef = useRef(false);
  const recentlySentMsgsRef = useRef(new Map());
  const livePopupTimerRef = useRef(null);
  const livePopupSlide = useRef(new Animated.Value(-24)).current;
  const livePopupOpacity = useRef(new Animated.Value(0)).current;

  // State for in-app coordination chat (100% hydrated from backend database)
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [securityAlert, setSecurityAlert] = useState(false);
  const [completionModalVisible, setCompletionModalVisible] = useState(false);
  const [invoiceModalVisible, setInvoiceModalVisible] = useState(false);
  const [hotlinesModalVisible, setHotlinesModalVisible] = useState(false);
  const [menuModalVisible, setMenuModalVisible] = useState(false);
  const [createRequestVisible, setCreateRequestVisible] = useState(false);

  // Real-time Order Details Polling + Instant SSE ROUTE_SYNC / Status Subscription
  useEffect(() => {
    let isMounted = true;
    async function loadLiveOrder() {
      if (!requestId) return;
      try {
        const data = await requestService.getRequestById(requestId);
        if (isMounted && data) {
          setOrderDetails(data);
        }
      } catch (err) {}
    }
    loadLiveOrder();
    const unsub = subscribeRealtimeEvents((evt) => {
      if (!isMounted || !evt) return;
      const kind = evt.data?.kind || evt.type;
      const targetId = String(evt.data?.requestId || evt.relatedRequestId || '');
      if (targetId && String(requestId) === targetId) {
        if (kind === 'ROUTE_SYNC') {
          setOrderDetails((prev) =>
            prev
              ? {
                  ...prev,
                  assignedRoadDistanceKm: evt.data.distanceKm ?? prev.assignedRoadDistanceKm,
                  assignedDurationMin: evt.data.durationMin ?? prev.assignedDurationMin,
                }
              : prev
          );
        } else if (kind === 'OFFER_ACCEPTED' || kind === 'REQUEST_STATUS_CHANGED' || kind === 'TASK_COMPLETED') {
          loadLiveOrder();
        }
      }
    });
    const interval = setInterval(loadLiveOrder, 4000);
    return () => {
      isMounted = false;
      unsub();
      clearInterval(interval);
    };
  }, [requestId]);

  const showInlineLivePopup = useCallback(
    (incomingMsg) => {
      if (!incomingMsg) return;
      if (livePopupTimerRef.current) {
        clearTimeout(livePopupTimerRef.current);
      }
      setLivePopupMsg(incomingMsg);
      livePopupSlide.setValue(-20);
      livePopupOpacity.setValue(0);

      Animated.parallel([
        Animated.spring(livePopupSlide, {
          toValue: 0,
          tension: 75,
          friction: 11,
          useNativeDriver: true,
        }),
        Animated.timing(livePopupOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();

      livePopupTimerRef.current = setTimeout(() => {
        Animated.timing(livePopupOpacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }).start(() => setLivePopupMsg(null));
      }, 4500);
    },
    [livePopupOpacity, livePopupSlide]
  );

  const loadChatRef = useRef(null);

  // Real-time In-App Chat Polling (every 1500ms, live update without refresh)
  // Load and sync unified chat messages for this peer across all shared request threads
  useEffect(() => {
    let isMounted = true;
    hasHydratedChatRef.current = false;
    lastSeenMsgIdRef.current = null;
    unifiedRequestIdsRef.current = Array.from(
      new Set([requestId, ...(paramPeerRequestIds || [])].filter(Boolean).map(String))
    );

    const resolveEffectivePeerId = () => {
      const uid = user?._id || user?.id ? String(user._id || user.id) : '';
      if (paramPeerId && paramPeerId !== uid) return String(paramPeerId);
      const execId = orderDetails?.assignedExecutor?._id || orderDetails?.assignedExecutorId;
      const reqOwnerId = orderDetails?.requester?._id || orderDetails?.requesterId;
      if (user?.role === 'craftsman' && reqOwnerId && String(reqOwnerId) !== uid) {
        return String(reqOwnerId);
      }
      if (execId && String(execId) !== uid) return String(execId);
      return paramPeerId ? String(paramPeerId) : null;
    };

    async function discoverAllPeerThreads() {
      const currentUid = user?._id || user?.id;
      const effectivePeerId = resolveEffectivePeerId();
      if (!currentUid && !user?.phone) return;
      try {
        const inbox = await messageService.getConversations({
          userId: currentUid,
          phone: user?.phone,
        });
        if (!isMounted || !Array.isArray(inbox)) return;
        const matched = inbox.find((c) => {
          if (effectivePeerId && c.peerId && String(c.peerId) === String(effectivePeerId)) return true;
          if (paramPeerPhone && c.peerPhone && String(c.peerPhone).slice(-10) === String(paramPeerPhone).slice(-10)) return true;
          if (Array.isArray(c.relatedRequestIds) && c.relatedRequestIds.includes(String(requestId))) return true;
          return String(c.requestId) === String(requestId);
        });
        if (matched && Array.isArray(matched.relatedRequestIds)) {
          unifiedRequestIdsRef.current = Array.from(
            new Set([requestId, ...unifiedRequestIdsRef.current, ...matched.relatedRequestIds].filter(Boolean).map(String))
          );
        }
      } catch (_) {}
    }

    async function loadChatMessages() {
      if (!requestId) return;
      try {
        const currentUid = user?._id || user?.id;
        const effectivePeerId = resolveEffectivePeerId();
        const data = await messageService.getUnifiedMessages({
          requestId,
          requestIds: unifiedRequestIdsRef.current,
          peerId: effectivePeerId,
          userId: currentUid,
        });
        if (currentUid) {
          messageService
            .markAsRead(requestId, currentUid, unifiedRequestIdsRef.current)
            .catch(() => {});
        }
        if (isMounted && Array.isArray(data) && data.length === 0) {
          setMessages((prev) => prev.filter((p) => String(p.id).startsWith('temp-')));
        } else if (isMounted && Array.isArray(data) && data.length > 0) {
          const formatted = data.map((m) => {
            const isMine = currentUid
              ? String(m.senderId) === String(currentUid)
              : m.senderRole === 'requester';
            return {
              id: String(m._id || m.id),
              sender: isMine ? 'user' : 'helper',
              senderName:
                m.senderName ||
                (isMine
                  ? t('chat.youLabel')
                  : paramPeerName || t('chat.helperRoleLabel')),
              senderAvatar: m.senderAvatar || '',
              text: m.text,
              createdAt: m.createdAt || new Date().toISOString(),
            };
          });

          const latest = formatted[formatted.length - 1];
          if (
            hasHydratedChatRef.current &&
            latest &&
            latest.sender === 'helper' &&
            lastSeenMsgIdRef.current &&
            lastSeenMsgIdRef.current !== latest.id
          ) {
            showInlineLivePopup(latest);
          }

          if (latest?.id) {
            lastSeenMsgIdRef.current = latest.id;
          }
          hasHydratedChatRef.current = true;

          setMessages((prev) => {
            const nowMs = Date.now();
            // Prune stale entries > 15s from recent sent guard
            recentlySentMsgsRef.current.forEach((entry, key) => {
              if (nowMs - entry.sentAt > 15000) {
                recentlySentMsgsRef.current.delete(key);
              }
            });

            const formattedIds = new Set(formatted.map((m) => m.id));
            const preservedRecent = [];
            recentlySentMsgsRef.current.forEach((entry, key) => {
              if (!formattedIds.has(key)) {
                preservedRecent.push(entry.msg);
              } else {
                recentlySentMsgsRef.current.delete(key);
              }
            });

            // Preserve any unconfirmed optimistic temp messages so fast polling never drops them mid-flight
            const pendingTemps = prev.filter((p) => {
              if (!String(p.id).startsWith('temp-')) return false;
              const pTime = new Date(p.createdAt || 0).getTime();
              return !formatted.some(
                (srv) =>
                  srv.sender === p.sender &&
                  String(srv.text || '').trim() === String(p.text || '').trim() &&
                  Math.abs(new Date(srv.createdAt || 0).getTime() - pTime) < 30000
              );
            });
            const mergedList = [...formatted, ...preservedRecent, ...pendingTemps];
            const changed =
              mergedList.length !== prev.length ||
              mergedList.some((item, idx) => prev[idx]?.id !== item.id);
            if (changed) {
              if (latest && latest.sender === 'helper') {
                setIsTyping(false);
              }
              return mergedList;
            }
            return prev;
          });
        }
      } catch (err) {}
    }

    loadChatRef.current = loadChatMessages;
    discoverAllPeerThreads().then(() => {
      if (isMounted) loadChatMessages();
    });
    loadChatMessages();

    const unsubMsg = subscribeRealtimeEvents((evt) => {
      if (!isMounted || !evt) return;
      const kind = evt.data?.kind || evt.type;
      if (kind === 'NEW_MESSAGE') {
        loadChatMessages();
      }
    });

    const interval = setInterval(loadChatMessages, 1500);
    return () => {
      isMounted = false;
      unsubMsg();
      clearInterval(interval);
      if (livePopupTimerRef.current) clearTimeout(livePopupTimerRef.current);
    };
  }, [
    requestId,
    paramPeerId,
    paramPeerPhone,
    paramPeerName,
    paramPeerRequestIds,
    orderDetails?.assignedExecutorId,
    orderDetails?.requesterId,
    user?._id,
    user?.id,
    user?.phone,
    user?.role,
    showInlineLivePopup,
    t,
  ]);

  // Auto-scroll straight to Chat Container when opened from MessagesScreen or a Live Message Popup
  useEffect(() => {
    if (!focusChat && !fromToastAt) return;
    const timer = setTimeout(() => {
      if (mainScrollRef.current && chatSectionYRef.current > 0) {
        mainScrollRef.current.scrollTo({
          y: Math.max(0, chatSectionYRef.current - 12),
          animated: true,
        });
      }
      chatScrollRef.current?.scrollToEnd({ animated: true });
    }, 280);
    return () => clearTimeout(timer);
  }, [focusChat, fromToastAt, requestId]);

  // NLP Anti-Circumvention Rule (Phone / WhatsApp / Cash Off-Platform Shield)
  const phoneOrOffPlatformRegex = /(\+?\d{8,14}|واتس|whatsapp|فون|رقمي|كاش برة|نتحاسب برة|cash outside|call me|phone number)/i;

  const handleSendMessage = async (textToSend) => {
    const text = textToSend || inputText;
    const trimmed = text.trim();
    if (!trimmed) return;

    // Fast Client-side & Server-side NLP Shield Check
    if (phoneOrOffPlatformRegex.test(trimmed)) {
      setSecurityAlert(true);
      return;
    }

    setSecurityAlert(false);
    const nowIso = new Date().toISOString();
    const tempId = 'temp-' + Date.now();
    const newMsg = {
      id: tempId,
      sender: 'user',
      senderName: user?.name || t('chat.youLabel'),
      text: trimmed,
      createdAt: nowIso,
    };
    setMessages((prev) => [...prev, newMsg]);
    if (!textToSend) setInputText('');
    setIsTyping(true);
    setTimeout(() => chatScrollRef.current?.scrollToEnd({ animated: true }), 60);

    try {
      const currentUid = user?._id || user?.id || user?.phone || '';
      const isExecutorUser = user?.role === 'craftsman';
      const resolvedRecipientId =
        paramPeerId ||
        (isExecutorUser
          ? orderDetails?.requester?._id || orderDetails?.requesterId || ''
          : orderDetails?.assignedExecutor?._id || orderDetails?.assignedExecutorId || '');
      const resolvedRecipientName =
        paramPeerName ||
        (isExecutorUser
          ? orderDetails?.requester?.name || orderDetails?.requesterName || t('chat.userRoleLabel')
          : orderDetails?.assignedExecutor?.name || orderDetails?.assignedExecutorName || t('chat.helperRoleLabel'));

      const savedMsg = await messageService.sendMessage({
        requestId,
        senderId: currentUid,
        senderName: user?.name || t('chat.userRoleLabel'),
        senderAvatar: user?.avatar || '',
        senderRole: isExecutorUser ? 'executor' : 'requester',
        recipientId: resolvedRecipientId,
        recipientName: resolvedRecipientName,
        text: trimmed,
      });

      if (savedMsg && (savedMsg._id || savedMsg.id)) {
        const realId = String(savedMsg._id || savedMsg.id);
        const confirmedMsg = { ...newMsg, id: realId };
        recentlySentMsgsRef.current.set(realId, { msg: confirmedMsg, sentAt: Date.now() });
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? confirmedMsg : m))
        );
      }

      // Sync promptly after send and after simulated reply window
      setTimeout(() => {
        if (loadChatRef.current) loadChatRef.current();
      }, 300);
      setTimeout(() => {
        if (loadChatRef.current) loadChatRef.current();
      }, 1350);

      // Safety timeout to reset typing if response delayed
      setTimeout(() => {
        setIsTyping(false);
      }, 5000);
    } catch (err) {
      setIsTyping(false);
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      if (err.message && (err.message.includes('حجب') || err.message.includes('blocked'))) {
        setSecurityAlert(true);
      } else if (!textToSend) {
        setInputText((prev) => (prev ? prev : trimmed));
      }
    }
  };

  // Instant Stage Advance Handler
  const handleAdvanceStage = async () => {
    const current = orderDetails?.status || 'assigned';
    let next = 'in_progress';
    if (current === 'open' || current === 'assigned') {
      next = 'in_progress';
    } else if (current === 'in_progress') {
      next = 'completed';
    } else {
      next = 'completed';
    }

    try {
      if (requestId) {
        await requestService.updateStatus(requestId, next);
        setOrderDetails((prev) => (prev ? { ...prev, status: next } : { status: next }));
        if (next === 'completed') {
          setCompletionModalVisible(true);
        }
      }
    } catch (e) {}
  };

  // Determine exact viewer role from real backend Request ownership & assignment
  const isExecutorViewer = useMemo(() => {
    const uid = user?._id || user?.id ? String(user._id || user.id) : '';
    const uPhone = user?.phone ? String(user.phone) : '';
    const execUid = String(
      orderDetails?.assignedExecutor?._id ||
        orderDetails?.assignedExecutor ||
        orderDetails?.assignedExecutorId ||
        orderDetails?.acceptedOffer?.executorId ||
        ''
    );
    const execPhone = String(
      orderDetails?.assignedExecutor?.phone ||
        orderDetails?.assignedExecutorPhone ||
        orderDetails?.acceptedOffer?.executorPhone ||
        ''
    );
    const reqUid = String(
      orderDetails?.requester?._id ||
        orderDetails?.requester ||
        orderDetails?.requesterId ||
        ''
    );
    const reqPhone = String(
      orderDetails?.requester?.phone || orderDetails?.requesterPhone || ''
    );

    const matchesExecutor = Boolean(
      (uid && execUid && uid === execUid) || (uPhone && execPhone && uPhone === execPhone)
    );
    const matchesRequester = Boolean(
      (uid && reqUid && uid === reqUid) || (uPhone && reqPhone && uPhone === reqPhone)
    );
    if (matchesExecutor) return true;
    if (matchesRequester) return false;
    return user?.role === 'craftsman';
  }, [user?._id, user?.id, user?.phone, user?.role, orderDetails]);

  // Live Status Calculations (100% Real Backend Telemetry)
  const currentStatus = orderDetails?.status || 'assigned';
  const isAssigned = currentStatus === 'assigned' || currentStatus === 'in_progress' || currentStatus === 'completed';
  const isInProgress = currentStatus === 'in_progress' || currentStatus === 'completed';
  const isCompleted = currentStatus === 'completed';

  const statusLabel = useMemo(() => {
    if (currentStatus === 'open') return t('order.statusPending');
    if (currentStatus === 'in_progress') return t('order.statusInProgress');
    if (currentStatus === 'completed') return t('order.statusCompleted');
    return isExecutorViewer ? t('order.executorStatusEnRoute') : t('order.statusDispatched');
  }, [currentStatus, isExecutorViewer, t]);

  const pinCode = useMemo(() => {
    if (orderDetails?.securityPin) return String(orderDetails.securityPin);
    if (requestId) {
      const hash = Math.abs(
        requestId.split('').reduce((acc, char) => (acc << 5) - acc + char.charCodeAt(0), 0)
      );
      return String((hash % 9000) + 1000);
    }
    return '4829';
  }, [orderDetails, requestId]);

  const realEtaVal =
    orderDetails?.assignedDurationMin ??
    orderDetails?.acceptedOffer?.estimatedArrivalMinutes ??
    orderDetails?.acceptedOffer?.etaMinutes ??
    null;
  const realDistVal =
    orderDetails?.assignedRoadDistanceKm ??
    orderDetails?.acceptedOffer?.distanceKm ??
    null;
  const etaMinutes = realEtaVal !== null && realEtaVal !== undefined ? String(realEtaVal) : '—';
  const distanceKm = realDistVal !== null && realDistVal !== undefined ? String(realDistVal) : '—';
  const agreedPrice =
    orderDetails?.finalPrice ??
    orderDetails?.acceptedOffer?.price ??
    route?.params?.price ??
    orderDetails?.budget?.min ??
    150;
  const reqCoords = orderDetails?.location?.coordinates;
  const reqLat = Array.isArray(reqCoords) && reqCoords.length >= 2 ? Number(reqCoords[1]) : route?.params?.lat ?? null;
  const reqLng = Array.isArray(reqCoords) && reqCoords.length >= 2 ? Number(reqCoords[0]) : route?.params?.lng ?? null;
  const locationRoad = orderDetails?.location?.addressName || orderDetails?.addressName || t('order.currentRoad');

  // Resolve real counterpart (client when executor views; helper when requester views)
  const counterpart = useMemo(() => {
    const reqUser = orderDetails?.requester && typeof orderDetails.requester === 'object'
      ? orderDetails.requester
      : null;
    const execUser = orderDetails?.assignedExecutor && typeof orderDetails.assignedExecutor === 'object'
      ? orderDetails.assignedExecutor
      : null;
    const latestIncoming = [...messages].reverse().find((m) => m.sender === 'helper');

    if (isExecutorViewer) {
      const avatar =
        paramPeerAvatar ||
        reqUser?.avatar ||
        orderDetails?.requesterAvatar ||
        latestIncoming?.senderAvatar ||
        '';
      const name =
        paramPeerName ||
        reqUser?.name ||
        orderDetails?.requesterName ||
        latestIncoming?.senderName ||
        t('orderDetails.requesterLabel');
      const phone =
        paramPeerPhone ||
        reqUser?.phone ||
        orderDetails?.requesterPhone ||
        '';
      const ratingVal =
        paramPeerRating ??
        reqUser?.rating?.average ??
        null;
      const completedVal =
        paramPeerCompleted ??
        reqUser?.completedTasksCount ??
        reqUser?.rating?.count ??
        null;

      return {
        name,
        avatar,
        specialty: t('order.clientRoleBadge'),
        rating: ratingVal !== null ? Number(ratingVal).toFixed(1) : '—',
        completedCount: completedVal !== null ? String(completedVal) : '—',
        phone,
      };
    }

    const avatar =
      paramPeerAvatar ||
      execUser?.avatar ||
      orderDetails?.assignedExecutorAvatar ||
      orderDetails?.acceptedOffer?.executorAvatar ||
      latestIncoming?.senderAvatar ||
      '';
    const name =
      paramPeerName ||
      execUser?.name ||
      orderDetails?.assignedExecutorName ||
      orderDetails?.acceptedOffer?.executorName ||
      latestIncoming?.senderName ||
      t('chat.helperRoleLabel');
    const specialty =
      paramPeerSpecialty ||
      execUser?.craftsmanProfile?.professionLabelAr ||
      (Array.isArray(execUser?.skills) && execUser.skills[0]) ||
      t('chat.helperRoleLabel');
    const ratingVal =
      paramPeerRating ??
      execUser?.rating?.average ??
      orderDetails?.assignedExecutorRating ??
      orderDetails?.acceptedOffer?.executorRating ??
      null;
    const completedVal =
      paramPeerCompleted ??
      execUser?.completedTasksCount ??
      execUser?.rating?.count ??
      null;
    const phone =
      paramPeerPhone ||
      execUser?.phone ||
      orderDetails?.assignedExecutorPhone ||
      orderDetails?.acceptedOffer?.executorPhone ||
      '';

    return {
      name,
      avatar,
      specialty,
      rating: ratingVal !== null ? Number(ratingVal).toFixed(1) : '—',
      completedCount: completedVal !== null ? String(completedVal) : '—',
      phone,
    };
  }, [
    isExecutorViewer,
    orderDetails,
    messages,
    paramPeerAvatar,
    paramPeerName,
    paramPeerSpecialty,
    paramPeerRating,
    paramPeerCompleted,
    paramPeerPhone,
    t,
  ]);

  useEffect(() => {
    setPeerAvatarFailed(false);
  }, [counterpart.avatar]);

  const BackChevron = isRTL ? ChevronRight : ChevronLeft;

  const renderMessageBubbleList = (isFullScreen = false) => {
    if (messages.length === 0) {
      return (
        <View style={[styles.emptyChatBox, isFullScreen && styles.emptyChatBoxFull]}>
          <View style={styles.emptyChatIconCircle}>
            <MessageCircle size={26} color={colors.primary} strokeWidth={2.2} />
          </View>
          <Text style={styles.emptyChatTitle}>{t('chat.emptyChatTitle')}</Text>
          <Text style={styles.emptyChatSubtitle}>{t('chat.emptyChatSubtitle')}</Text>
        </View>
      );
    }

    return messages.map((msg, index) => {
      const isUser = msg.sender === 'user';
      const prevMsg = index > 0 ? messages[index - 1] : null;
      const sameSenderAsPrev = Boolean(prevMsg && prevMsg.sender === msg.sender);
      const meta = formatMessageMeta(msg.createdAt, t, locale);
      const prevMeta = prevMsg ? formatMessageMeta(prevMsg.createdAt, t, locale) : null;
      const showDayDivider = !prevMeta || prevMeta.dayKey !== meta.dayKey;

      return (
        <React.Fragment key={msg.id}>
          {showDayDivider ? (
            <View style={styles.dayDividerWrap}>
              <View style={styles.dayDividerLine} />
              <View style={styles.dayDividerPill}>
                <Text style={styles.dayDividerText}>{meta.dividerLabel}</Text>
              </View>
              <View style={styles.dayDividerLine} />
            </View>
          ) : null}

          <View
            style={[
              styles.messageRow,
              isUser ? styles.userMessageRow : styles.helperMessageRow,
              sameSenderAsPrev && styles.messageRowGrouped,
            ]}
          >
            {!isUser ? (
              <View style={styles.msgPeerAvatarWrap}>
                {(msg.senderAvatar || counterpart.avatar) && !failedMsgAvatars[msg.id] ? (
                  <Image
                    source={{ uri: msg.senderAvatar || counterpart.avatar }}
                    style={styles.msgPeerAvatarImg}
                    onError={() =>
                      setFailedMsgAvatars((prev) => ({
                        ...prev,
                        [msg.id]: true,
                      }))
                    }
                  />
                ) : (
                  <Text style={styles.msgPeerAvatarInitial}>
                    {(msg.senderName || counterpart.name || 'K').charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
            ) : null}

            <View
              style={[
                styles.messageBubble,
                isUser ? styles.userBubble : styles.helperBubble,
              ]}
            >
              {!isUser && !sameSenderAsPrev ? (
                <Text
                  style={[
                    styles.senderNameLabel,
                    styles.helperSenderLabel,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {msg.senderName || counterpart.name || t('chat.helperRoleLabel')}
                </Text>
              ) : null}

              <Text
                style={[
                  styles.messageText,
                  isUser ? styles.userMessageText : styles.helperMessageText,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {msg.text}
              </Text>

              <View
                style={[
                  styles.messageMetaFooter,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Text
                  style={[
                    styles.messageTime,
                    isUser ? styles.userMessageTime : styles.helperMessageTime,
                  ]}
                >
                  {meta.bubbleTime}
                </Text>
                {isUser ? (
                  <CheckCheck
                    size={13}
                    color={colors.primaryBg}
                    strokeWidth={2.3}
                  />
                ) : null}
              </View>
            </View>
          </View>
        </React.Fragment>
      );
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', ...(isChatOnlyMode ? ['bottom'] : [])]}>
      {isChatOnlyMode ? (
        /* ==============================================================
           DEDICATED EXECUTIVE CHAT VIEW (Clean Conversations Workspace)
        ============================================================== */
        <View style={styles.chatOnlyWrapper}>
          {/* 1. Sleek Top Conversation Header with Small Expandable Details Button */}
          <View
            style={[
              styles.chatTopBar,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('actions.back')}
              onPress={() => {
                if (navigation.canGoBack()) navigation.goBack();
                else navigation.navigate('Messages');
              }}
              style={({ pressed }) => [
                styles.chatTopBackBtn,
                pressed && styles.quickReplyChipPressed,
              ]}
            >
              <BackChevron size={22} color={colors.textPrimary} strokeWidth={2.4} />
            </Pressable>

            <View
              style={[
                styles.chatTopIdentity,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <View style={styles.chatTopAvatarWrap}>
                {counterpart.avatar && !peerAvatarFailed ? (
                  <Image
                    source={{ uri: counterpart.avatar }}
                    style={styles.chatTopAvatarImg}
                    onError={() => setPeerAvatarFailed(true)}
                  />
                ) : (
                  <Text style={styles.chatTopAvatarInitial}>
                    {counterpart.name.charAt(0).toUpperCase()}
                  </Text>
                )}
                <View style={styles.chatTopOnlineDot} />
              </View>

              <View
                style={[
                  styles.chatTopTextCol,
                  { alignItems: isRTL ? 'flex-end' : 'flex-start' },
                ]}
              >
                <Text style={styles.chatTopName} numberOfLines={1}>
                  {counterpart.name}
                </Text>
                <Text style={styles.chatTopSub} numberOfLines={1}>
                  {orderDetails?.title || serviceName} · {statusLabel}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.chatTopActions,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              {counterpart.phone ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    isExecutorViewer
                      ? t('order.callClientAction')
                      : t('order.callHelperAction')
                  }
                  onPress={() =>
                    Linking.openURL(`tel:${counterpart.phone}`).catch(() => {})
                  }
                  style={({ pressed }) => [
                    styles.chatTopCallBtn,
                    pressed && styles.quickReplyChipPressed,
                  ]}
                >
                  <PhoneCall size={17} color={colors.primary} strokeWidth={2.2} />
                </Pressable>
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('chat.toggleOrderDetailsBtn')}
                accessibilityState={{ expanded: chatDetailsExpanded }}
                onPress={() => setChatDetailsExpanded((prev) => !prev)}
                style={({ pressed }) => [
                  styles.chatDetailsToggleBtn,
                  chatDetailsExpanded && styles.chatDetailsToggleBtnActive,
                  pressed && styles.quickReplyChipPressed,
                ]}
              >
                <Info
                  size={15}
                  color={chatDetailsExpanded ? colors.textInverse : colors.primaryDark}
                  strokeWidth={2.2}
                />
                <Text
                  style={[
                    styles.chatDetailsToggleText,
                    chatDetailsExpanded && styles.chatDetailsToggleTextActive,
                  ]}
                >
                  {chatDetailsExpanded
                    ? t('chat.hideOrderDetailsBtn')
                    : t('chat.toggleOrderDetailsBtn')}
                </Text>
                {chatDetailsExpanded ? (
                  <ChevronUp
                    size={14}
                    color={colors.textInverse}
                    strokeWidth={2.3}
                  />
                ) : (
                  <ChevronDown
                    size={14}
                    color={colors.primaryDark}
                    strokeWidth={2.3}
                  />
                )}
              </Pressable>
            </View>
          </View>

          {/* 2. Collapsible Quick Order Brief (Only shown when small top button is tapped) */}
          {chatDetailsExpanded ? (
            <View style={styles.chatExpandableBrief}>
              <View
                style={[
                  styles.chatBriefTopRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Text style={styles.chatBriefTitle}>
                  {t('chat.orderDetailsPanelTitle')}
                </Text>
                <Text style={styles.chatBriefPrice}>
                  {agreedPrice} {t('publishRequest.currencyEgp')}
                </Text>
              </View>

              <View
                style={[
                  styles.chatBriefStatsRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <View style={styles.chatBriefChip}>
                  <Clock size={12} color={colors.primaryDark} strokeWidth={2.2} />
                  <Text style={styles.chatBriefChipText}>
                    {etaMinutes} {t('order.minutes')}
                  </Text>
                </View>
                <View style={styles.chatBriefChip}>
                  <MapPin size={12} color={colors.primaryDark} strokeWidth={2.2} />
                  <Text style={styles.chatBriefChipText}>
                    {distanceKm} {t('order.distance')}
                  </Text>
                </View>
                {!isExecutorViewer ? (
                  <View style={styles.chatBriefChip}>
                    <KeyRound size={12} color={colors.primaryDark} strokeWidth={2.2} />
                    <Text style={styles.chatBriefChipText}>
                      PIN: {pinCode}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text
                style={[
                  styles.chatBriefAddress,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
                numberOfLines={2}
              >
                {locationRoad}
                {orderDetails?.description ? ` — ${orderDetails.description}` : ''}
              </Text>

              <View
                style={[
                  styles.chatBriefBtnRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('order.navigateMapAction')}
                  onPress={() =>
                    navigation.navigate('Map', {
                      selectedRequestId: String(requestId),
                      targetLocation:
                        Number.isFinite(reqLat) && Number.isFinite(reqLng)
                          ? [reqLat, reqLng]
                          : undefined,
                      autoStartRoute: true,
                    })
                  }
                  style={styles.chatBriefSecondaryBtn}
                >
                  <Navigation size={14} color={colors.primaryDark} strokeWidth={2.2} />
                  <Text style={styles.chatBriefSecondaryBtnText}>
                    {t('order.navigateMapAction')}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('chat.openFullMissionBtn')}
                  onPress={() => {
                    setChatDetailsExpanded(false);
                    setIsChatOnlyMode(false);
                  }}
                  style={styles.chatBriefPrimaryBtn}
                >
                  <FileText size={14} color={colors.textInverse} strokeWidth={2.2} />
                  <Text style={styles.chatBriefPrimaryBtnText}>
                    {t('chat.openFullMissionBtn')}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* 3. Subtle Single-Line Safety Strip */}
          <View
            style={[
              styles.chatShieldSlim,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <ShieldCheck size={14} color={colors.status.success} strokeWidth={2.2} />
            <Text style={styles.chatShieldSlimText} numberOfLines={1}>
              {t('chat.shieldCompactNotice')}
            </Text>
            <View style={styles.liveBadgeRow}>
              <View style={styles.livePulsingDot} />
              <Text style={styles.liveBadgeText}>{t('chat.liveIndicator')}</Text>
            </View>
          </View>

          {securityAlert ? (
            <View style={[styles.violationCard, { marginHorizontal: spacing.gutter, marginBottom: spacing.xs }]}>
              <Text style={styles.violationText}>{t('chat.violationAlert')}</Text>
            </View>
          ) : null}

          {livePopupMsg ? (
            <Animated.View
              style={[
                styles.livePopupBanner,
                {
                  marginHorizontal: spacing.gutter,
                  opacity: livePopupOpacity,
                  transform: [{ translateY: livePopupSlide }],
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('chat.newMessagePopup')}
                onPress={() => {
                  setLivePopupMsg(null);
                  chatScrollRef.current?.scrollToEnd({ animated: true });
                }}
                style={[
                  styles.livePopupInner,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <View style={styles.livePopupDot} />
                <View style={styles.livePopupTextCol}>
                  <Text numberOfLines={1} style={styles.livePopupSnippet}>
                    {livePopupMsg.senderName}: {livePopupMsg.text}
                  </Text>
                </View>
              </Pressable>
            </Animated.View>
          ) : null}

          {/* 4. Full-Height Executive Conversation Stream */}
          <ScrollView
            ref={chatScrollRef}
            style={styles.chatOnlyMessagesScroll}
            contentContainerStyle={styles.chatOnlyMessagesContent}
            showsVerticalScrollIndicator={true}
            onContentSizeChange={() =>
              chatScrollRef.current?.scrollToEnd({ animated: true })
            }
          >
            {renderMessageBubbleList(true)}

            {isTyping ? (
              <View style={styles.typingIndicatorRow}>
                <View style={styles.typingDot} />
                <Text style={styles.typingText}>{t('chat.typingIndicator')}</Text>
              </View>
            ) : null}
          </ScrollView>

          {/* 5. Docked Quick Replies & Sleek Input Composer */}
          <View style={styles.chatComposerDock}>
            <ScrollView
              horizontal={true}
              showsHorizontalScrollIndicator={false}
              style={styles.quickRepliesScroll}
              contentContainerStyle={styles.quickRepliesContent}
            >
              {[t('chat.quickReply1'), t('chat.quickReply2'), t('chat.quickReply3')].map(
                (qr, idx) => (
                  <Pressable
                    key={idx}
                    accessibilityRole="button"
                    accessibilityLabel={qr}
                    onPress={() => handleSendMessage(qr)}
                    style={({ pressed }) => [
                      styles.quickReplyChip,
                      pressed && styles.quickReplyChipPressed,
                    ]}
                  >
                    <Text style={styles.quickReplyText}>{qr}</Text>
                  </Pressable>
                )
              )}
            </ScrollView>

            <View
              style={[
                styles.inputRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <TextInput
                style={[
                  styles.chatOnlyTextInput,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
                placeholder={t('chat.inputPlaceholder')}
                placeholderTextColor={colors.textMuted}
                value={inputText}
                multiline={true}
                returnKeyType="send"
                onSubmitEditing={() => handleSendMessage()}
                onChangeText={(text) => {
                  setInputText(text);
                  if (securityAlert) setSecurityAlert(false);
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('chat.sendButton')}
                onPress={() => handleSendMessage()}
                style={({ pressed }) => [
                  styles.chatOnlySendBtn,
                  pressed && styles.sendButtonPressed,
                ]}
              >
                <Send size={18} color={colors.textInverse} strokeWidth={2.4} />
              </Pressable>
            </View>
          </View>
        </View>
      ) : (
        <>
          <Header
            title={orderDetails?.title || serviceName}
            subtitle={
              isExecutorViewer
                ? t('order.executorScreenSubtitle')
                : t('order.screenTitle')
            }
            showBack={true}
            onBack={() => navigation.navigate('Home')}
            showLanguageSwitch={true}
          />

          <ScrollView
            ref={mainScrollRef}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
        {/* Executor Mission Header Banner (Distinct Role Experience) */}
        {isExecutorViewer ? (
          <View style={styles.executorHeroCard}>
            <View
              style={[
                styles.executorHeroTopRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <View
                style={{
                  flex: 1,
                  alignItems: isRTL ? 'flex-end' : 'flex-start',
                  gap: 3,
                }}
              >
                <Text style={styles.executorHeroTitle}>
                  {t('order.executorRoleBannerTitle')}
                </Text>
                <Text style={styles.executorHeroSub}>
                  {t('order.executorRoleBannerSub')}
                </Text>
              </View>
              <View style={styles.executorPayoutPill}>
                <Text style={styles.executorPayoutLabel}>
                  {t('order.agreedPayoutLabel')}
                </Text>
                <Text style={styles.executorPayoutValue}>
                  {agreedPrice} {t('publishRequest.currencyEgp')}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.executorQuickBtnRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('order.navigateMapAction')}
                onPress={() =>
                  navigation.navigate('Map', {
                    selectedRequestId: String(requestId),
                    targetLocation:
                      Number.isFinite(reqLat) && Number.isFinite(reqLng)
                        ? [reqLat, reqLng]
                        : undefined,
                    autoStartRoute: true,
                  })
                }
                style={({ pressed }) => [
                  styles.executorMapBtn,
                  pressed && styles.quickReplyChipPressed,
                ]}
              >
                <Navigation size={16} color={colors.textInverse} strokeWidth={2.2} />
                <Text style={styles.executorMapBtnText}>
                  {t('order.navigateMapAction')}
                </Text>
              </Pressable>

              {counterpart.phone ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('order.callClientAction')}
                  onPress={() =>
                    Linking.openURL(`tel:${counterpart.phone}`).catch(() => {})
                  }
                  style={({ pressed }) => [
                    styles.executorCallBtn,
                    pressed && styles.quickReplyChipPressed,
                  ]}
                >
                  <PhoneCall size={16} color={colors.primaryDark} strokeWidth={2.2} />
                  <Text style={styles.executorCallBtnText}>
                    {t('order.callClientAction')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Real-time Status Card */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeaderRow}>
            <View style={styles.statusBadge}>
              <View style={styles.pulsingDot} />
              <Text style={styles.statusBadgeText}>{statusLabel}</Text>
            </View>
            <View style={styles.etaContainer}>
              <Clock size={16} color={colors.accent} strokeWidth={2.4} />
              <Text style={styles.etaText}>
                {t('order.eta')}: {etaMinutes} {t('order.minutes')}
              </Text>
            </View>
          </View>

          {/* Distance Indicator */}
          <View style={styles.distanceRow}>
            <MapPin size={16} color={colors.textSecondary} strokeWidth={2.2} />
            <Text style={styles.distanceText}>
              {isExecutorViewer ? t('order.distanceFromMeLabel') : t('order.awayFromYou')}{' '}
              {distanceKm} {t('order.distance')} · {locationRoad}
            </Text>
          </View>

          {/* Stepper Progress */}
          <View style={styles.timelineRow}>
            {/* Step 1: Dispatched */}
            <View style={isAssigned ? styles.timelineStepActive : styles.timelineStep}>
              {isAssigned ? (
                <CheckCircle2 size={16} color={colors.status.success} strokeWidth={2.4} />
              ) : (
                <View style={styles.stepDotPending} />
              )}
              <Text style={isAssigned ? styles.timelineStepTextActive : styles.timelineStepText}>
                {t('order.timelineDispatched')}
              </Text>
            </View>

            <View style={[styles.timelineConnector, isInProgress && styles.timelineConnectorActive]} />

            {/* Step 2: Working */}
            <View style={isInProgress ? styles.timelineStepActive : styles.timelineStep}>
              {isInProgress ? (
                <CheckCircle2 size={16} color={colors.status.success} strokeWidth={2.4} />
              ) : (
                <View style={styles.stepDotPending} />
              )}
              <Text style={isInProgress ? styles.timelineStepTextActive : styles.timelineStepText}>
                {t('order.timelineWorking')}
              </Text>
            </View>

            <View style={[styles.timelineConnector, isCompleted && styles.timelineConnectorActive]} />

            {/* Step 3: Done */}
            <View style={isCompleted ? styles.timelineStepActive : styles.timelineStep}>
              {isCompleted ? (
                <CheckCircle2 size={16} color={colors.status.success} strokeWidth={2.4} />
              ) : (
                <View style={styles.stepDotPending} />
              )}
              <Text style={isCompleted ? styles.timelineStepTextActive : styles.timelineStepText}>
                {t('order.timelineDone')}
              </Text>
            </View>
          </View>
        </View>

        {/* Executor Detailed Backend Mission Specifications Card */}
        {isExecutorViewer && orderDetails ? (
          <View style={styles.executorDetailsCard}>
            <View
              style={[
                styles.executorDetailsHeader,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <View
                style={[
                  styles.executorDetailsTitleWrap,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <FileText size={17} color={colors.primaryDark} strokeWidth={2.2} />
                <Text style={styles.executorDetailsTitle}>
                  {t('order.requestDetailsTitle')}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isPlayingBriefTts
                    ? t('orderDetails.stopTts')
                    : t('orderDetails.listenTts')
                }
                onPress={() => {
                  if (isPlayingBriefTts) {
                    stopSpeaking();
                    setIsPlayingBriefTts(false);
                    return;
                  }
                  const speech = buildTitleAndDescriptionSpeech(
                    orderDetails.title || serviceName,
                    orderDetails.description || '',
                    t('orderDetails.ttsTitlePrefix'),
                    t('orderDetails.ttsDescPrefix')
                  );
                  if (!speech.trim()) return;
                  setIsPlayingBriefTts(true);
                  speakText(speech, {
                    onEnd: () => setIsPlayingBriefTts(false),
                    onError: () => setIsPlayingBriefTts(false),
                  });
                }}
                style={[
                  styles.executorTtsBtn,
                  isPlayingBriefTts && styles.executorTtsBtnActive,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {isPlayingBriefTts ? (
                  <VolumeX size={13} color={colors.textInverse} strokeWidth={2.2} />
                ) : (
                  <Volume2 size={13} color={colors.primary} strokeWidth={2.2} />
                )}
                <Text
                  style={[
                    styles.executorTtsBtnText,
                    isPlayingBriefTts && styles.executorTtsBtnTextActive,
                  ]}
                >
                  {isPlayingBriefTts
                    ? t('orderDetails.stopTts')
                    : t('orderDetails.listenTts')}
                </Text>
              </Pressable>
            </View>

            {orderDetails.description ? (
              <Text
                style={[
                  styles.executorDescriptionText,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {orderDetails.description}
              </Text>
            ) : null}

            <View style={styles.executorSpecsGrid}>
              <View style={styles.executorSpecItem}>
                <Text style={styles.executorSpecLabel}>
                  {t('order.urgencyLabel')}
                </Text>
                <Text style={styles.executorSpecValue}>
                  {orderDetails.urgency === 'immediate'
                    ? t('order.urgencyImmediateVal')
                    : t('order.urgencyNormalVal')}
                </Text>
              </View>
              <View style={styles.executorSpecItem}>
                <Text style={styles.executorSpecLabel}>
                  {t('order.budgetRangeLabel')}
                </Text>
                <Text style={styles.executorSpecValue}>
                  {orderDetails.budget?.min || 100} - {orderDetails.budget?.max || 250}{' '}
                  {t('publishRequest.currencyEgp')}
                </Text>
              </View>
              <View style={styles.executorSpecItem}>
                <Text style={styles.executorSpecLabel}>
                  {t('order.createdAtLabel')}
                </Text>
                <Text style={styles.executorSpecValue}>
                  {orderDetails.createdAt
                    ? new Date(orderDetails.createdAt).toLocaleString('ar-EG', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—'}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.executorMetaLine,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Text style={styles.executorSpecLabel}>
                {t('order.addressExactLabel')}:
              </Text>
              <Text
                style={[
                  styles.executorAddressValue,
                  { textAlign: isRTL ? 'right' : 'left' },
                ]}
              >
                {locationRoad}
              </Text>
            </View>

            {Number.isFinite(reqLat) && Number.isFinite(reqLng) ? (
              <View
                style={[
                  styles.executorMetaLine,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Text style={styles.executorSpecLabel}>
                  {t('order.coordinatesLabel')}:
                </Text>
                <Text style={styles.executorSpecValue}>
                  {reqLat.toFixed(5)}, {reqLng.toFixed(5)}
                </Text>
              </View>
            ) : null}

            {(Array.isArray(orderDetails.images) && orderDetails.images.length > 0) ||
            Boolean(orderDetails.voiceTranscription) ||
            Boolean(orderDetails.voiceNote) ? (
              <View style={styles.executorMediaSection}>
                <Text
                  style={[
                    styles.executorSpecLabel,
                    { textAlign: isRTL ? 'right' : 'left' },
                  ]}
                >
                  {t('order.attachedMediaLabel')}
                </Text>
                {(orderDetails.voiceNote || orderDetails.voiceTranscription || extractedBriefVoice) ? (
                  <View style={styles.executorVoiceWrap}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('orderDetails.extractVoiceTextBtn')}
                      disabled={isExtractingBriefVoice}
                      onPress={async () => {
                        if (isExtractingBriefVoice) return;
                        setIsExtractingBriefVoice(true);
                        setBriefVoiceNotice('');
                        setBriefExtractProgress(t('orderDetails.extractingVoiceText'));
                        try {
                          const rawV = orderDetails.voiceNote;
                          const audioSrc =
                            typeof rawV === 'string'
                              ? rawV
                              : rawV?.audioUri || rawV?.url || rawV?.uri || '';
                          const existingTxt =
                            orderDetails.voiceTranscription ||
                            rawV?.transcription ||
                            rawV?.text ||
                            '';
                          const res = await extractVoiceNoteText({
                            audioUri: audioSrc,
                            existingTranscription: existingTxt,
                            durationSec: Number(rawV?.duration) || 0,
                            locale,
                            onProgress: ({ stage, percent }) => {
                              if (stage === 'loading') {
                                setBriefExtractProgress(
                                  percent > 0
                                    ? `${t('orderDetails.voiceAiLoadingModel')} ${percent}%`
                                    : t('orderDetails.voiceAiLoadingModel')
                                );
                              } else {
                                setBriefExtractProgress(t('orderDetails.voiceAiAnalyzing'));
                              }
                            },
                          });
                          if (res?.text) {
                            setExtractedBriefVoice(res.text);
                            const ordId = orderDetails._id || orderDetails.id;
                            if (ordId && res.text !== existingTxt) {
                              setOrderDetails((prev) =>
                                prev ? { ...prev, voiceTranscription: res.text } : prev
                              );
                              requestService
                                .updateVoiceTranscription(String(ordId), res.text)
                                .catch(() => {});
                            }
                          } else {
                            setBriefVoiceNotice(
                              res?.emptyReason === 'silent_audio'
                                ? t('orderDetails.voiceSilentAudio')
                                : t('orderDetails.noVoiceSpeechCaptured')
                            );
                          }
                        } finally {
                          setIsExtractingBriefVoice(false);
                          setBriefExtractProgress('');
                        }
                      }}
                      style={[
                        styles.executorExtractVoiceBtn,
                        Boolean(extractedBriefVoice) && styles.executorExtractVoiceBtnDone,
                        { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <Mic
                        size={13}
                        color={extractedBriefVoice ? colors.status.success : colors.primary}
                        strokeWidth={2.2}
                      />
                      <Text
                        style={[
                          styles.executorExtractVoiceText,
                          Boolean(extractedBriefVoice) && styles.executorExtractVoiceTextDone,
                        ]}
                      >
                        {isExtractingBriefVoice
                          ? (briefExtractProgress || t('orderDetails.extractingVoiceText'))
                          : extractedBriefVoice
                          ? t('orderDetails.extractedVoiceBadge')
                          : t('orderDetails.extractVoiceTextBtn')}
                      </Text>
                    </Pressable>

                    {(extractedBriefVoice || orderDetails.voiceTranscription) ? (
                      <View style={styles.executorVoiceBox}>
                        <Text
                          style={[
                            styles.executorVoiceText,
                            { textAlign: isRTL ? 'right' : 'left' },
                          ]}
                        >
                          {extractedBriefVoice || orderDetails.voiceTranscription}
                        </Text>
                      </View>
                    ) : briefVoiceNotice ? (
                      <View style={styles.executorVoiceBox}>
                        <Text
                          style={[
                            styles.executorVoiceNoticeText,
                            { textAlign: isRTL ? 'right' : 'left' },
                          ]}
                        >
                          {briefVoiceNotice}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
                {Array.isArray(orderDetails.images) && orderDetails.images.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.executorPhotosRow}
                  >
                    {orderDetails.images.map((imgUri, idx) => (
                      <Pressable
                        key={idx}
                        accessibilityRole="button"
                        accessibilityLabel={`${t('gallery.imageIndex')} ${idx + 1}`}
                        onPress={() => {
                          setBriefGalleryIndex(idx);
                          setBriefGalleryVisible(true);
                        }}
                        style={styles.executorPhotoThumbWrap}
                      >
                        <Image
                          source={{ uri: imgUri }}
                          style={styles.executorPhotoThumb}
                        />
                        <View style={styles.executorPhotoZoomBadge}>
                          <Maximize2 size={10} color={colors.textInverse} strokeWidth={2.2} />
                        </View>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Role-Aware 4-Digit Arrival PIN Card */}
        <View style={styles.pinCard}>
          <View style={styles.pinIconWrapper}>
            <KeyRound size={20} color={colors.accent} strokeWidth={2.4} />
          </View>
          <View style={styles.pinTextWrapper}>
            <Text style={styles.pinTitle}>
              {isExecutorViewer
                ? t('order.executorPinTitle')
                : t('order.arrivalPinTitle')}
            </Text>
            <Text style={styles.pinDesc}>
              {isExecutorViewer
                ? t('order.executorPinDesc')
                : t('order.arrivalPinDesc')}
            </Text>
          </View>
          {!isExecutorViewer ? (
            <View style={styles.pinCodeBox}>
              <Text style={styles.pinCodeText}>{pinCode}</Text>
            </View>
          ) : null}
        </View>

        {/* Role-Aware Counterpart Credentials Card (Client for Executor / Helper for Requester) */}
        <View style={styles.helperCard}>
          {isExecutorViewer ? (
            <Text
              style={[
                styles.executorSectionSubTitle,
                { textAlign: isRTL ? 'right' : 'left' },
              ]}
            >
              {t('order.clientSectionTitle')}
            </Text>
          ) : null}
          <View style={styles.helperHeader}>
            <View style={styles.avatarPlaceholder}>
              {counterpart.avatar && !peerAvatarFailed ? (
                <Image
                  source={{ uri: counterpart.avatar }}
                  style={styles.avatarImg}
                  onError={() => setPeerAvatarFailed(true)}
                />
              ) : (
                <Text style={styles.avatarInitial}>
                  {counterpart.name.charAt(0).toUpperCase()}
                </Text>
              )}
            </View>
            <View style={styles.helperInfo}>
              <Text style={styles.helperName}>
                {counterpart.name}
              </Text>
              <Text style={styles.helperRole}>
                {counterpart.specialty}
              </Text>
              <View style={styles.badgeRow}>
                <Badge
                  label={
                    isExecutorViewer
                      ? t('order.clientRoleBadge')
                      : archetype === 'community'
                      ? t('archetypes.community')
                      : t('archetypes.specialist')
                  }
                  variant={isExecutorViewer || archetype === 'community' ? 'community' : 'specialist'}
                />
                <Badge
                  label={t('archetypes.verifiedIdentity')}
                  variant="verified"
                  style={{ marginLeft: spacing.xs }}
                />
              </View>
            </View>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>
                {counterpart.rating !== '—' ? `${counterpart.rating} / 5.0` : '—'}
              </Text>
              <Text style={styles.metricLabel}>
                {counterpart.completedCount} {t('archetypes.ratingCount')}
              </Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>
                {etaMinutes !== '—' ? `${etaMinutes} ${t('order.minutes')}` : '—'}
              </Text>
              <Text style={styles.metricLabel}>{t('order.eta')}</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>
                {agreedPrice} {t('publishRequest.currencyEgp')}
              </Text>
              <Text style={styles.metricLabel}>
                {t('order.agreedPayoutLabel')}
              </Text>
            </View>
          </View>
        </View>

        {/* NLP Anti-Circumvention Shield Banner */}
        <View style={styles.shieldBanner}>
          <View style={styles.shieldIconWrapper}>
            <ShieldAlert size={20} color={colors.status.warning} strokeWidth={2.4} />
          </View>
          <View style={styles.shieldTextWrapper}>
            <Text style={styles.shieldTitle}>{t('chat.shieldTitle')}</Text>
            <Text style={styles.shieldDesc}>{t('chat.shieldNotice')}</Text>
          </View>
        </View>

        {/* Real-time NLP Violation Warning Alert */}
        {securityAlert ? (
          <View style={styles.violationCard}>
            <Text style={styles.violationText}>
              {t('chat.violationAlert')}
            </Text>
          </View>
        ) : null}

        {/* In-App Coordination Chat */}
        <View
          style={styles.chatContainer}
          onLayout={(e) => {
            chatSectionYRef.current = e.nativeEvent.layout.y;
          }}
        >
          <View
            style={[
              styles.chatHeaderRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <View style={styles.chatHeaderTitleWrap}>
              <Text style={[styles.chatTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                {paramPeerName ? `${t('chat.title')} · ${paramPeerName}` : t('chat.title')}
              </Text>
              <Text style={[styles.chatSubTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                {t('chat.liveSyncLabel')}
              </Text>
            </View>
            <View
              style={[
                styles.chatHeaderBadges,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('chatsInbox.allChatsBtn')}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                onPress={() => navigation.navigate('Messages')}
                style={({ pressed }) => [
                  styles.allChatsQuickBtn,
                  pressed && styles.quickReplyChipPressed,
                ]}
              >
                <MessageCircle size={13} color={colors.primaryDark} strokeWidth={2.2} />
                <Text style={styles.allChatsQuickBtnText}>
                  {t('chatsInbox.allChatsBtn')}
                </Text>
              </Pressable>
              <View style={styles.msgCountPill}>
                <Text style={styles.msgCountText}>
                  {messages.length} {t('chat.messageCountLabel')}
                </Text>
              </View>
              <View style={styles.liveBadgeRow}>
                <View style={styles.livePulsingDot} />
                <Text style={styles.liveBadgeText}>{t('chat.liveIndicator')}</Text>
              </View>
            </View>
          </View>

          {/* Live Real-Time Incoming Message Popup (without page refresh) */}
          {livePopupMsg ? (
            <Animated.View
              style={[
                styles.livePopupBanner,
                {
                  opacity: livePopupOpacity,
                  transform: [{ translateY: livePopupSlide }],
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('chat.newMessagePopup')}
                onPress={() => {
                  setLivePopupMsg(null);
                  chatScrollRef.current?.scrollToEnd({ animated: true });
                }}
                style={[
                  styles.livePopupInner,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <View style={styles.livePopupDot} />
                <View style={styles.livePopupTextCol}>
                  <View
                    style={[
                      styles.livePopupMetaRow,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    ]}
                  >
                    <Text style={styles.livePopupLabel}>{t('chat.newMessagePopup')}</Text>
                    <Text style={styles.livePopupTime}>
                      {formatMessageMeta(livePopupMsg.createdAt, t, locale).fullStamp}
                    </Text>
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.livePopupSnippet,
                      { textAlign: isRTL ? 'right' : 'left' },
                    ]}
                  >
                    {livePopupMsg.senderName}: {livePopupMsg.text}
                  </Text>
                </View>
              </Pressable>
            </Animated.View>
          ) : null}

          {/* Messages Viewport */}
          <View style={styles.messagesCanvas}>
            <ScrollView
              ref={chatScrollRef}
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={true}
              style={styles.messagesScrollView}
              contentContainerStyle={styles.messagesScrollContent}
              onContentSizeChange={() =>
                chatScrollRef.current?.scrollToEnd({ animated: true })
              }
            >
              {renderMessageBubbleList(false)}

              {/* Real-time Typing Indicator */}
              {isTyping ? (
                <View style={styles.typingIndicatorRow}>
                  <View style={styles.typingDot} />
                  <Text style={styles.typingText}>{t('chat.typingIndicator')}</Text>
                </View>
              ) : null}
            </ScrollView>
          </View>

          {/* Quick Replies Bar */}
          <ScrollView
            horizontal={true}
            showsHorizontalScrollIndicator={false}
            style={styles.quickRepliesScroll}
            contentContainerStyle={styles.quickRepliesContent}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chat.quickReply1')}
              onPress={() => handleSendMessage(t('chat.quickReply1'))}
              style={({ pressed }) => [
                styles.quickReplyChip,
                pressed && styles.quickReplyChipPressed,
              ]}
            >
              <Text style={styles.quickReplyText}>{t('chat.quickReply1')}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chat.quickReply2')}
              onPress={() => handleSendMessage(t('chat.quickReply2'))}
              style={({ pressed }) => [
                styles.quickReplyChip,
                pressed && styles.quickReplyChipPressed,
              ]}
            >
              <Text style={styles.quickReplyText}>{t('chat.quickReply2')}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chat.quickReply3')}
              onPress={() => handleSendMessage(t('chat.quickReply3'))}
              style={({ pressed }) => [
                styles.quickReplyChip,
                pressed && styles.quickReplyChipPressed,
              ]}
            >
              <Text style={styles.quickReplyText}>{t('chat.quickReply3')}</Text>
            </Pressable>
          </ScrollView>

          {/* Chat Input */}
          <View
            style={[
              styles.inputRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <TextInput
              style={[
                styles.textInput,
                { textAlign: isRTL ? 'right' : 'left' },
              ]}
              placeholder={t('chat.inputPlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={inputText}
              returnKeyType="send"
              onSubmitEditing={() => handleSendMessage()}
              onChangeText={(text) => {
                setInputText(text);
                if (securityAlert) setSecurityAlert(false);
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chat.sendButton')}
              onPress={() => handleSendMessage()}
              style={({ pressed }) => [
                styles.sendButton,
                pressed && styles.sendButtonPressed,
              ]}
            >
              <Send size={18} color={colors.textInverse} strokeWidth={2.4} />
            </Pressable>
          </View>
        </View>

        {/* Action Buttons: Advance Stage & Support & Complete */}
        <View style={styles.actionColumn}>
          {!isCompleted ? (
            <Button
              label={
                currentStatus === 'assigned' || currentStatus === 'open'
                  ? t('order.stageWorking')
                  : t('order.stageCompleted')
              }
              variant="brand"
              onPress={handleAdvanceStage}
              style={styles.completeTriggerBtn}
            />
          ) : (
            <Button
              label={t('order.downloadInvoiceBtn')}
              variant="brand"
              onPress={() => setInvoiceModalVisible(true)}
              style={styles.completeTriggerBtn}
            />
          )}

          <View style={styles.actionRow}>
            <Button
              label={t('actions.callSupport')}
              variant="outline"
              onPress={() => setHotlinesModalVisible(true)}
              style={styles.actionButton}
            />
            <Button
              label={t('actions.cancelOrder')}
              variant="secondary"
              onPress={() => navigation.navigate('OrderHistory')}
              style={styles.actionButton}
            />
          </View>
        </View>
          </ScrollView>

          {/* Persistent Bottom Tab Bar */}
          <BottomTabBar
            activeTab={focusChat ? 'Messages' : 'OrderHistory'}
            onSelectTab={(tab) => {
              if (tab === 'Home') navigation.navigate('Home');
              if (tab === 'Map') navigation.navigate('Map');
              if (tab === 'OrderHistory') navigation.navigate('OrderHistory');
              if (tab === 'Messages') navigation.navigate('Messages');
              if (tab === 'ActiveOrder') return;
              if (tab === 'UserProfile') navigation.navigate('UserProfile');
            }}
            onCenterPress={() => requireAuth(() => setCreateRequestVisible(true), 'publish')}
          />
        </>
      )}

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

      {/* Emergency Hotlines Modal */}
      <EmergencyHotlinesModal
        visible={hotlinesModalVisible}
        onClose={() => setHotlinesModalVisible(false)}
      />

      {/* Completion & Rating Modal */}
      <CompletionModal
        visible={completionModalVisible}
        requestId={requestId}
        orderTitle={orderDetails?.title || serviceName}
        helperName={orderDetails?.assignedExecutor?.name || orderDetails?.acceptedOffer?.executorName || t('chat.helperRoleLabel')}
        onClose={async () => {
          try {
            await requestService.updateStatus(requestId, 'completed');
          } catch (e) {}
          setCompletionModalVisible(false);
          navigation.navigate('OrderHistory');
        }}
        onViewInvoice={async () => {
          try {
            await requestService.updateStatus(requestId, 'completed');
          } catch (e) {}
          setCompletionModalVisible(false);
          setInvoiceModalVisible(true);
        }}
      />

      {/* Digital Certified Invoice Modal */}
      <DigitalInvoiceModal
        visible={invoiceModalVisible}
        order={{
          id: requestId,
          serviceName: orderDetails?.title || serviceName,
          price: String(orderDetails?.finalPrice || orderDetails?.acceptedOffer?.price || 150),
          invoiceId: `INV-2026-${String(requestId).slice(-4)}`,
          address: orderDetails?.addressName || orderDetails?.location?.addressName || t('defaultAddress'),
          date: new Date().toLocaleDateString('ar-EG'),
          helperName: orderDetails?.assignedExecutor?.name || orderDetails?.acceptedOffer?.executorName || t('chat.helperRoleLabel'),
        }}
        onClose={() => {
          setInvoiceModalVisible(false);
          navigation.navigate('OrderHistory');
        }}
      />

      <ImageGalleryModal
        visible={briefGalleryVisible}
        images={Array.isArray(orderDetails?.images) ? orderDetails.images : []}
        initialIndex={briefGalleryIndex}
        onClose={() => setBriefGalleryVisible(false)}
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
    padding: spacing.gutter,
    paddingBottom: spacing.xxxl,
  },
  statusCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.cardPadding,
    marginBottom: spacing.lg,
  },
  statusHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.infoBg,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.status.infoBorder,
  },
  pulsingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.status.info,
    marginRight: spacing.xs,
  },
  statusBadgeText: {
    ...typography.badge,
    color: colors.status.info,
  },
  etaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.xs,
  },
  etaText: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.primary,
    marginLeft: spacing.xs,
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  distanceText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: spacing.xs,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  timelineStepActive: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timelineStepTextActive: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.status.success,
    marginLeft: 4,
  },
  timelineConnector: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
    marginHorizontal: spacing.xs,
  },
  timelineConnectorActive: {
    backgroundColor: colors.status.success,
  },
  timelineStep: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepDotPending: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.borderStrong,
    marginRight: 4,
  },
  timelineStepText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  pinCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.status.infoBorder,
    padding: spacing.cardPadding,
    marginBottom: spacing.lg,
  },
  pinIconWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.sm,
    backgroundColor: colors.accentBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  pinTextWrapper: {
    flex: 1,
  },
  pinTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 2,
  },
  pinDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  pinCodeBox: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    marginLeft: spacing.sm,
  },
  pinCodeText: {
    ...typography.h3,
    color: colors.textInverse,
    letterSpacing: 2,
    fontWeight: '800',
  },
  helperCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.cardPadding,
    marginBottom: spacing.lg,
  },
  helperHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  avatarPlaceholder: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    ...typography.h3,
    color: colors.textInverse,
  },
  helperInfo: {
    flex: 1,
  },
  helperName: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  helperRole: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricValue: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  metricLabel: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: spacing.minTouchTarget,
    backgroundColor: colors.border,
  },
  shieldBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.status.warningBg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.status.warningBorder,
    padding: spacing.cardPadding,
    marginBottom: spacing.lg,
  },
  shieldIconWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  shieldTextWrapper: {
    flex: 1,
  },
  shieldTitle: {
    ...typography.bodyMedium,
    fontWeight: '700',
    color: colors.status.warning,
    marginBottom: 2,
  },
  shieldDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  violationCard: {
    backgroundColor: colors.status.emergencyBg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
    padding: spacing.cardPadding,
    marginBottom: spacing.lg,
  },
  violationText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.status.emergency,
    lineHeight: 18,
  },
  chatContainer: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.cardPadding,
    marginBottom: spacing.lg,
  },
  chatHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  chatHeaderTitleWrap: {
    flex: 1,
    minWidth: 160,
  },
  chatTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  chatSubTitle: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  chatHeaderBadges: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  msgCountPill: {
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  msgCountText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  liveBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.successBg,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
    gap: 5,
  },
  livePulsingDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.status.success,
  },
  liveBadgeText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.status.success,
  },
  livePopupBanner: {
    marginBottom: spacing.sm,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.md,
  },
  livePopupInner: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: spacing.minTouchTarget,
  },
  livePopupDot: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  livePopupTextCol: {
    flex: 1,
    gap: 2,
  },
  livePopupMetaRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  livePopupLabel: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
  },
  livePopupTime: {
    ...typography.caption,
    color: colors.textMuted,
  },
  livePopupSnippet: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  messagesCanvas: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  messagesScrollView: {
    maxHeight: 340,
  },
  messagesScrollContent: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  emptyChatBox: {
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    gap: spacing.xs,
  },
  emptyChatTitle: {
    ...typography.label,
    color: colors.textPrimary,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyChatSubtitle: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  dayDividerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.xs,
    gap: spacing.sm,
  },
  dayDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dayDividerPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  dayDividerText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  messageRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  msgPeerAvatarWrap: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  msgPeerAvatarImg: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
  },
  msgPeerAvatarInitial: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  userMessageRow: {
    justifyContent: 'flex-end',
  },
  helperMessageRow: {
    justifyContent: 'flex-start',
  },
  typingIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  typingDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  typingText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  messageBubble: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 18,
    maxWidth: '82%',
  },
  userBubble: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  helperBubble: {
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  messageRowGrouped: {
    marginTop: -4,
  },
  senderNameLabel: {
    ...typography.caption,
    fontWeight: '700',
    marginBottom: 4,
  },
  userSenderLabel: {
    color: colors.primaryBg,
    opacity: 0.92,
  },
  helperSenderLabel: {
    color: colors.primary,
  },
  messageText: {
    ...typography.bodyMedium,
    lineHeight: 22,
    marginBottom: 6,
  },
  userMessageText: {
    color: colors.textInverse,
  },
  helperMessageText: {
    color: colors.textPrimary,
  },
  messageMetaFooter: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  messageTime: {
    ...typography.caption,
    fontSize: 11,
  },
  userMessageTime: {
    color: colors.primaryBg,
    opacity: 0.92,
  },
  helperMessageTime: {
    color: colors.textMuted,
  },
  msgDeliveredLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.primaryBg,
    opacity: 0.92,
    fontWeight: '600',
  },
  quickRepliesScroll: {
    marginBottom: spacing.md,
  },
  quickRepliesContent: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  quickReplyChip: {
    minHeight: spacing.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickReplyChipPressed: {
    opacity: 0.78,
  },
  quickReplyText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  inputRow: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  textInput: {
    flex: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: spacing.minTouchTarget,
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  sendButton: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonPressed: {
    backgroundColor: colors.primaryDark,
  },
  actionColumn: {
    marginBottom: spacing.xl,
  },
  completeTriggerBtn: {
    marginBottom: spacing.md,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    flex: 1,
    marginHorizontal: spacing.xs,
  },
  allChatsQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    minHeight: 32,
  },
  allChatsQuickBtnText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  executorHeroCard: {
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  executorHeroTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  executorHeroTitle: {
    ...typography.h3,
    color: colors.primaryDark,
    fontWeight: '800',
  },
  executorHeroSub: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  executorPayoutPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    alignItems: 'center',
  },
  executorPayoutLabel: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textMuted,
    fontWeight: '700',
  },
  executorPayoutValue: {
    ...typography.h3,
    color: colors.primary,
    fontWeight: '800',
  },
  executorQuickBtnRow: {
    gap: spacing.sm,
    alignItems: 'center',
  },
  executorMapBtn: {
    flex: 1.3,
    minHeight: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
  },
  executorMapBtnText: {
    ...typography.button,
    fontSize: 13.5,
    color: colors.textInverse,
    fontWeight: '800',
  },
  executorCallBtn: {
    flex: 1,
    minHeight: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
  },
  executorCallBtnText: {
    ...typography.button,
    fontSize: 13.5,
    color: colors.primaryDark,
    fontWeight: '800',
  },
  executorDetailsCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  executorDetailsHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  executorDetailsTitleWrap: {
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  executorTtsBtn: {
    minHeight: 38,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  executorTtsBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
  },
  executorTtsBtnText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  executorTtsBtnTextActive: {
    color: colors.textInverse,
  },
  executorDetailsTitle: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  executorDescriptionText: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  executorSpecsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.surfaceSubtle,
  },
  executorSpecItem: {
    flex: 1,
    minWidth: 100,
    gap: 2,
  },
  executorSpecLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '700',
  },
  executorSpecValue: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  executorMetaLine: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  executorAddressValue: {
    flex: 1,
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  executorMediaSection: {
    gap: spacing.xs,
    marginTop: 2,
  },
  executorVoiceWrap: {
    gap: spacing.xs,
  },
  executorExtractVoiceBtn: {
    alignSelf: 'flex-start',
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  executorExtractVoiceBtnDone: {
    backgroundColor: colors.status.successBg,
    borderColor: colors.status.successBorder,
  },
  executorExtractVoiceText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  executorExtractVoiceTextDone: {
    color: colors.status.success,
  },
  executorVoiceBox: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  executorVoiceText: {
    ...typography.caption,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  executorVoiceNoticeText: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  executorPhotosRow: {
    gap: spacing.sm,
    paddingVertical: 4,
  },
  executorPhotoThumbWrap: {
    position: 'relative',
    width: 84,
    height: 84,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  executorPhotoThumb: {
    width: 84,
    height: 84,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  executorPhotoZoomBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  executorSectionSubTitle: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '800',
    marginBottom: spacing.xs,
  },
  chatOnlyWrapper: {
    flex: 1,
    backgroundColor: colors.background,
  },
  chatTopBar: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  chatTopBackBtn: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatTopIdentity: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.sm,
  },
  chatTopAvatarWrap: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  chatTopAvatarImg: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
  },
  chatTopAvatarInitial: {
    ...typography.bodyMedium,
    color: colors.textInverse,
    fontWeight: '800',
  },
  chatTopOnlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 11,
    height: 11,
    borderRadius: radius.full,
    backgroundColor: colors.status.success,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  chatTopTextCol: {
    flex: 1,
    gap: 1,
  },
  chatTopName: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  chatTopSub: {
    ...typography.caption,
    fontSize: 11.5,
    color: colors.textMuted,
  },
  chatTopActions: {
    alignItems: 'center',
    gap: 6,
  },
  chatTopCallBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatDetailsToggleBtn: {
    minHeight: 38,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chatDetailsToggleBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chatDetailsToggleText: {
    ...typography.caption,
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  chatDetailsToggleTextActive: {
    color: colors.textInverse,
  },
  chatExpandableBrief: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  chatBriefTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  chatBriefTitle: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  chatBriefPrice: {
    ...typography.bodyMedium,
    fontWeight: '800',
    color: colors.primary,
  },
  chatBriefStatsRow: {
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  chatBriefChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  chatBriefChipText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  chatBriefAddress: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  chatBriefBtnRow: {
    gap: spacing.xs,
    marginTop: 2,
  },
  chatBriefSecondaryBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
  },
  chatBriefSecondaryBtnText: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  chatBriefPrimaryBtn: {
    flex: 1.2,
    minHeight: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
  },
  chatBriefPrimaryBtnText: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.textInverse,
  },
  chatShieldSlim: {
    backgroundColor: colors.surfaceSubtle,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.gutter,
    paddingVertical: 6,
    alignItems: 'center',
    gap: spacing.xs,
  },
  chatShieldSlimText: {
    flex: 1,
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
  },
  chatOnlyMessagesScroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  chatOnlyMessagesContent: {
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    gap: spacing.sm,
    flexGrow: 1,
  },
  emptyChatBoxFull: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: spacing.xxxl,
  },
  emptyChatIconCircle: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  chatComposerDock: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  chatOnlyTextInput: {
    flex: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    minHeight: spacing.minTouchTarget,
    maxHeight: 110,
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  chatOnlySendBtn: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
