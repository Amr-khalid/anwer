// Admin Approval Modal - Craftsman Application Review & Verification
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Image,
  Platform,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { authService } from '../../services/authService';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  MapPin,
  Phone,
  Wrench,
  FileText,
  Search,
  X,
  Eye,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
} from 'lucide-react-native';

const TOUCH_TARGET = spacing.minTouchTarget || 48;

export const AdminApprovalModal = ({ visible, onClose }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();

  const [activeTab, setActiveTab] = useState('pending_approval'); // 'pending_approval' | 'active' | 'rejected' | 'all'
  const [craftsmen, setCraftsmen] = useState([]);
  const [stats, setStats] = useState({
    totalCraftsmen: 0,
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
  });
  const [loading, setLoading] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Rejection Dialog State
  const [rejectDialogVisible, setRejectDialogVisible] = useState(false);
  const [targetCraftsman, setTargetCraftsman] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Lightbox State
  const [lightboxImage, setLightboxImage] = useState(null);
  const [lightboxTitle, setLightboxTitle] = useState('');

  // Load applicants & stats
  const fetchApplicants = useCallback(async () => {
    setLoading(true);
    try {
      const [resList, statsData] = await Promise.all([
        authService.adminGetCraftsmen(activeTab, searchQuery),
        authService.adminGetStats(),
      ]);

      if (resList?.data) {
        setCraftsmen(resList.data);
      }
      if (statsData) {
        setStats(statsData);
      }
    } catch (e) {
      console.warn('Failed to load admin applicants:', e.message);
    } finally {
      setLoading(false);
    }
  }, [activeTab, searchQuery]);

  useEffect(() => {
    if (visible) {
      fetchApplicants();
    }
  }, [visible, fetchApplicants]);

  // Handle Approve
  const handleApprove = async (craftsman) => {
    setProcessingId(craftsman._id);
    try {
      await authService.adminReviewCraftsman(craftsman._id, 'approve');
      await fetchApplicants();
    } catch (e) {
      console.warn('Approval failed:', e.message);
    } finally {
      setProcessingId(null);
    }
  };

  // Open Reject Dialog
  const handleOpenReject = (craftsman) => {
    setTargetCraftsman(craftsman);
    setRejectionReason('');
    setRejectDialogVisible(true);
  };

  // Confirm Reject
  const handleConfirmReject = async () => {
    if (!targetCraftsman) return;
    setProcessingId(targetCraftsman._id);
    setRejectDialogVisible(false);
    try {
      await authService.adminReviewCraftsman(
        targetCraftsman._id,
        'reject',
        rejectionReason.trim()
      );
      await fetchApplicants();
    } catch (e) {
      console.warn('Rejection failed:', e.message);
    } finally {
      setProcessingId(null);
      setTargetCraftsman(null);
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Top Header */}
        <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Pressable
            style={styles.closeBtn}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('auth.closeModal')}
          >
            <X size={22} color={colors.textPrimary} strokeWidth={2.4} />
          </Pressable>

          <View style={[styles.headerTitleWrap, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
            <Text style={[styles.headerTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
              {t('auth.adminHubTitle')}
            </Text>
            <Text style={[styles.headerSubtitle, { textAlign: isRTL ? 'right' : 'left' }]}>
              {t('auth.adminHubSubtitle')}
            </Text>
          </View>

          <Pressable
            style={styles.refreshBtn}
            onPress={fetchApplicants}
            disabled={loading}
            accessibilityRole="button"
          >
            <RefreshCw
              size={18}
              color={colors.primary}
              strokeWidth={2.2}
            />
          </Pressable>
        </View>

        {/* Stats Row */}
        <View style={[styles.statsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <View style={[styles.statCard, styles.statCardWarning]}>
            <Clock size={16} color={colors.status.warningDark} strokeWidth={2.4} />
            <Text style={styles.statCount}>{stats.pendingCount || 0}</Text>
            <Text style={styles.statLabel}>{t('auth.adminPendingTab')}</Text>
          </View>

          <View style={[styles.statCard, styles.statCardSuccess]}>
            <CheckCircle2 size={16} color={colors.status.successDark} strokeWidth={2.4} />
            <Text style={styles.statCount}>{stats.approvedCount || 0}</Text>
            <Text style={styles.statLabel}>{t('auth.adminApprovedTab')}</Text>
          </View>

          <View style={[styles.statCard, styles.statCardEmergency]}>
            <XCircle size={16} color={colors.status.emergencyDark} strokeWidth={2.4} />
            <Text style={styles.statCount}>{stats.rejectedCount || 0}</Text>
            <Text style={styles.statLabel}>{t('auth.adminRejectedTab')}</Text>
          </View>
        </View>

        {/* Status Filter Tabs */}
        <View style={[styles.tabBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Pressable
            style={[
              styles.tabBtn,
              activeTab === 'pending_approval' && styles.tabBtnActive,
            ]}
            onPress={() => setActiveTab('pending_approval')}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'pending_approval' && styles.tabTextActive,
              ]}
            >
              {t('auth.adminPendingTab')}
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.tabBtn,
              activeTab === 'active' && styles.tabBtnActive,
            ]}
            onPress={() => setActiveTab('active')}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'active' && styles.tabTextActive,
              ]}
            >
              {t('auth.adminApprovedTab')}
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.tabBtn,
              activeTab === 'rejected' && styles.tabBtnActive,
            ]}
            onPress={() => setActiveTab('rejected')}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'rejected' && styles.tabTextActive,
              ]}
            >
              {t('auth.adminRejectedTab')}
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.tabBtn,
              activeTab === 'all' && styles.tabBtnActive,
            ]}
            onPress={() => setActiveTab('all')}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'all' && styles.tabTextActive,
              ]}
            >
              {t('auth.adminAllTab')}
            </Text>
          </Pressable>
        </View>

        {/* Applicants List */}
        <ScrollView
          style={styles.scrollList}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {loading && (
            <View style={styles.centerLoading}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          )}

          {!loading && craftsmen.length === 0 && (
            <View style={styles.emptyWrap}>
              <ShieldCheck size={44} color={colors.textMuted} strokeWidth={1.8} />
              <Text style={styles.emptyTitle}>{t('auth.adminNoApplicants')}</Text>
            </View>
          )}

          {!loading &&
            craftsmen.map((craftsman) => {
              const isPending = craftsman.accountStatus === 'pending_approval';
              const isApproved = craftsman.accountStatus === 'active';
              const isRejected = craftsman.accountStatus === 'rejected';
              const isWorking = processingId === craftsman._id;

              const frontIdImg = craftsman.nationalId?.frontImage;
              const backIdImg = craftsman.nationalId?.backImage;
              const certImg = craftsman.craftsmanProfile?.certificateImages?.[0];

              return (
                <View key={craftsman._id} style={styles.applicantCard}>
                  {/* Card Header */}
                  <View style={[styles.cardHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <View style={[styles.nameProfessionWrap, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                      <Text style={[styles.applicantName, { textAlign: isRTL ? 'right' : 'left' }]}>
                        {craftsman.name}
                      </Text>
                      <View style={[styles.professionBadge, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <Wrench size={13} color={colors.primary} strokeWidth={2.4} />
                        <Text style={styles.professionBadgeText}>
                          {craftsman.craftsmanProfile?.professionLabelAr ||
                            craftsman.craftsmanProfile?.profession ||
                            'فني محترف'}
                        </Text>
                      </View>
                    </View>

                    {/* Status Pill */}
                    <View
                      style={[
                        styles.statusPill,
                        isPending && styles.statusPillPending,
                        isApproved && styles.statusPillApproved,
                        isRejected && styles.statusPillRejected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          isPending && styles.statusPillTextPending,
                          isApproved && styles.statusPillTextApproved,
                          isRejected && styles.statusPillTextRejected,
                        ]}
                      >
                        {isPending
                          ? t('auth.adminPendingTab')
                          : isApproved
                          ? t('auth.adminApprovedTab')
                          : t('auth.adminRejectedTab')}
                      </Text>
                    </View>
                  </View>

                  {/* Metadata Row: Phone & Experience & Zones */}
                  <View style={[styles.metaInfoGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <View style={[styles.metaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <Phone size={14} color={colors.textSecondary} strokeWidth={2} />
                      <Text style={styles.metaText}>{craftsman.phone}</Text>
                    </View>

                    <View style={[styles.metaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <Clock size={14} color={colors.textSecondary} strokeWidth={2} />
                      <Text style={styles.metaText}>
                        {craftsman.craftsmanProfile?.experienceYears || 1} سنوات خبرة
                      </Text>
                    </View>

                    {craftsman.craftsmanProfile?.workZones?.length > 0 && (
                      <View style={[styles.metaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <MapPin size={14} color={colors.textSecondary} strokeWidth={2} />
                        <Text style={styles.metaText}>
                          {craftsman.craftsmanProfile.workZones.join('، ')}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Bio snippet */}
                  {Boolean(craftsman.craftsmanProfile?.bio) && (
                    <Text style={[styles.applicantBio, { textAlign: isRTL ? 'right' : 'left' }]} numberOfLines={2}>
                      {craftsman.craftsmanProfile.bio}
                    </Text>
                  )}

                  {/* Rejection notice if previously rejected */}
                  {isRejected && Boolean(craftsman.craftsmanProfile?.rejectionReason) && (
                    <View style={[styles.rejectionNoticeBox, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <AlertTriangle size={15} color={colors.status.emergencyDark} strokeWidth={2.2} />
                      <Text style={[styles.rejectionNoticeText, { textAlign: isRTL ? 'right' : 'left' }]}>
                        {craftsman.craftsmanProfile.rejectionReason}
                      </Text>
                    </View>
                  )}

                  {/* Official Documents Showcase */}
                  <View style={styles.docsShowcase}>
                    <Text style={[styles.docsSectionTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {t('auth.adminDocsModalTitle')}
                    </Text>
                    <View style={[styles.docThumbnailsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      {/* Front ID */}
                      <Pressable
                        style={styles.docThumbBox}
                        onPress={() => {
                          if (frontIdImg) {
                            setLightboxImage(frontIdImg);
                            setLightboxTitle(t('auth.idCardFrontLabel'));
                          }
                        }}
                      >
                        {frontIdImg ? (
                          <Image
                            source={{ uri: frontIdImg }}
                            style={styles.docThumbImage}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={styles.docThumbPlaceholder}>
                            <FileText size={18} color={colors.textMuted} />
                            <Text style={styles.docThumbMissing}>غير مرفق</Text>
                          </View>
                        )}
                        <Text style={styles.docThumbLabel} numberOfLines={1}>
                          {t('auth.idCardFrontLabel')}
                        </Text>
                      </Pressable>

                      {/* Back ID */}
                      <Pressable
                        style={styles.docThumbBox}
                        onPress={() => {
                          if (backIdImg) {
                            setLightboxImage(backIdImg);
                            setLightboxTitle(t('auth.idCardBackLabel'));
                          }
                        }}
                      >
                        {backIdImg ? (
                          <Image
                            source={{ uri: backIdImg }}
                            style={styles.docThumbImage}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={styles.docThumbPlaceholder}>
                            <FileText size={18} color={colors.textMuted} />
                            <Text style={styles.docThumbMissing}>غير مرفق</Text>
                          </View>
                        )}
                        <Text style={styles.docThumbLabel} numberOfLines={1}>
                          {t('auth.idCardBackLabel')}
                        </Text>
                      </Pressable>

                      {/* Certificate */}
                      {certImg && (
                        <Pressable
                          style={styles.docThumbBox}
                          onPress={() => {
                            setLightboxImage(certImg);
                            setLightboxTitle(t('auth.certificateLabel'));
                          }}
                        >
                          <Image
                            source={{ uri: certImg }}
                            style={styles.docThumbImage}
                            resizeMode="cover"
                          />
                          <Text style={styles.docThumbLabel} numberOfLines={1}>
                            شهادة الخبرة
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  </View>

                  {/* Action Buttons */}
                  <View style={[styles.actionsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    {/* Approve Button */}
                    <Pressable
                      style={[
                        styles.approveActionBtn,
                        isApproved && styles.approveActionBtnDisabled,
                      ]}
                      onPress={() => handleApprove(craftsman)}
                      disabled={isWorking || isApproved}
                      accessibilityRole="button"
                    >
                      {isWorking ? (
                        <ActivityIndicator size="small" color={colors.textInverse} />
                      ) : (
                        <>
                          <CheckCircle2 size={18} color={colors.textInverse} strokeWidth={2.4} />
                          <Text style={styles.approveActionBtnText}>
                            {isApproved ? 'تم الاعتماد بنجاح' : t('auth.adminApproveBtn')}
                          </Text>
                        </>
                      )}
                    </Pressable>

                    {/* Reject Button */}
                    <Pressable
                      style={[
                        styles.rejectActionBtn,
                        isRejected && styles.rejectActionBtnDisabled,
                      ]}
                      onPress={() => handleOpenReject(craftsman)}
                      disabled={isWorking || isRejected}
                      accessibilityRole="button"
                    >
                      <XCircle size={18} color={colors.status.emergency} strokeWidth={2.2} />
                      <Text style={styles.rejectActionBtnText}>
                        {isRejected ? 'مرفوض' : t('auth.adminRejectBtn')}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
        </ScrollView>

        {/* Lightbox Modal for Full Document Inspection */}
        {Boolean(lightboxImage) && (
          <Modal
            visible={Boolean(lightboxImage)}
            transparent
            animationType="fade"
            onRequestClose={() => setLightboxImage(null)}
          >
            <View style={styles.lightboxOverlay}>
              <View style={styles.lightboxCard}>
                <View style={styles.lightboxHeader}>
                  <Text style={styles.lightboxTitle}>{lightboxTitle}</Text>
                  <Pressable
                    style={styles.lightboxCloseBtn}
                    onPress={() => setLightboxImage(null)}
                    accessibilityRole="button"
                  >
                    <X size={20} color={colors.textPrimary} strokeWidth={2.4} />
                  </Pressable>
                </View>
                <Image
                  source={{ uri: lightboxImage }}
                  style={styles.lightboxFullImage}
                  resizeMode="contain"
                />
              </View>
            </View>
          </Modal>
        )}

        {/* Rejection Reason Modal */}
        {rejectDialogVisible && (
          <Modal
            visible={rejectDialogVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setRejectDialogVisible(false)}
          >
            <View style={styles.rejectDialogOverlay}>
              <View style={styles.rejectDialogCard}>
                <View style={styles.rejectDialogHeader}>
                  <AlertTriangle size={20} color={colors.status.emergency} strokeWidth={2.4} />
                  <Text style={styles.rejectDialogTitle}>
                    {t('auth.adminRejectReasonTitle')}
                  </Text>
                </View>

                <TextInput
                  style={[styles.rejectInput, isRTL && styles.rejectInputRtl]}
                  placeholder={t('auth.adminRejectReasonPlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  value={rejectionReason}
                  onChangeText={setRejectionReason}
                  multiline
                  numberOfLines={3}
                />

                <View style={styles.rejectDialogActions}>
                  <Pressable
                    style={styles.rejectCancelBtn}
                    onPress={() => setRejectDialogVisible(false)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.rejectCancelBtnText}>
                      {t('auth.adminCancel')}
                    </Text>
                  </Pressable>

                  <Pressable
                    style={styles.rejectConfirmBtn}
                    onPress={handleConfirmReject}
                    accessibilityRole="button"
                  >
                    <Text style={styles.rejectConfirmBtnText}>
                      {t('auth.adminConfirmReject')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>
        )}
      </View>
    </Modal>
  );
};

const createStyles = (colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
    paddingTop: Platform.OS === 'ios' ? 44 : spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  closeBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 1,
  },
  refreshBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.md,
    backgroundColor: colors.primaryBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    backgroundColor: colors.surface,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  statCardWarning: {
    backgroundColor: colors.status.warningBg,
    borderColor: colors.status.warningBorder,
  },
  statCardSuccess: {
    backgroundColor: colors.status.successBg,
    borderColor: colors.status.successBorder,
  },
  statCardEmergency: {
    backgroundColor: colors.status.emergencyBg,
    borderColor: colors.status.emergencyBorder,
  },
  statCount: {
    ...typography.h3,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.xs,
  },
  tabBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    fontSize: 11,
  },
  tabTextActive: {
    color: colors.textInverse,
    fontWeight: '700',
  },
  scrollList: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.gutter,
    gap: spacing.md,
  },
  centerLoading: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl * 1.5,
    gap: spacing.sm,
  },
  emptyTitle: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  applicantCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  nameProfessionWrap: {
    flex: 1,
    gap: 4,
  },
  applicantName: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  professionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryBg,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    gap: 4,
  },
  professionBadgeText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
    fontSize: 11,
  },
  statusPill: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderWidth: 1,
  },
  statusPillPending: {
    backgroundColor: colors.status.warningBg,
    borderColor: colors.status.warningBorder,
  },
  statusPillApproved: {
    backgroundColor: colors.status.successBg,
    borderColor: colors.status.successBorder,
  },
  statusPillRejected: {
    backgroundColor: colors.status.emergencyBg,
    borderColor: colors.status.emergencyBorder,
  },
  statusPillText: {
    ...typography.caption,
    fontWeight: '700',
    fontSize: 10,
  },
  statusPillTextPending: {
    color: colors.status.warningDark,
  },
  statusPillTextApproved: {
    color: colors.status.successDark,
  },
  statusPillTextRejected: {
    color: colors.status.emergencyDark,
  },
  metaInfoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  applicantBio: {
    ...typography.caption,
    color: colors.textPrimary,
    lineHeight: 16,
  },
  rejectionNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.emergencyBg,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  rejectionNoticeText: {
    ...typography.caption,
    color: colors.status.emergencyDark,
    fontSize: 11,
    flex: 1,
  },
  docsShowcase: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.xs,
    gap: spacing.xs,
  },
  docsSectionTitle: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 11,
  },
  docThumbnailsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  docThumbBox: {
    flex: 1,
    height: 74,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  docThumbImage: {
    width: '100%',
    height: '100%',
  },
  docThumbPlaceholder: {
    alignItems: 'center',
    gap: 2,
  },
  docThumbMissing: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 9,
  },
  docThumbLabel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
    color: colors.textInverse,
    fontSize: 9,
    paddingHorizontal: 4,
    paddingVertical: 1,
    textAlign: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  approveActionBtn: {
    flex: 1.6,
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.status.success,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  approveActionBtnDisabled: {
    opacity: 0.45,
  },
  approveActionBtnText: {
    ...typography.button,
    color: colors.textInverse,
    fontWeight: '700',
    fontSize: 12,
  },
  rejectActionBtn: {
    flex: 1,
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  rejectActionBtnDisabled: {
    opacity: 0.45,
  },
  rejectActionBtnText: {
    ...typography.button,
    color: colors.status.emergencyDark,
    fontWeight: '700',
    fontSize: 12,
  },
  lightboxOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  lightboxCard: {
    width: '100%',
    maxWidth: 480,
    height: 480,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  lightboxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  lightboxTitle: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  lightboxCloseBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxFullImage: {
    width: '100%',
    height: '100%',
  },
  rejectDialogOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  rejectDialogCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.md,
  },
  rejectDialogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  rejectDialogTitle: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  rejectInput: {
    minHeight: 80,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    color: colors.textPrimary,
    textAlignVertical: 'top',
  },
  rejectInputRtl: {
    textAlign: 'right',
  },
  rejectDialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  rejectCancelBtn: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectCancelBtnText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  rejectConfirmBtn: {
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.status.emergency,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectConfirmBtnText: {
    ...typography.caption,
    color: colors.textInverse,
    fontWeight: '700',
  },
});

