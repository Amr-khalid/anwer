// Notifications Inbox Modal
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { Bell, CheckCheck, X, Clock } from 'lucide-react-native';

const CLOSE_DIM = 48;

export const NotificationsModal = ({
  visible,
  notifications = [],
  onClose,
  onMarkRead,
  onMarkAllRead,
  onSelectNotification,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();

  if (!visible) return null;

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
          accessibilityLabel={t('notificationsModal.closeBtn')}
          style={styles.backdrop}
          onPress={onClose}
        />

        <View style={styles.modalCard}>
          <View style={styles.dragHandle} />

          {/* Header */}
          <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.headerLeft, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={styles.bellIconWrap}>
                <Bell size={20} color={colors.primary} strokeWidth={2.2} />
              </View>
              <View style={[styles.headerTextCol, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                <Text style={styles.headerTitle}>{t('notificationsModal.title')}</Text>
                <Text style={styles.headerSubtitle}>{t('notificationsModal.subtitle')}</Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('notificationsModal.closeBtn')}
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}
            >
              <X size={20} color={colors.textSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          {notifications.length > 0 ? (
            <View style={[styles.toolbarRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('notificationsModal.markAllRead')}
                onPress={onMarkAllRead}
                style={({ pressed }) => [
                  styles.markAllBtn,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  pressed && styles.btnPressed,
                ]}
              >
                <CheckCheck size={15} color={colors.primary} strokeWidth={2.2} />
                <Text style={styles.markAllText}>{t('notificationsModal.markAllRead')}</Text>
              </Pressable>
            </View>
          ) : null}

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {notifications.length === 0 ? (
              <View style={styles.emptyBox}>
                <Bell size={34} color={colors.textMuted} strokeWidth={1.8} />
                <Text style={styles.emptyTitle}>{t('notificationsModal.emptyTitle')}</Text>
                <Text style={styles.emptySubtitle}>{t('notificationsModal.emptySubtitle')}</Text>
              </View>
            ) : (
              notifications.map((item) => {
                const isUnread = !item.isRead;
                return (
                  <Pressable
                    key={String(item._id || item.id)}
                    accessibilityRole="button"
                    accessibilityLabel={item.title}
                    onPress={() => {
                      if (onMarkRead) onMarkRead(item._id || item.id);
                      if (onSelectNotification) onSelectNotification(item);
                    }}
                    style={({ pressed }) => [
                      styles.notifCard,
                      isUnread && styles.notifCardUnread,
                      pressed && styles.btnPressed,
                    ]}
                  >
                    <View style={[styles.notifTopRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <Text
                        style={[styles.notifTitle, { textAlign: isRTL ? 'right' : 'left' }]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      {isUnread ? (
                        <View style={styles.unreadPill}>
                          <Text style={styles.unreadPillText}>{t('notificationsModal.unreadBadge')}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.notifMsg, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {item.message}
                    </Text>
                    <View style={[styles.notifTimeRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <Clock size={12} color={colors.textMuted} strokeWidth={2} />
                      <Text style={styles.notifTimeText}>
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleTimeString('ar-EG', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </ScrollView>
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
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    maxHeight: '82%',
    minHeight: 360,
    paddingBottom: spacing.lg,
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.sm,
  },
  bellIconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '800',
    fontSize: 16,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11.5,
  },
  closeButton: {
    width: CLOSE_DIM,
    height: CLOSE_DIM,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  closeButtonPressed: {
    backgroundColor: colors.border,
  },
  toolbarRow: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    justifyContent: 'flex-end',
  },
  markAllBtn: {
    minHeight: 40,
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
  },
  markAllText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.xs,
  },
  emptyTitle: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  emptySubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
  },
  notifCard: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 4,
  },
  notifCardUnread: {
    backgroundColor: colors.primaryBg,
    borderColor: colors.primaryBorder,
  },
  notifTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  notifTitle: {
    flex: 1,
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '800',
    fontSize: 13.5,
  },
  unreadPill: {
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  unreadPillText: {
    ...typography.caption,
    color: colors.textInverse,
    fontWeight: '700',
    fontSize: 10.5,
  },
  notifMsg: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  notifTimeRow: {
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  notifTimeText: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 10.5,
  },
  btnPressed: {
    opacity: 0.75,
  },
});
