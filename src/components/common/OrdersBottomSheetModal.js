// Orders Bottom Sheet Modal Component ("جزء الطلبات بشكل بوب لطيف")
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  Pressable,
  Image,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import {
  X,
  Compass,
  FileText,
  Clock,
  Star,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Inbox,
} from 'lucide-react-native';

const closeBtnDim = 48;
const tabPillHeight = 48;
const orderAvatarDim = 48;
const onlineDotDim = 12;

export const OrdersBottomSheetModal = ({
  visible,
  orders = [],
  onClose,
  onSelectOrder,
  onTrackOrderOnMap,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();
  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'past'

  const activeOrders = orders.filter((o) => o.status !== 'completed' && o.status !== 'canceled');
  const pastOrders = orders.filter((o) => o.status === 'completed' || o.status === 'canceled');

  // Display orders based on tab
  const displayOrders = activeTab === 'active' ? activeOrders : pastOrders;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('orderDetails.closeBtn')}
          style={styles.backdropPressable}
          onPress={onClose}
        />

        <View style={styles.bottomSheetContainer}>
          {/* Top Drag Handle */}
          <View style={styles.sheetHandleBar} />

          {/* Header Row: Title & Close */}
          <View style={styles.sheetHeaderRow}>
            <View style={styles.titleColumn}>
              <Text style={styles.sheetTitleText}>
                {t('ordersPop.sheetTitle')}
              </Text>
              <Text style={styles.sheetSubtitleText}>
                {t('ordersPop.sheetSubtitle')}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('orderDetails.closeBtn')}
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}
            >
              <X size={20} color={colors.textPrimary} strokeWidth={2.4} />
            </Pressable>
          </View>

          {/* Tabs Filter Bar (Active vs Past) */}
          <View style={styles.tabsFilterBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('ordersPop.tabActive')}
              onPress={() => setActiveTab('active')}
              style={[
                styles.tabPill,
                activeTab === 'active' && styles.tabPillActive,
              ]}
            >
              <Text
                style={[
                  styles.tabPillText,
                  activeTab === 'active' && styles.tabPillTextActive,
                ]}
              >
                {t('ordersPop.tabActive')} ({activeOrders.length})
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('ordersPop.tabPast')}
              onPress={() => setActiveTab('past')}
              style={[
                styles.tabPill,
                activeTab === 'past' && styles.tabPillActive,
              ]}
            >
              <Text
                style={[
                  styles.tabPillText,
                  activeTab === 'past' && styles.tabPillTextActive,
                ]}
              >
                {t('ordersPop.tabPast')} ({pastOrders.length})
              </Text>
            </Pressable>
          </View>

          {/* Orders Scrollable Cards List */}
          <ScrollView
            style={styles.ordersScrollList}
            contentContainerStyle={styles.ordersScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {displayOrders.length === 0 ? (
              <View style={styles.emptyStateBox}>
                <Inbox size={42} color={colors.textMuted} strokeWidth={1.5} />
                <Text style={styles.emptyTitleText}>
                  {t('ordersPop.noActiveOrders')}
                </Text>
                <Text style={styles.emptyDescText}>
                  {t('ordersPop.noActiveDesc')}
                </Text>
              </View>
            ) : (
              displayOrders.map((item) => {
                const isActive = item.status !== 'completed' && item.status !== 'canceled';

                return (
                  <View key={item.id} style={styles.orderItemCard}>
                    {/* Top Row: ID, Date & Status */}
                    <View style={styles.cardTopRow}>
                      <View style={styles.orderIdGroup}>
                        <Text style={styles.cardOrderIdText}>
                          #{item.id}
                        </Text>
                        <Text style={styles.cardOrderDateText}>
                          {item.date}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.cardStatusPill,
                          isActive
                            ? styles.statusPillActive
                            : item.status === 'completed'
                            ? styles.statusPillCompleted
                            : styles.statusPillCanceled,
                        ]}
                      >
                        <View
                          style={[
                            styles.statusDot,
                            isActive
                              ? styles.statusDotActive
                              : item.status === 'completed'
                              ? styles.statusDotCompleted
                              : styles.statusDotCanceled,
                          ]}
                        />
                        <Text
                          style={[
                            styles.statusPillText,
                            isActive
                              ? styles.statusPillTextActive
                              : item.status === 'completed'
                              ? styles.statusPillTextCompleted
                              : styles.statusPillTextCanceled,
                          ]}
                        >
                          {isActive
                            ? t('ordersPop.statusEnRoute')
                            : item.status === 'completed'
                            ? t('ordersPop.statusCompleted')
                            : t('ordersPop.statusCanceled')}
                        </Text>
                      </View>
                    </View>

                    {/* Middle Row: Service & Specialist */}
                    <View style={styles.cardSpecialistRow}>
                      <View style={styles.avatarWrap}>
                        {(item.helperAvatar || item.avatar) ? (
                          <Image
                            source={{
                              uri: item.helperAvatar || item.avatar,
                            }}
                            style={styles.avatarImg}
                          />
                        ) : (
                          <View style={[styles.avatarImg, styles.avatarFallbackBox]}>
                            <Text style={styles.avatarFallbackText}>
                              {(item.helperName || item.technicianName || item.serviceName || item.title || 'خ').trim().charAt(0).toUpperCase()}
                            </Text>
                          </View>
                        )}
                        {isActive ? <View style={styles.onlineBadge} /> : null}
                      </View>

                      <View style={styles.specialistInfoCol}>
                        <Text style={styles.serviceTitleText}>
                          {item.serviceName || item.title}
                        </Text>
                        <Text style={styles.helperNameText}>
                          {item.helperName || item.technicianName}
                        </Text>

                        {/* Live Route ETA Badge (for active orders) */}
                        {isActive && item.distanceKm ? (
                          <View style={styles.liveEtaBadge}>
                            <Compass
                              size={12}
                              color={colors.brandPurple}
                              strokeWidth={2.2}
                            />
                            <Text style={styles.liveEtaText}>
                              {item.distanceKm} {t('lamarDesign.routeKm')} ·{' '}
                              {t('lamarDesign.routeArrivalIn')} {item.durationMin}{' '}
                              {t('lamarDesign.routeMinutes')}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      {/* Price Badge */}
                      <View style={styles.priceCol}>
                        <Text style={styles.priceLabel}>
                          {t('lamarDesign.priceQuoteLabel')}
                        </Text>
                        <Text style={styles.priceVal}>
                          {item.price} {t('lamarDesign.currencyUnit')}
                        </Text>
                      </View>
                    </View>

                    {/* Bottom Action Buttons Row */}
                    <View style={styles.cardActionsRow}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('ordersPop.viewOrderDetails')}
                        onPress={() => {
                          if (onSelectOrder) onSelectOrder(item);
                        }}
                        style={({ pressed }) => [
                          styles.detailsActionBtn,
                          pressed && styles.detailsActionBtnPressed,
                        ]}
                      >
                        <FileText
                          size={16}
                          color={colors.textPrimary}
                          strokeWidth={2.2}
                        />
                        <Text style={styles.detailsActionBtnText}>
                          {t('ordersPop.viewOrderDetails')}
                        </Text>
                        {isRTL ? (
                          <ChevronLeft
                            size={16}
                            color={colors.textPrimary}
                            strokeWidth={2.2}
                          />
                        ) : (
                          <ChevronRight
                            size={16}
                            color={colors.textPrimary}
                            strokeWidth={2.2}
                          />
                        )}
                      </Pressable>

                      {isActive && onTrackOrderOnMap ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('ordersPop.trackLive')}
                          onPress={() => {
                            onClose();
                            onTrackOrderOnMap(item);
                          }}
                          style={({ pressed }) => [
                            styles.trackMapBtn,
                            pressed && styles.trackMapBtnPressed,
                          ]}
                        >
                          <Compass
                            size={16}
                            color={colors.textInverse}
                            strokeWidth={2.2}
                          />
                          <Text style={styles.trackMapBtnText}>
                            {t('ordersPop.trackLive')}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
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
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  backdropPressable: {
    ...StyleSheet.absoluteFillObject,
  },
  bottomSheetContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    maxHeight: '88%',
    paddingBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sheetHandleBar: {
    width: 48,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },

  // Header Row
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  titleColumn: {
    flex: 1,
  },
  sheetTitleText: {
    ...typography.h3,
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  sheetSubtitleText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeButton: {
    width: closeBtnDim,
    height: closeBtnDim,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  closeButtonPressed: {
    backgroundColor: colors.border,
  },

  // Tabs Filter Bar
  tabsFilterBar: {
    flexDirection: 'row',
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceSubtle,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabPill: {
    flex: 1,
    minHeight: tabPillHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabPillActive: {
    backgroundColor: colors.brandPurple,
    borderColor: colors.brandPurple,
  },
  tabPillText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  tabPillTextActive: {
    color: colors.textInverse,
    fontWeight: '800',
  },

  // Orders Scroll List
  ordersScrollList: {
    maxHeight: 480,
  },
  ordersScrollContent: {
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
  },

  // Empty State
  emptyStateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyTitleText: {
    ...typography.h3,
    fontSize: 16,
    color: colors.textPrimary,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  emptyDescText: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },

  // Order Card
  orderItemCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.cardPadding,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.solidBlack,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceSubtle,
  },
  orderIdGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardOrderIdText: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.textPrimary,
    marginRight: spacing.xs,
  },
  cardOrderDateText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
  },
  cardStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  statusPillActive: {
    backgroundColor: colors.brandPurpleBg,
  },
  statusPillCompleted: {
    backgroundColor: colors.surfaceSubtle,
  },
  statusPillCanceled: {
    backgroundColor: colors.surfaceSubtle,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    marginRight: 4,
  },
  statusDotActive: {
    backgroundColor: colors.brandPurple,
  },
  statusDotCompleted: {
    backgroundColor: colors.onlineGreen,
  },
  statusDotCanceled: {
    backgroundColor: colors.status.error,
  },
  statusPillText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '800',
  },
  statusPillTextActive: {
    color: colors.brandPurple,
  },
  statusPillTextCompleted: {
    color: colors.onlineGreen,
  },
  statusPillTextCanceled: {
    color: colors.status.error,
  },

  // Specialist Row
  cardSpecialistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  avatarWrap: {
    position: 'relative',
    marginRight: spacing.sm,
  },
  avatarImg: {
    width: orderAvatarDim,
    height: orderAvatarDim,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
  },
  avatarFallbackBox: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  avatarFallbackText: {
    ...typography.bodyMedium,
    color: colors.primary,
    fontWeight: '800',
  },
  onlineBadge: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: onlineDotDim,
    height: onlineDotDim,
    borderRadius: radius.full,
    backgroundColor: colors.onlineGreen,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  specialistInfoCol: {
    flex: 1,
  },
  serviceTitleText: {
    ...typography.bodyMedium,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  helperNameText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 1,
  },
  liveEtaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brandPurpleBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  liveEtaText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    color: colors.brandPurple,
    marginLeft: 3,
  },
  priceCol: {
    alignItems: 'flex-end',
    marginLeft: spacing.xs,
  },
  priceLabel: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textMuted,
  },
  priceVal: {
    ...typography.bodyMedium,
    fontWeight: '900',
    color: colors.textPrimary,
    marginTop: 1,
  },

  // Bottom Actions Row
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  detailsActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
  },
  detailsActionBtnPressed: {
    backgroundColor: colors.border,
  },
  detailsActionBtnText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
    marginHorizontal: 6,
  },
  trackMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: spacing.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.brandPurple,
    paddingHorizontal: spacing.md,
    marginLeft: spacing.xs,
  },
  trackMapBtnPressed: {
    backgroundColor: colors.brandPurpleDark,
  },
  trackMapBtnText: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.textInverse,
    marginLeft: 6,
  },
});

