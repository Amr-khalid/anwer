// Conversations & Messages Inbox Screen
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets
// Displays all people and threads the user has chatted with and opens direct conversations in 1 tap

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Image,
  Animated,
  RefreshControl,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  MessageCircle,
  Search,
  X,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  UserCheck,
  Archive,
  ArchiveRestore,
  Trash2,
  AlertTriangle,
} from 'lucide-react-native';
import { colors as defaultColors } from '../theme/colors';
import { spacing, radius } from '../theme/spacing';
import { typography } from '../theme/typography';
import { useTheme } from '../context/ThemeContext';
import { useLocalization } from '../context/LocalizationContext';
import { useAuth } from '../context/AuthContext';
import { Header } from '../components/common/Header';
import { BottomTabBar } from '../components/common/BottomTabBar';
import { CreateRequestModal } from '../components/common/CreateRequestModal';
import { messageService } from '../services/messageService';

const AVATAR_DIM = 52;
const DOT_DIM = 12;
const TOUCH_TARGET = spacing.minTouchTarget || 48;

function formatInboxTimestamp(isoDate, t, locale) {
  if (!isoDate) return t('chat.timeNow');
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return t('chat.timeNow');

  const intlLocale = locale === 'ar' ? 'ar-EG' : 'en-US';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();

  const timePart = d.toLocaleTimeString(intlLocale, {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (sameDay) {
    return `${t('chat.todayLabel')} ${t('chat.sentAtSeparator')} ${timePart}`;
  }
  if (isYesterday) {
    return `${t('chat.yesterdayLabel')} ${t('chat.sentAtSeparator')} ${timePart}`;
  }

  const datePart = d.toLocaleDateString(intlLocale, {
    month: 'short',
    day: 'numeric',
  });
  return `${datePart} ${t('chat.sentAtSeparator')} ${timePart}`;
}

export const MessagesScreen = ({ navigation }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL, locale } = useLocalization();
  const { user, requireAuth, showAuthModal } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'unread' | 'active' | 'archived'
  const [createRequestVisible, setCreateRequestVisible] = useState(false);
  const [failedAvatars, setFailedAvatars] = useState({});
  const [confirmModal, setConfirmModal] = useState(null); // { type: 'deleteOne', conv } | { type: 'deleteAll', scope }
  const [actionLoading, setActionLoading] = useState(false);

  const pulseAnim = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (!loading) {
      pulseAnim.setValue(1);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.95,
          duration: 620,
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.42,
          duration: 620,
          useNativeDriver: false,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [loading, pulseAnim]);

  const fetchConversations = useCallback(
    async (isInitial = false) => {
      if (isInitial) setLoading(true);
      try {
        const uid = user?._id || user?.id;
        const data = await messageService.getConversations({
          userId: uid,
          phone: user?.phone,
        });
        if (Array.isArray(data)) {
          setConversations(data);
        }
      } catch (_) {
      } finally {
        if (isInitial) setLoading(false);
      }
    },
    [user?._id, user?.id, user?.phone]
  );

  useEffect(() => {
    fetchConversations(true);
    const interval = setInterval(() => {
      fetchConversations(false);
    }, 3000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  const handleManualRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await fetchConversations(false);
    } finally {
      setRefreshing(false);
    }
  };

  const inboxConversations = useMemo(
    () => conversations.filter((c) => !c.isArchived),
    [conversations]
  );

  const archivedConversations = useMemo(
    () => conversations.filter((c) => Boolean(c.isArchived)),
    [conversations]
  );

  const totalUnread = useMemo(
    () => inboxConversations.reduce((sum, c) => sum + (Number(c.unreadCount) || 0), 0),
    [inboxConversations]
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const baseList =
      activeFilter === 'archived' ? archivedConversations : inboxConversations;

    return baseList.filter((conv) => {
      if (activeFilter === 'unread' && !(Number(conv.unreadCount) > 0)) return false;
      if (
        activeFilter === 'active' &&
        !['open', 'assigned', 'in_progress'].includes(conv.requestStatus)
      ) {
        return false;
      }
      if (!q) return true;
      const peer = String(conv.peerName || '').toLowerCase();
      const title = String(conv.requestTitle || '').toLowerCase();
      const preview = String(conv.lastMessageText || '').toLowerCase();
      return peer.includes(q) || title.includes(q) || preview.includes(q);
    });
  }, [inboxConversations, archivedConversations, activeFilter, searchQuery]);

  const handleToggleArchive = async (conv) => {
    if (!conv) return;
    const uid = user?._id || user?.id;
    const nextArchived = !Boolean(conv.isArchived);

    setConversations((prev) =>
      prev.map((item) =>
        item.conversationId === conv.conversationId
          ? { ...item, isArchived: nextArchived }
          : item
      )
    );

    const res = await messageService.archiveConversation({
      requestId: conv.requestId,
      requestIds: conv.relatedRequestIds,
      peerId: conv.peerId,
      userId: uid,
      archived: nextArchived,
    });
    if (!res?.success) {
      fetchConversations(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmModal || actionLoading) return;
    const uid = user?._id || user?.id;
    setActionLoading(true);
    try {
      if (confirmModal.type === 'deleteOne' && confirmModal.conv) {
        const targetConv = confirmModal.conv;
        setConversations((prev) =>
          prev.filter((item) => item.conversationId !== targetConv.conversationId)
        );
        setConfirmModal(null);
        await messageService.deleteConversation({
          requestId: targetConv.requestId,
          requestIds: targetConv.relatedRequestIds,
          peerId: targetConv.peerId,
          userId: uid,
        });
      } else if (confirmModal.type === 'deleteAll') {
        const scope = confirmModal.scope || 'all';
        if (scope === 'archived') {
          setConversations((prev) => prev.filter((item) => !item.isArchived));
        } else {
          setConversations([]);
        }
        setConfirmModal(null);
        await messageService.deleteAllConversations({
          userId: uid,
          phone: user?.phone,
          scope,
        });
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenConversation = (conv) => {
    if (!conv || !conv.requestId) return;
    const uid = user?._id || user?.id;

    // Optimistically clear unread badge across all merged request threads for this person
    if (Number(conv.unreadCount) > 0) {
      setConversations((prev) =>
        prev.map((item) =>
          item.conversationId === conv.conversationId ? { ...item, unreadCount: 0 } : item
        )
      );
      messageService.markAsRead(conv.requestId, uid, conv.relatedRequestIds).catch(() => {});
    }

    navigation.navigate('ActiveOrder', {
      requestId: conv.requestId,
      peerRequestIds: conv.relatedRequestIds || [conv.requestId],
      serviceName: conv.requestTitle || conv.peerName || t('chatsInbox.screenTitle'),
      peerId: conv.peerId,
      peerName: conv.peerName,
      peerAvatar: conv.peerAvatar,
      peerPhone: conv.peerPhone,
      peerRating: conv.peerRating,
      peerCompletedTasks: conv.peerCompletedTasks,
      peerSpecialty: conv.peerSpecialty,
      focusChat: true,
      fromToastAt: Date.now(),
    });
  };

  const getStatusLabel = (status) => {
    if (status === 'assigned') return t('chatsInbox.statusAssigned');
    if (status === 'in_progress') return t('chatsInbox.statusInProgress');
    if (status === 'completed') return t('chatsInbox.statusCompleted');
    return t('chatsInbox.statusOpen');
  };

  const ChevronAction = isRTL ? ChevronLeft : ChevronRight;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title={t('chatsInbox.screenTitle')}
        subtitle={t('chatsInbox.screenSubtitle')}
        showBack={true}
        onBack={() => {
          if (navigation.canGoBack()) navigation.goBack();
          else navigation.navigate('Home');
        }}
        showLanguageSwitch={true}
      />

      {/* Search & Summary Bar */}
      <View style={styles.topControlsSection}>
        <View style={[styles.searchRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Search size={18} color={colors.textMuted} strokeWidth={2.2} />
          <TextInput
            style={[styles.searchInput, { textAlign: isRTL ? 'right' : 'left' }]}
            placeholder={t('chatsInbox.searchPlaceholder')}
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            accessibilityLabel={t('chatsInbox.searchPlaceholder')}
          />
          {searchQuery ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chatsInbox.filterAll')}
              onPress={() => setSearchQuery('')}
              style={styles.clearSearchBtn}
            >
              <X size={16} color={colors.textMuted} strokeWidth={2.2} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('chatsInbox.reloadBtn')}
            onPress={handleManualRefresh}
            style={({ pressed }) => [
              styles.reloadBtn,
              pressed && styles.btnPressed,
            ]}
          >
            <RefreshCw size={16} color={colors.primary} strokeWidth={2.2} />
          </Pressable>
          {(activeFilter === 'archived' ? archivedConversations.length > 0 : conversations.length > 0) ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chatsInbox.deleteAllBtn')}
              onPress={() =>
                setConfirmModal({
                  type: 'deleteAll',
                  scope: activeFilter === 'archived' ? 'archived' : 'all',
                })
              }
              style={({ pressed }) => [
                styles.deleteAllBtn,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
                pressed && styles.btnPressed,
              ]}
            >
              <Trash2 size={15} color={colors.emergency} strokeWidth={2.2} />
              <Text style={styles.deleteAllBtnText}>{t('chatsInbox.deleteAllBtn')}</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Filter Chips + Stats */}
        <View style={[styles.filtersAndStatsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.filterPillsWrap,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            {[
              { id: 'all', label: t('chatsInbox.filterAll') },
              { id: 'unread', label: t('chatsInbox.filterUnread') },
              { id: 'active', label: t('chatsInbox.filterActive') },
              {
                id: 'archived',
                label:
                  archivedConversations.length > 0
                    ? `${t('chatsInbox.filterArchived')} (${archivedConversations.length})`
                    : t('chatsInbox.filterArchived'),
              },
            ].map((pill) => {
              const active = activeFilter === pill.id;
              return (
                <Pressable
                  key={pill.id}
                  accessibilityRole="button"
                  accessibilityLabel={pill.label}
                  onPress={() => setActiveFilter(pill.id)}
                  style={[
                    styles.filterPill,
                    active && styles.filterPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      active && styles.filterPillTextActive,
                    ]}
                  >
                    {pill.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.summaryPill}>
            <Text style={styles.summaryPillText}>
              {activeFilter === 'archived'
                ? archivedConversations.length
                : inboxConversations.length}{' '}
              {t('chatsInbox.totalThreadsSuffix')}
              {activeFilter !== 'archived' && totalUnread > 0
                ? ` · ${t('chatsInbox.unreadSummaryPrefix')} ${totalUnread}`
                : ''}
            </Text>
          </View>
        </View>
      </View>

      {/* Conversations List */}
      <ScrollView
        style={styles.listScroll}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleManualRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {!user && !loading && conversations.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <UserCheck size={28} color={colors.primary} strokeWidth={2.2} />
            </View>
            <Text style={styles.emptyTitle}>{t('chatsInbox.signInTitle')}</Text>
            <Text style={styles.emptyDesc}>{t('chatsInbox.signInDesc')}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('chatsInbox.signInBtn')}
              onPress={() => showAuthModal && showAuthModal()}
              style={({ pressed }) => [styles.primaryCtaBtn, pressed && styles.btnPressed]}
            >
              <Text style={styles.primaryCtaBtnText}>{t('chatsInbox.signInBtn')}</Text>
            </Pressable>
          </View>
        ) : loading ? (
          <View style={styles.skeletonGroup}>
            {[0, 1, 2, 3].map((idx) => (
              <Animated.View
                key={`chat-skel-${idx}`}
                style={[styles.skeletonRowCard, { opacity: pulseAnim }]}
              >
                <View style={styles.skeletonAvatar} />
                <View style={styles.skeletonLinesCol}>
                  <View style={styles.skeletonTopLine} />
                  <View style={styles.skeletonMidLine} />
                  <View style={styles.skeletonBotLine} />
                </View>
              </Animated.View>
            ))}
          </View>
        ) : filteredConversations.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              {activeFilter === 'archived' ? (
                <Archive size={28} color={colors.primary} strokeWidth={2.2} />
              ) : (
                <MessageCircle size={28} color={colors.primary} strokeWidth={2.2} />
              )}
            </View>
            <Text style={styles.emptyTitle}>
              {activeFilter === 'archived'
                ? t('chatsInbox.emptyArchivedTitle')
                : inboxConversations.length > 0
                ? t('chatsInbox.emptyFilteredTitle')
                : t('chatsInbox.emptyTitle')}
            </Text>
            <Text style={styles.emptyDesc}>
              {activeFilter === 'archived'
                ? t('chatsInbox.emptyArchivedDesc')
                : inboxConversations.length > 0
                ? t('chatsInbox.emptyFilteredDesc')
                : t('chatsInbox.emptyDesc')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                activeFilter === 'archived'
                  ? t('chatsInbox.filterAll')
                  : t('chatsInbox.browseOrdersCta')
              }
              onPress={() =>
                activeFilter === 'archived'
                  ? setActiveFilter('all')
                  : navigation.navigate('OrderHistory')
              }
              style={({ pressed }) => [styles.primaryCtaBtn, pressed && styles.btnPressed]}
            >
              <Text style={styles.primaryCtaBtnText}>
                {activeFilter === 'archived'
                  ? t('chatsInbox.filterAll')
                  : t('chatsInbox.browseOrdersCta')}
              </Text>
            </Pressable>
          </View>
        ) : (
          filteredConversations.map((conv) => {
            const hasUnread = Number(conv.unreadCount) > 0;
            const peerName = conv.peerName || t('chat.helperRoleLabel');
            const initial = peerName.trim().charAt(0).toUpperCase() || 'K';
            const stamp = formatInboxTimestamp(conv.lastMessageAt, t, locale);
            const isCompleted = conv.requestStatus === 'completed';

            return (
              <View
                key={conv.conversationId}
                style={[
                  styles.conversationCard,
                  hasUnread && styles.conversationCardUnread,
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={peerName}
                  onPress={() => handleOpenConversation(conv)}
                  style={({ pressed }) => [
                    styles.cardPressArea,
                    pressed && styles.conversationCardPressed,
                  ]}
                >
                  <View
                    style={[
                      styles.cardMainRow,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    ]}
                  >
                    {/* Peer Avatar */}
                    <View style={styles.avatarWrap}>
                      {conv.peerAvatar && !failedAvatars[conv.conversationId] ? (
                        <Image
                          source={{ uri: conv.peerAvatar }}
                          style={styles.avatarImage}
                          onError={() =>
                            setFailedAvatars((prev) => ({
                              ...prev,
                              [conv.conversationId]: true,
                            }))
                          }
                        />
                      ) : (
                        <View style={styles.avatarFallback}>
                          <Text style={styles.avatarInitialText}>{initial}</Text>
                        </View>
                      )}
                      <View
                        style={[
                          styles.onlineDot,
                          hasUnread && styles.onlineDotUnread,
                        ]}
                      />
                    </View>

                    {/* Body */}
                    <View style={styles.cardBody}>
                      <View
                        style={[
                          styles.cardTopRow,
                          { flexDirection: isRTL ? 'row-reverse' : 'row' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.peerNameText,
                            { textAlign: isRTL ? 'right' : 'left' },
                          ]}
                          numberOfLines={1}
                        >
                          {peerName}
                        </Text>

                        <View
                          style={[
                            styles.timeWrap,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          <Clock size={11} color={colors.textMuted} strokeWidth={2.2} />
                          <Text style={styles.timeText}>{stamp}</Text>
                        </View>
                      </View>

                      {/* Request Context Pill & Status */}
                      <View
                        style={[
                          styles.contextRow,
                          { flexDirection: isRTL ? 'row-reverse' : 'row' },
                        ]}
                      >
                        {conv.requestTitle ? (
                          <View style={styles.serviceTagPill}>
                            <Text style={styles.serviceTagText} numberOfLines={1}>
                              {conv.requestTitle}
                            </Text>
                          </View>
                        ) : null}

                        <View
                          style={[
                            styles.statusTagPill,
                            isCompleted && styles.statusTagPillCompleted,
                          ]}
                        >
                          {isCompleted ? (
                            <CheckCircle2
                              size={11}
                              color={colors.status.success}
                              strokeWidth={2.2}
                            />
                          ) : null}
                          <Text
                            style={[
                              styles.statusTagText,
                              isCompleted && styles.statusTagTextCompleted,
                            ]}
                          >
                            {getStatusLabel(conv.requestStatus)}
                          </Text>
                        </View>

                        {conv.isArchived ? (
                          <View style={styles.archivedTagPill}>
                            <Text style={styles.archivedTagText}>
                              {t('chatsInbox.archivedBadgeLabel')}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      {/* Last Message Preview + Unread / Open Indicator */}
                      <View
                        style={[
                          styles.previewRow,
                          { flexDirection: isRTL ? 'row-reverse' : 'row' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.lastMessageText,
                            hasUnread && styles.lastMessageTextUnread,
                            { textAlign: isRTL ? 'right' : 'left' },
                          ]}
                          numberOfLines={2}
                        >
                          {conv.lastMessageIsMine
                            ? `${t('chatsInbox.youPrefix')} ${conv.lastMessageText}`
                            : conv.lastMessageText}
                        </Text>

                        <View
                          style={[
                            styles.rightActionCluster,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                          ]}
                        >
                          {hasUnread ? (
                            <View style={styles.unreadBadge}>
                              <Text style={styles.unreadBadgeText}>
                                {conv.unreadCount}
                              </Text>
                            </View>
                          ) : null}
                          <ChevronAction
                            size={18}
                            color={hasUnread ? colors.primary : colors.textMuted}
                            strokeWidth={2.2}
                          />
                        </View>
                      </View>
                    </View>
                  </View>
                </Pressable>

                {/* Conversation Management Actions (Archive / Unarchive & Delete) */}
                <View
                  style={[
                    styles.cardActionsRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      conv.isArchived ? t('chatsInbox.unarchiveBtn') : t('chatsInbox.archiveBtn')
                    }
                    onPress={() => handleToggleArchive(conv)}
                    style={({ pressed }) => [
                      styles.cardActionBtn,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      pressed && styles.btnPressed,
                    ]}
                  >
                    {conv.isArchived ? (
                      <ArchiveRestore size={14} color={colors.primary} strokeWidth={2.2} />
                    ) : (
                      <Archive size={14} color={colors.textSecondary} strokeWidth={2.2} />
                    )}
                    <Text
                      style={[
                        styles.cardActionBtnText,
                        conv.isArchived && styles.cardActionRestoreText,
                      ]}
                    >
                      {conv.isArchived ? t('chatsInbox.unarchiveBtn') : t('chatsInbox.archiveBtn')}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('chatsInbox.deleteConvBtn')}
                    onPress={() => setConfirmModal({ type: 'deleteOne', conv })}
                    style={({ pressed }) => [
                      styles.cardActionBtn,
                      styles.cardActionDeleteBtn,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      pressed && styles.btnPressed,
                    ]}
                  >
                    <Trash2 size={14} color={colors.emergency} strokeWidth={2.2} />
                    <Text style={[styles.cardActionBtnText, styles.cardActionDeleteText]}>
                      {t('chatsInbox.deleteConvBtn')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <BottomTabBar
        activeTab="Messages"
        onSelectTab={(tab) => {
          if (tab === 'Home') navigation.navigate('Home');
          if (tab === 'Map') navigation.navigate('Map');
          if (tab === 'OrderHistory') navigation.navigate('OrderHistory');
          if (tab === 'UserProfile') navigation.navigate('UserProfile');
        }}
        onCenterPress={() => requireAuth(() => setCreateRequestVisible(true), 'publish')}
      />

      <CreateRequestModal
        visible={createRequestVisible}
        onClose={() => setCreateRequestVisible(false)}
        onRequestCreated={() => {
          setCreateRequestVisible(false);
          navigation.navigate('OrderHistory');
        }}
      />

      {/* Delete / Delete-All Confirmation Modal */}
      <Modal
        visible={Boolean(confirmModal)}
        transparent
        animationType="fade"
        onRequestClose={() => !actionLoading && setConfirmModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconCircle}>
              <AlertTriangle size={24} color={colors.emergency} strokeWidth={2.2} />
            </View>
            <Text style={styles.modalTitle}>
              {confirmModal?.type === 'deleteOne'
                ? t('chatsInbox.deleteOneTitle')
                : t('chatsInbox.deleteAllTitle')}
            </Text>
            <Text style={styles.modalDesc}>
              {confirmModal?.type === 'deleteOne'
                ? t('chatsInbox.deleteOneDesc')
                : confirmModal?.scope === 'archived'
                ? t('chatsInbox.deleteArchivedDesc')
                : t('chatsInbox.deleteAllDesc')}
            </Text>
            <View
              style={[
                styles.modalActionsRow,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('chatsInbox.cancelBtn')}
                disabled={actionLoading}
                onPress={() => setConfirmModal(null)}
                style={({ pressed }) => [
                  styles.modalCancelBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Text style={styles.modalCancelBtnText}>{t('chatsInbox.cancelBtn')}</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('chatsInbox.confirmDeleteBtn')}
                disabled={actionLoading}
                onPress={handleConfirmDelete}
                style={({ pressed }) => [
                  styles.modalConfirmDeleteBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Text style={styles.modalConfirmDeleteText}>
                  {t('chatsInbox.confirmDeleteBtn')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const createStyles = (colors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topControlsSection: {
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingHorizontal: spacing.gutter,
      paddingVertical: spacing.sm,
      gap: spacing.sm,
    },
    searchRow: {
      alignItems: 'center',
      backgroundColor: colors.surfaceSecondary,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.sm,
      minHeight: TOUCH_TARGET,
      gap: spacing.xs,
    },
    searchInput: {
      flex: 1,
      ...typography.bodyMedium,
      color: colors.textPrimary,
      fontSize: 13.5,
      paddingVertical: spacing.xs,
    },
    clearSearchBtn: {
      width: TOUCH_TARGET,
      height: TOUCH_TARGET,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reloadBtn: {
      width: TOUCH_TARGET,
      height: TOUCH_TARGET,
      borderRadius: radius.full,
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteAllBtn: {
      minHeight: TOUCH_TARGET,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.full,
      backgroundColor: colors.emergencyBg,
      borderWidth: 1,
      borderColor: colors.emergencyBorder,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    deleteAllBtnText: {
      ...typography.caption,
      color: colors.emergency,
      fontWeight: '700',
    },
    btnPressed: {
      opacity: 0.78,
      transform: [{ scale: 0.97 }],
    },
    filtersAndStatsRow: {
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    filterPillsWrap: {
      alignItems: 'center',
      gap: spacing.xs,
    },
    filterPill: {
      minHeight: TOUCH_TARGET,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterPillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterPillText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    filterPillTextActive: {
      color: colors.textInverse,
    },
    summaryPill: {
      backgroundColor: colors.primaryBg,
      borderColor: colors.primaryBorder,
      borderWidth: 1,
      borderRadius: radius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: 5,
    },
    summaryPillText: {
      ...typography.caption,
      color: colors.primaryDark,
      fontWeight: '700',
      fontSize: 11,
    },
    listScroll: {
      flex: 1,
    },
    listContent: {
      padding: spacing.gutter,
      paddingBottom: spacing.xxxl,
      gap: spacing.sm,
    },
    conversationCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 6,
      elevation: 2,
    },
    conversationCardUnread: {
      borderColor: colors.primaryBorder,
      backgroundColor: colors.surfaceElevated,
    },
    conversationCardPressed: {
      opacity: 0.88,
      transform: [{ scale: 0.99 }],
    },
    cardMainRow: {
      alignItems: 'flex-start',
      gap: spacing.md,
    },
    avatarWrap: {
      position: 'relative',
      width: AVATAR_DIM,
      height: AVATAR_DIM,
    },
    avatarImage: {
      width: AVATAR_DIM,
      height: AVATAR_DIM,
      borderRadius: radius.full,
      borderWidth: 1.5,
      borderColor: colors.primaryBorder,
    },
    avatarFallback: {
      width: AVATAR_DIM,
      height: AVATAR_DIM,
      borderRadius: radius.full,
      backgroundColor: colors.primaryBg,
      borderWidth: 1.5,
      borderColor: colors.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitialText: {
      ...typography.h3,
      color: colors.primary,
      fontWeight: '800',
    },
    onlineDot: {
      position: 'absolute',
      bottom: 1,
      right: 1,
      width: DOT_DIM,
      height: DOT_DIM,
      borderRadius: radius.full,
      backgroundColor: colors.status.success,
      borderWidth: 2,
      borderColor: colors.surface,
    },
    onlineDotUnread: {
      backgroundColor: colors.primary,
    },
    cardBody: {
      flex: 1,
      gap: 6,
    },
    cardTopRow: {
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.xs,
    },
    peerNameText: {
      ...typography.bodyMedium,
      fontWeight: '800',
      color: colors.textPrimary,
      flex: 1,
    },
    timeWrap: {
      alignItems: 'center',
      gap: 4,
    },
    timeText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: '600',
    },
    contextRow: {
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    serviceTagPill: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 8,
      paddingVertical: 2,
      maxWidth: '72%',
    },
    serviceTagText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    statusTagPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primaryBg,
      borderRadius: radius.full,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    statusTagPillCompleted: {
      backgroundColor: colors.status.successBg,
    },
    statusTagText: {
      ...typography.caption,
      fontSize: 10.5,
      color: colors.primaryDark,
      fontWeight: '700',
    },
    statusTagTextCompleted: {
      color: colors.status.success,
    },
    previewRow: {
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    lastMessageText: {
      ...typography.bodyMedium,
      fontSize: 13,
      color: colors.textSecondary,
      flex: 1,
      lineHeight: 19,
    },
    lastMessageTextUnread: {
      color: colors.textPrimary,
      fontWeight: '700',
    },
    rightActionCluster: {
      alignItems: 'center',
      gap: 6,
    },
    unreadBadge: {
      minWidth: 22,
      height: 22,
      borderRadius: radius.full,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 6,
    },
    unreadBadgeText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textInverse,
      fontWeight: '800',
    },
    skeletonGroup: {
      gap: spacing.sm,
    },
    skeletonRowCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.md,
    },
    skeletonAvatar: {
      width: AVATAR_DIM,
      height: AVATAR_DIM,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceSecondary,
    },
    skeletonLinesCol: {
      flex: 1,
      gap: 8,
    },
    skeletonTopLine: {
      width: '55%',
      height: 13,
      borderRadius: radius.xs,
      backgroundColor: colors.surfaceSecondary,
    },
    skeletonMidLine: {
      width: '38%',
      height: 10,
      borderRadius: radius.xs,
      backgroundColor: colors.primaryBg,
    },
    skeletonBotLine: {
      width: '85%',
      height: 11,
      borderRadius: radius.xs,
      backgroundColor: colors.border,
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.xxl,
      alignItems: 'center',
      gap: spacing.md,
      marginTop: spacing.lg,
    },
    emptyIconCircle: {
      width: 64,
      height: 64,
      borderRadius: radius.full,
      backgroundColor: colors.primaryBg,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      fontWeight: '800',
      textAlign: 'center',
    },
    emptyDesc: {
      ...typography.bodyMedium,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
      maxWidth: 320,
    },
    primaryCtaBtn: {
      minHeight: TOUCH_TARGET,
      paddingHorizontal: spacing.xl,
      borderRadius: radius.full,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: spacing.xs,
    },
    primaryCtaBtnText: {
      ...typography.button,
      color: colors.textInverse,
      fontWeight: '700',
    },
    cardPressArea: {
      width: '100%',
    },
    archivedTagPill: {
      backgroundColor: colors.surfaceSecondary,
      borderColor: colors.borderStrong,
      borderWidth: 1,
      borderRadius: radius.full,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    archivedTagText: {
      ...typography.caption,
      fontSize: 10.5,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    cardActionsRow: {
      marginTop: spacing.sm,
      paddingTop: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: spacing.xs,
    },
    cardActionBtn: {
      minHeight: TOUCH_TARGET,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    cardActionDeleteBtn: {
      backgroundColor: colors.emergencyBg,
      borderColor: colors.emergencyBorder,
    },
    cardActionBtnText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    cardActionRestoreText: {
      color: colors.primary,
    },
    cardActionDeleteText: {
      color: colors.emergency,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.gutter,
    },
    modalCard: {
      width: '100%',
      maxWidth: 400,
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.xl,
      alignItems: 'center',
      gap: spacing.md,
    },
    modalIconCircle: {
      width: 56,
      height: 56,
      borderRadius: radius.full,
      backgroundColor: colors.emergencyBg,
      borderWidth: 1,
      borderColor: colors.emergencyBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      fontWeight: '800',
      textAlign: 'center',
    },
    modalDesc: {
      ...typography.bodyMedium,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
    },
    modalActionsRow: {
      width: '100%',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    modalCancelBtn: {
      flex: 1,
      minHeight: TOUCH_TARGET,
      borderRadius: radius.full,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalCancelBtnText: {
      ...typography.button,
      color: colors.textPrimary,
      fontWeight: '700',
    },
    modalConfirmDeleteBtn: {
      flex: 1,
      minHeight: TOUCH_TARGET,
      borderRadius: radius.full,
      backgroundColor: colors.emergency,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalConfirmDeleteText: {
      ...typography.button,
      color: colors.textInverse,
      fontWeight: '700',
    },
  });
