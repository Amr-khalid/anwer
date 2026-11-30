// Global Real-Time Executive Floating Notification Window (SSE + Polling Fallback)
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  Platform,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  X,
  Bell,
  MessageCircle,
  Zap,
  CheckCircle2,
  Navigation,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { useAuth } from '../../context/AuthContext';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { api } from '../../services/api';
import { notificationService } from '../../services/notificationService';

const TOAST_DURATION_MS = 6000;
const toastListeners = new Set();
const realtimeEventListeners = new Set();

/**
 * Subscribe any screen/component to immediate real-time SSE & poll events.
 */
export function subscribeRealtimeEvents(listener) {
  if (typeof listener !== 'function') return () => {};
  realtimeEventListeners.add(listener);
  return () => {
    realtimeEventListeners.delete(listener);
  };
}

function notifyRealtimeListeners(payload) {
  if (!payload) return;
  realtimeEventListeners.forEach((listener) => {
    try {
      listener(payload);
    } catch (_) {}
  });
}

/**
 * Trigger an immediate in-app live popup from any screen without waiting for network poll.
 */
export function triggerLiveToast(payload) {
  notifyRealtimeListeners(payload);
  toastListeners.forEach((listener) => {
    try {
      listener(payload);
    } catch (_) {}
  });
}

function getToastPresentation(notif, t, colors) {
  const kind = notif?.data?.kind || notif?.type;

  if (kind === 'NEW_MESSAGE') {
    return {
      accent: colors.primary,
      badgeBg: colors.primaryBg,
      badgeBorder: colors.primaryBorder,
      tag: t('notificationsModal.tagMessage'),
      actionLabel: t('notificationsModal.actionOpenChat'),
      Icon: MessageCircle,
    };
  }

  if (kind === 'NEW_REQUEST') {
    return {
      accent: colors.status.info,
      badgeBg: colors.status.infoBg,
      badgeBorder: colors.status.infoBorder,
      tag: t('notificationsModal.tagNewRequest'),
      actionLabel: t('notificationsModal.actionViewRequest'),
      Icon: Zap,
    };
  }

  if (kind === 'OFFER_RECEIVED') {
    return {
      accent: colors.primary,
      badgeBg: colors.primaryBg,
      badgeBorder: colors.primaryBorder,
      tag: t('notificationsModal.tagOfferReceived'),
      actionLabel: t('notificationsModal.actionViewOffer'),
      Icon: Bell,
    };
  }

  if (kind === 'OFFER_ACCEPTED') {
    return {
      accent: colors.status.success,
      badgeBg: colors.status.successBg,
      badgeBorder: colors.status.successBorder,
      tag: t('notificationsModal.tagOfferAccepted'),
      actionLabel: t('notificationsModal.actionStartRoute'),
      Icon: Navigation,
    };
  }

  if (kind === 'OFFER_REJECTED' || notif?.type === 'TASK_CANCELLED') {
    return {
      accent: colors.status.emergency,
      badgeBg: colors.status.emergencyBg,
      badgeBorder: colors.status.emergencyBorder,
      tag: t('notificationsModal.tagOfferRejected'),
      actionLabel: t('notificationsModal.viewNowBtn'),
      Icon: Bell,
    };
  }

  if (notif?.type === 'TASK_COMPLETED') {
    return {
      accent: colors.status.success,
      badgeBg: colors.status.successBg,
      badgeBorder: colors.status.successBorder,
      tag: t('notificationsModal.livePopupLabel'),
      actionLabel: t('notificationsModal.viewNowBtn'),
      Icon: CheckCircle2,
    };
  }

  return {
    accent: colors.primary,
    badgeBg: colors.primaryBg,
    badgeBorder: colors.primaryBorder,
    tag: t('notificationsModal.livePopupLabel'),
    actionLabel: t('notificationsModal.viewNowBtn'),
    Icon: Bell,
  };
}

export const LiveToastBanner = ({ navigationRef }) => {
  const { colors } = useTheme();
  const { t, isRTL, locale } = useLocalization();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [activeToast, setActiveToast] = useState(null);
  const [queuedCount, setQueuedCount] = useState(0);

  const slideAnim = useRef(new Animated.Value(-160)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(1)).current;

  const activeToastRef = useRef(null);
  const queueRef = useRef([]);
  const seenIdsRef = useRef(new Set());
  const handledAcceptedKeysRef = useRef(new Set());
  const baselineLoadedRef = useRef(false);
  const autoHideTimerRef = useRef(null);

  const displayToastNow = useCallback(
    (notif) => {
      if (!notif) return;
      if (autoHideTimerRef.current) {
        clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }

      activeToastRef.current = notif;
      setActiveToast(notif);
      setQueuedCount(queueRef.current.length);

      slideAnim.setValue(-160);
      opacityAnim.setValue(0);
      progressAnim.setValue(1);

      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 76,
          friction: 11,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 190,
          useNativeDriver: true,
        }),
        Animated.timing(progressAnim, {
          toValue: 0,
          duration: TOAST_DURATION_MS,
          useNativeDriver: true,
        }),
      ]).start();

      autoHideTimerRef.current = setTimeout(() => {
        dismissCurrentToast();
      }, TOAST_DURATION_MS);
    },
    [opacityAnim, progressAnim, slideAnim]
  );

  const dismissCurrentToast = useCallback(() => {
    if (autoHideTimerRef.current) {
      clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }

    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -160,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(() => {
      activeToastRef.current = null;
      if (queueRef.current.length > 0) {
        const nextNotif = queueRef.current.shift();
        setQueuedCount(queueRef.current.length);
        setTimeout(() => {
          displayToastNow(nextNotif);
        }, 120);
      } else {
        setActiveToast(null);
        setQueuedCount(0);
      }
    });
  }, [displayToastNow, opacityAnim, slideAnim]);

  const enqueueNotification = useCallback(
    (notif) => {
      if (!notif) return;
      const key = String(notif._id || notif.id || `${notif.title}-${notif.message}-${notif.createdAt || ''}`);
      if (key && seenIdsRef.current.has(key)) return;

      // Filter self-echo outgoing chat messages so user isn't alerted for their own sent bubble
      const currentUid = user?._id || user?.id;
      if (
        notif.data?.kind === 'NEW_MESSAGE' &&
        currentUid &&
        notif.data?.senderId &&
        String(notif.data.senderId) === String(currentUid)
      ) {
        if (key) seenIdsRef.current.add(key);
        return;
      }

      if (key) seenIdsRef.current.add(key);

      // Immediately sync subscribed screens (OrderHistory, Map, ActiveOrder)
      notifyRealtimeListeners(notif);

      // When an applicant's offer is approved, open the Map immediately and draw the route
      const kind = notif.data?.kind || notif.type;
      const reqId = notif.data?.requestId || notif.relatedRequestId;
      if (kind === 'OFFER_ACCEPTED' && reqId && navigationRef && navigationRef.isReady()) {
        const execId = notif.data?.executorId ? String(notif.data.executorId) : '';
        const execPhone = notif.data?.executorPhone ? String(notif.data.executorPhone) : '';
        const recId = notif.recipientId ? String(notif.recipientId) : '';
        const recRef = notif.recipient ? String(notif.recipient) : '';
        const curPhone = user?.phone ? String(user.phone) : '';

        const isRecipientMatch =
          (currentUid &&
            (String(currentUid) === execId ||
              String(currentUid) === recId ||
              String(currentUid) === recRef)) ||
          (curPhone && (curPhone === execPhone || curPhone === recId)) ||
          (!currentUid && (execId === 'exec-1' || recId === 'global'));

        const acceptKey = String(notif.data?.offerId || notif.relatedOffer || reqId);
        const createdTs = notif.createdAt ? new Date(notif.createdAt).getTime() : Date.now();
        const isRecent = Date.now() - createdTs < 120000;

        if (isRecipientMatch && isRecent && !handledAcceptedKeysRef.current.has(acceptKey)) {
          handledAcceptedKeysRef.current.add(acceptKey);
          const lat = Number(notif.data?.lat);
          const lng = Number(notif.data?.lng);
          const hasValidCoords =
            Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);

          try {
            navigationRef.navigate('Map', {
              selectedRequestId: String(reqId),
              targetLocation: hasValidCoords ? [lat, lng] : undefined,
              autoStartRoute: true,
              approvedAt: Date.now(),
            });
          } catch (_) {}
        }
      }

      if (activeToastRef.current) {
        queueRef.current.push(notif);
        setQueuedCount(queueRef.current.length);
      } else {
        displayToastNow(notif);
      }
    },
    [displayToastNow, navigationRef, user?._id, user?.id, user?.phone]
  );

  // Subscribe to imperative instant triggers
  useEffect(() => {
    const handler = (payload) => enqueueNotification(payload);
    toastListeners.add(handler);
    return () => {
      toastListeners.delete(handler);
      if (autoHideTimerRef.current) clearTimeout(autoHideTimerRef.current);
    };
  }, [enqueueNotification]);

  // Reset baseline on identity change
  useEffect(() => {
    baselineLoadedRef.current = false;
    seenIdsRef.current = new Set();
    queueRef.current = [];
    setQueuedCount(0);
  }, [user?._id, user?.id, user?.phone]);

  // Primary Real-Time SSE Connection + Throttled Backup Poll (12s when SSE active, 4s otherwise)
  useEffect(() => {
    let isMounted = true;
    let eventSource = null;
    let sseOpen = false;

    if (Platform.OS === 'web' && typeof EventSource !== 'undefined') {
      try {
        const qs = new URLSearchParams();
        if (user?._id || user?.id) qs.set('userId', String(user._id || user.id));
        if (user?.phone) qs.set('phone', String(user.phone));
        const streamUrl = `${api.baseUrl}/notifications/stream${qs.toString() ? `?${qs.toString()}` : ''}`;

        eventSource = new EventSource(streamUrl);
        eventSource.onopen = () => {
          sseOpen = true;
        };
        eventSource.onerror = () => {
          sseOpen = false;
        };
        eventSource.onmessage = (event) => {
          sseOpen = true;
          if (!isMounted || !event?.data) return;
          try {
            const incoming = JSON.parse(event.data);
            if (!incoming) return;
            if (incoming.type === 'ROUTE_SYNC') {
              notifyRealtimeListeners(incoming);
              return;
            }
            if (!incoming.isRead) {
              enqueueNotification(incoming);
            }
          } catch (_) {}
        };
      } catch (_) {}
    }

    async function pollNotifications() {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await notificationService.getNotifications({
          userId: user?._id || user?.id,
          phone: user?.phone,
        });
        if (!isMounted || !res?.success || !Array.isArray(res.data)) return;

        const list = res.data;

        if (!baselineLoadedRef.current) {
          const recentCutoff = Date.now() - 5000;
          list.forEach((n) => {
            const id = String(n._id || n.id || '');
            const ts = n.createdAt ? new Date(n.createdAt).getTime() : 0;
            if (!n.isRead && ts > recentCutoff) {
              enqueueNotification(n);
            } else if (id) {
              seenIdsRef.current.add(id);
            }
          });
          baselineLoadedRef.current = true;
          return;
        }

        // Enqueue any newly arrived unread notifications (oldest-first so queue order feels natural)
        const unseenList = list
          .filter((n) => {
            const id = String(n._id || n.id || '');
            return !n.isRead && id && !seenIdsRef.current.has(id);
          })
          .reverse();

        unseenList.forEach((n) => enqueueNotification(n));
      } catch (_) {}
    }

    pollNotifications();
    const interval = setInterval(() => {
      if (!sseOpen || !baselineLoadedRef.current) {
        pollNotifications();
      }
    }, 5000);
    const slowSync = setInterval(() => {
      pollNotifications();
    }, 15000);

    return () => {
      isMounted = false;
      clearInterval(interval);
      clearInterval(slowSync);
      if (eventSource) {
        try {
          eventSource.close();
        } catch (_) {}
      }
    };
  }, [user?._id, user?.id, user?.phone, enqueueNotification]);

  const handleOpenToast = useCallback(async () => {
    if (!activeToast) return;
    const notif = activeToast;
    dismissCurrentToast();

    if (notif._id || notif.id) {
      notificationService.markAsRead(notif._id || notif.id).catch(() => {});
    }

    try {
      if (navigationRef && navigationRef.isReady()) {
        const reqId = notif.data?.requestId || notif.relatedRequestId;
        const kind = notif.data?.kind || notif.type;

        if (kind === 'NEW_MESSAGE') {
          if (reqId && String(reqId) !== 'general') {
            navigationRef.navigate('ActiveOrder', {
              requestId: String(reqId),
              serviceName: notif.data?.senderName || t('chatsInbox.screenTitle'),
              peerId: notif.data?.senderId ? String(notif.data.senderId) : undefined,
              peerName: notif.data?.senderName || undefined,
              focusChat: true,
              fromToastAt: Date.now(),
            });
          } else {
            navigationRef.navigate('Messages');
          }
          return;
        }
        if (kind === 'NEW_REQUEST' && reqId) {
          const lat = notif.data?.lat;
          const lng = notif.data?.lng;
          navigationRef.navigate('Map', {
            selectedRequestId: String(reqId),
            targetLocation:
              typeof lat === 'number' && typeof lng === 'number'
                ? [lat, lng]
                : undefined,
          });
          return;
        }
        if (kind === 'OFFER_ACCEPTED' && reqId) {
          const lat = Number(notif.data?.lat);
          const lng = Number(notif.data?.lng);
          const hasValidCoords =
            Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
          navigationRef.navigate('Map', {
            selectedRequestId: String(reqId),
            targetLocation: hasValidCoords ? [lat, lng] : undefined,
            autoStartRoute: true,
            approvedAt: Date.now(),
          });
          return;
        }
        if (kind === 'OFFER_RECEIVED') {
          navigationRef.navigate('OrderHistory', { initialTab: 'myRequests' });
          return;
        }
        if (kind === 'OFFER_REJECTED') {
          navigationRef.navigate('OrderHistory', { initialTab: 'myOffers' });
          return;
        }
        if (reqId) {
          navigationRef.navigate('ActiveOrder', { requestId: String(reqId) });
          return;
        }
        navigationRef.navigate('OrderHistory');
      }
    } catch (_) {}
  }, [activeToast, dismissCurrentToast, navigationRef, t]);

  if (!activeToast) return null;

  const meta = getToastPresentation(activeToast, t, colors);
  const IconComp = meta.Icon;

  const timeFormatted = activeToast.createdAt
    ? new Date(activeToast.createdAt).toLocaleTimeString(
        locale === 'ar' ? 'ar-EG' : 'en-US',
        { hour: '2-digit', minute: '2-digit' }
      )
    : t('chat.timeNow');

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          top: Math.max(insets.top, 8) + 8,
          opacity: opacityAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View
        style={[
          styles.card,
          { borderColor: meta.badgeBorder },
        ]}
      >
        <View
          style={[
            styles.cardMainRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          <View
            style={[
              styles.accentStrip,
              { backgroundColor: meta.accent },
            ]}
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={activeToast.title || meta.tag}
            onPress={handleOpenToast}
            style={({ pressed }) => [
              styles.contentPressable,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
              pressed && styles.btnPressed,
            ]}
          >
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: meta.badgeBg,
                  borderColor: meta.badgeBorder,
                  overflow: 'hidden',
                },
              ]}
            >
              {activeToast.data?.senderAvatar ? (
                <Image
                  source={{ uri: activeToast.data.senderAvatar }}
                  style={styles.toastSenderAvatar}
                />
              ) : (
                <IconComp size={19} color={meta.accent} strokeWidth={2.2} />
              )}
            </View>

            <View style={styles.textBlock}>
              <View
                style={[
                  styles.metaRow,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <View
                  style={[
                    styles.tagRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <View style={[styles.liveDot, { backgroundColor: meta.accent }]} />
                  <Text style={[styles.liveTag, { color: meta.accent }]}>
                    {meta.tag}
                  </Text>
                  {queuedCount > 0 ? (
                    <View style={styles.queuePill}>
                      <Text style={styles.queuePillText}>
                        +{queuedCount} {t('notificationsModal.queuedMoreLabel')}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Text style={styles.timeText}>{timeFormatted}</Text>
              </View>

              <Text
                numberOfLines={1}
                style={[styles.title, { textAlign: isRTL ? 'right' : 'left' }]}
              >
                {activeToast.title || meta.tag}
              </Text>

              {activeToast.message ? (
                <Text
                  numberOfLines={2}
                  style={[styles.message, { textAlign: isRTL ? 'right' : 'left' }]}
                >
                  {activeToast.message}
                </Text>
              ) : null}
            </View>
          </Pressable>

          <View
            style={[
              styles.actionsCol,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={meta.actionLabel}
              onPress={handleOpenToast}
              style={({ pressed }) => [
                styles.openBtn,
                { backgroundColor: meta.accent },
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.openBtnText}>{meta.actionLabel}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('notificationsModal.dismissBtn')}
              onPress={dismissCurrentToast}
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <X size={18} color={colors.textMuted} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>

        {/* Auto-dismiss progress bar */}
        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              {
                backgroundColor: meta.accent,
                transform: [{ scaleX: progressAnim }],
              },
            ]}
          />
        </View>
      </View>
    </Animated.View>
  );
};

const createStyles = (colors) =>
  StyleSheet.create({
    wrapper: {
      position: Platform.OS === 'web' ? 'fixed' : 'absolute',
      left: spacing.gutter,
      right: spacing.gutter,
      zIndex: 99999,
      alignItems: 'center',
    },
    card: {
      width: '100%',
      maxWidth: 580,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      overflow: 'hidden',
      shadowColor: colors.textPrimary,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.18,
      shadowRadius: 22,
      elevation: 16,
    },
    cardMainRow: {
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      alignItems: 'center',
      gap: spacing.sm,
    },
    accentStrip: {
      width: 4,
      alignSelf: 'stretch',
      borderRadius: radius.full,
    },
    contentPressable: {
      flex: 1,
      alignItems: 'center',
      gap: spacing.md,
      minHeight: spacing.minTouchTarget,
    },
    iconBadge: {
      width: 42,
      height: 42,
      borderRadius: radius.full,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toastSenderAvatar: {
      width: 42,
      height: 42,
      borderRadius: radius.full,
    },
    textBlock: {
      flex: 1,
      gap: 3,
    },
    metaRow: {
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.xs,
    },
    tagRow: {
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
    },
    liveDot: {
      width: 7,
      height: 7,
      borderRadius: radius.full,
    },
    liveTag: {
      ...typography.caption,
      fontSize: 11,
      fontWeight: '800',
    },
    queuePill: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.full,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    queuePillText: {
      ...typography.caption,
      fontSize: 10,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    timeText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textMuted,
    },
    title: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
      fontWeight: '800',
    },
    message: {
      ...typography.caption,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    actionsCol: {
      alignItems: 'center',
      gap: spacing.xs,
    },
    openBtn: {
      minHeight: spacing.minTouchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    openBtnText: {
      ...typography.caption,
      color: colors.textInverse,
      fontWeight: '800',
    },
    closeBtn: {
      width: spacing.minTouchTarget,
      height: spacing.minTouchTarget,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    progressTrack: {
      height: 3,
      width: '100%',
      backgroundColor: colors.surfaceSubtle,
    },
    progressFill: {
      height: 3,
      width: '100%',
    },
    btnPressed: {
      opacity: 0.78,
    },
  });
