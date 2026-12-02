// Order Details Modal Component ("جزء تفاصيل الطلب")
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  Pressable,
  Image,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { useAuth } from '../../context/AuthContext';
import { isUserOwnRequest } from '../../utils/requestOwnership';
import { ImageGalleryModal } from './ImageGalleryModal';
import { VoiceWaveform } from './VoiceWaveform';
import {
  speakText,
  stopSpeaking,
  buildTitleAndDescriptionSpeech,
  extractVoiceNoteText,
} from '../../utils/mediaUtils';
import { audioService, isPlayableAudioUri } from '../../utils/audioPlayer';
import { requestService } from '../../services/requestService';
import {
  X,
  Star,
  ShieldCheck,
  PhoneCall,
  MessageCircle,
  MapPin,
  Clock,
  Compass,
  Receipt,
  AlertCircle,
  Volume2,
  VolumeX,
  Mic,
  Camera,
  Play,
  Pause,
  Maximize2,
  Check,
  FileText,
} from 'lucide-react-native';

const closeBtnDim = 48;
const callBtnDim = 48;
const techAvatarDim = 54;
const onlineDotDim = 12;
const dividerLineHeight = 32;
const waveBarsHeight = 24;
const playBtnRadius = 24;

export const OrderDetailsModal = ({
  visible,
  order = null,
  onClose,
  onTrackOnMap,
  onOpenChat,
  onCancelOrder,
  onMakeOffer,
  navigation,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL, locale } = useLocalization();
  const { user } = useAuth();

  const [liveOrder, setLiveOrder] = useState(order);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [isPlayingTts, setIsPlayingTts] = useState(false);
  const [isPlayingExtractedTts, setIsPlayingExtractedTts] = useState(false);
  const [isPlayingRealVoice, setIsPlayingRealVoice] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioTotalDuration, setAudioTotalDuration] = useState(0);
  const [extractedVoiceText, setExtractedVoiceText] = useState('');
  const [voiceExtractNotice, setVoiceExtractNotice] = useState('');
  const [isExtractingVoice, setIsExtractingVoice] = useState(false);
  const [extractProgressLabel, setExtractProgressLabel] = useState('');

  // Sync with prop & fetch full MongoDB document if available
  useEffect(() => {
    setLiveOrder(order);
    if (visible && (order?.id || order?._id)) {
      const orderId = String(order.id || order._id);
      if (orderId && orderId.length === 24) {
        requestService
          .getRequestById(orderId)
          .then((fullDoc) => {
            if (fullDoc) {
              setLiveOrder((prev) => ({
                ...(prev || {}),
                ...fullDoc,
                id: fullDoc._id || fullDoc.id || prev?.id,
                title: fullDoc.title || prev?.title,
                notes: fullDoc.description || prev?.notes,
                voiceNote: fullDoc.voiceNote || prev?.voiceNote,
                images:
                  Array.isArray(fullDoc.images) && fullDoc.images.length > 0
                    ? fullDoc.images
                    : prev?.images,
                requesterName:
                  fullDoc.requester?.name || fullDoc.requesterName || prev?.requesterName,
                requesterPhone:
                  fullDoc.requester?.phone || fullDoc.requesterPhone || prev?.requesterPhone,
                requesterAvatar:
                  fullDoc.requester?.avatar || fullDoc.requesterAvatar || prev?.requesterAvatar,
              }));
            }
          })
          .catch(() => {});
      }
    }
  }, [visible, order]);

  // Stop real voice and speech synthesis on unmount or when modal hides
  useEffect(() => {
    return () => {
      try {
        audioService.stop();
      } catch (_) {}
      try {
        stopSpeaking();
      } catch (_) {}
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      try {
        audioService.stop();
      } catch (_) {}
      try {
        stopSpeaking();
      } catch (_) {}
      setIsPlayingRealVoice(false);
      setIsPlayingTts(false);
      setIsPlayingExtractedTts(false);
      setAudioCurrentTime(0);
      setExtractedVoiceText('');
      setVoiceExtractNotice('');
      setExtractProgressLabel('');
      setIsExtractingVoice(false);
    }
  }, [visible]);

  const activeOrder = liveOrder || order;

  // Safely derive audio fields BEFORE early return so all hooks maintain invariant call order
  const rawVoice = activeOrder?.voiceNote || activeOrder?.voice || activeOrder?.audioUri || null;
  const audioUri = isPlayableAudioUri(rawVoice)
    ? rawVoice
    : (rawVoice?.audioUri || rawVoice?.url || rawVoice?.uri || null);

  const hasRecordedVoice = Boolean(audioUri || rawVoice?.hasVoiceNote);
  const voiceDurationSec =
    Number(rawVoice?.duration) || (audioTotalDuration > 0 ? Math.round(audioTotalDuration) : 14);
  const voiceTranscription =
    typeof (activeOrder?.voiceTranscription || rawVoice?.transcription || rawVoice?.text) === 'string'
      ? (activeOrder?.voiceTranscription || rawVoice?.transcription || rawVoice?.text)
      : '';
  const displayVoiceText = (extractedVoiceText || voiceTranscription || '').trim();

  // Timer simulation for TTS fallback waveform progress (MUST stay before conditional return)
  useEffect(() => {
    let timer;
    const isRealFile = isPlayableAudioUri(audioUri);
    if (visible && isPlayingRealVoice && !isRealFile) {
      timer = setInterval(() => {
        setAudioCurrentTime((prev) => {
          const maxDur = audioTotalDuration || voiceDurationSec || 6;
          if (prev >= maxDur) {
            clearInterval(timer);
            return maxDur;
          }
          return prev + 0.5;
        });
      }, 500);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [visible, isPlayingRealVoice, audioUri, audioTotalDuration, voiceDurationSec]);

  const handleCloseModal = () => {
    try {
      audioService.stop();
    } catch (_) {}
    try {
      stopSpeaking();
    } catch (_) {}
    setIsPlayingRealVoice(false);
    setIsPlayingTts(false);
    setAudioCurrentTime(0);
    if (typeof onClose === 'function') {
      onClose();
    }
  };

  if (!activeOrder || !visible) return null;

  const safeString = (val, fallback = '') => {
    if (typeof val === 'string' && val.trim()) return val;
    if (typeof val === 'number' && !isNaN(val)) return String(val);
    return fallback;
  };

  const orderDate =
    safeString(activeOrder.date) ||
    (activeOrder.createdAt
      ? new Date(activeOrder.createdAt).toLocaleDateString('ar-EG', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : `${t('chat.todayLabel')} · ${t('chat.timeNow')}`);

  const status = safeString(activeOrder.status, 'open'); // 'open' | 'in_progress' | 'completed' | 'canceled'
  const serviceTitle =
    safeString(activeOrder.serviceName) ||
    safeString(activeOrder.title) ||
    safeString(activeOrder.requestTitle) ||
    t('categories.roadside.services.battery');

  const isAssigned = Boolean(activeOrder.assignedExecutor || activeOrder.technicianName);
  const personSectionTitle = isAssigned ? t('orderDetails.assignedTech') : t('orderDetails.requesterLabel');

  const helperName =
    safeString(activeOrder.helperName) ||
    safeString(activeOrder.technicianName) ||
    safeString(activeOrder.assignedExecutor?.name) ||
    safeString(activeOrder.requesterName) ||
    safeString(activeOrder.requester?.name) ||
    (isAssigned ? t('chat.helperRoleLabel') : t('orderDetails.requesterLabel'));

  const rawAvatar =
    activeOrder.helperAvatar ||
    activeOrder.avatar ||
    activeOrder.assignedExecutor?.avatar ||
    activeOrder.requesterAvatar ||
    activeOrder.requester?.avatar;

  const helperAvatar =
    rawAvatar && typeof rawAvatar === 'string' && rawAvatar.trim()
      ? rawAvatar.trim()
      : '';

  const helperCategory =
    safeString(activeOrder.helperCategory) ||
    safeString(activeOrder.categoryLabel) ||
    safeString(activeOrder.category) ||
    '';

  const contactPhone =
    safeString(activeOrder.helperPhone) ||
    safeString(activeOrder.technicianPhone) ||
    safeString(activeOrder.requesterPhone) ||
    safeString(activeOrder.requester?.phone) ||
    safeString(activeOrder.phone) ||
    '';

  const rawRating =
    typeof activeOrder.rating === 'object' && activeOrder.rating !== null
      ? activeOrder.rating?.average ?? 0
      : activeOrder.rating ?? 0;
  const rating = Number(rawRating) > 0 ? String(Number(rawRating).toFixed(1)) : '';
  const rawReviews =
    typeof activeOrder.rating === 'object' && activeOrder.rating !== null
      ? activeOrder.rating?.count ?? activeOrder.reviews ?? 0
      : activeOrder.reviews ?? 0;
  const reviews = String(Number(rawReviews) || 0);
  const userOrderRating =
    typeof activeOrder.rating === 'number' && activeOrder.rating > 0
      ? activeOrder.rating
      : null;
  const orderReviewText =
    typeof activeOrder.review === 'string' ? activeOrder.review.trim() : '';
  const distanceKm = activeOrder.distanceKm || activeOrder.distance ? String(activeOrder.distanceKm || activeOrder.distance) : '';
  const durationMin = activeOrder.durationMin || activeOrder.eta ? String(activeOrder.durationMin || activeOrder.eta) : '';

  const address =
    safeString(activeOrder.address) ||
    safeString(activeOrder.location?.addressName) ||
    safeString(activeOrder.addressName) ||
    safeString(activeOrder.location) ||
    t('defaultAddress');

  const rawBudgetMin = Number(activeOrder.budgetMin || activeOrder.budget?.min || 0);
  const rawBudgetMax = Number(activeOrder.budgetMax || activeOrder.budget?.max || 0);
  const price =
    safeString(activeOrder.price) ||
    (rawBudgetMin > 0 || rawBudgetMax > 0 ? `${rawBudgetMin} - ${rawBudgetMax}` : '0');
  const problemNotes =
    safeString(activeOrder.notes) ||
    safeString(activeOrder.description) ||
    '';

  const rawPhotos = activeOrder.photos || activeOrder.images || activeOrder.image || [];
  const rawList = Array.isArray(rawPhotos) ? rawPhotos : (rawPhotos ? [rawPhotos] : []);
  const orderImages = rawList
    .map((img) => (typeof img === 'string' ? img : (img?.uri || img?.url || '')))
    .filter(Boolean);

  // Play/Stop clear, soft Text-to-Speech reading of both Request Title & Description
  const handleToggleTts = () => {
    if (isPlayingTts) {
      stopSpeaking();
      setIsPlayingTts(false);
    } else {
      if (isPlayingRealVoice) {
        audioService.stop();
        setIsPlayingRealVoice(false);
      }
      setIsPlayingExtractedTts(false);
      const textToSpeak = buildTitleAndDescriptionSpeech(
        serviceTitle,
        problemNotes,
        t('orderDetails.ttsTitlePrefix'),
        t('orderDetails.ttsDescPrefix')
      );
      if (!textToSpeak.trim()) return;
      setIsPlayingTts(true);
      speakText(textToSpeak, {
        onEnd: () => setIsPlayingTts(false),
        onError: () => setIsPlayingTts(false),
      });
    }
  };

  // Extract readable text strictly from the requester's voice note itself (Whisper AI)
  const handleExtractVoiceText = async () => {
    if (isExtractingVoice) return;
    setIsExtractingVoice(true);
    setVoiceExtractNotice('');
    setExtractProgressLabel(t('orderDetails.extractingVoiceText'));
    try {
      const res = await extractVoiceNoteText({
        audioUri: audioUri || '',
        existingTranscription: voiceTranscription,
        durationSec: voiceDurationSec,
        locale,
        onProgress: ({ stage, percent }) => {
          if (stage === 'loading') {
            setExtractProgressLabel(
              percent > 0
                ? `${t('orderDetails.voiceAiLoadingModel')} ${percent}%`
                : t('orderDetails.voiceAiLoadingModel')
            );
          } else {
            setExtractProgressLabel(t('orderDetails.voiceAiAnalyzing'));
          }
        },
      });
      if (res?.text) {
        setExtractedVoiceText(res.text);
        const orderId = activeOrder?._id || activeOrder?.id;
        if (orderId && res.text !== voiceTranscription) {
          setLiveOrder((prev) => (prev ? { ...prev, voiceTranscription: res.text } : prev));
          requestService.updateVoiceTranscription(String(orderId), res.text).catch(() => {});
        }
      } else {
        setVoiceExtractNotice(
          res?.emptyReason === 'silent_audio'
            ? t('orderDetails.voiceSilentAudio')
            : t('orderDetails.noVoiceSpeechCaptured')
        );
      }
      if (res?.durationSec > 0 && !audioTotalDuration) {
        setAudioTotalDuration(res.durationSec);
      }
    } finally {
      setIsExtractingVoice(false);
      setExtractProgressLabel('');
    }
  };

  // Read extracted voice transcription aloud smoothly
  const handleToggleExtractedSpeech = () => {
    if (isPlayingExtractedTts) {
      stopSpeaking();
      setIsPlayingExtractedTts(false);
      return;
    }
    if (!displayVoiceText) return;
    if (isPlayingRealVoice) {
      audioService.stop();
      setIsPlayingRealVoice(false);
    }
    setIsPlayingTts(false);
    setIsPlayingExtractedTts(true);
    speakText(displayVoiceText, {
      onEnd: () => setIsPlayingExtractedTts(false),
      onError: () => setIsPlayingExtractedTts(false),
    });
  };

  // Play/Pause REAL voice note recorded by the order creator
  const handleToggleRealVoicePlay = () => {
    if (isPlayingRealVoice) {
      if (isPlayableAudioUri(audioUri)) {
        audioService.pause();
      } else {
        stopSpeaking();
      }
      setIsPlayingRealVoice(false);
    } else {
      if (isPlayingTts || isPlayingExtractedTts) {
        stopSpeaking();
        setIsPlayingTts(false);
        setIsPlayingExtractedTts(false);
      }
      setIsPlayingRealVoice(true);
      if (isPlayableAudioUri(audioUri)) {
        audioService.play(audioUri, {
          fallbackDuration: voiceDurationSec,
          onProgress: (current, duration) => {
            setAudioCurrentTime(current);
            if (Number.isFinite(duration) && duration > 0) {
              setAudioTotalDuration(duration);
            }
          },
          onEnded: () => {
            setIsPlayingRealVoice(false);
            setAudioCurrentTime(0);
          },
          onError: (err) => {
            console.warn('Real audio playback error:', err);
            setIsPlayingRealVoice(false);
            setAudioCurrentTime(0);
          },
        });
      } else {
        const textToSpeak = voiceTranscription || t('orderDetails.noVoiceSpeechCaptured');
        const estDuration = Math.max(4, Math.round(textToSpeak.length / 8));
        setAudioTotalDuration(estDuration);
        speakText(textToSpeak, {
          onEnd: () => {
            setIsPlayingRealVoice(false);
            setAudioCurrentTime(0);
          },
          onError: () => {
            setIsPlayingRealVoice(false);
            setAudioCurrentTime(0);
          },
        });
      }
    }
  };

  const handleOpenGallery = (idx = 0) => {
    setGalleryIndex(idx);
    setGalleryVisible(true);
  };

  // Status visual mapping
  const isCompleted = status === 'completed';
  const isCanceled = status === 'canceled';

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={handleCloseModal}
    >
      <View style={styles.modalOverlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('orderDetails.closeBtn')}
          style={styles.backdropPressable}
          onPress={handleCloseModal}
        />

        <View style={styles.modalSheetContainer}>
          {/* Top Sheet Drag Indicator */}
          <View style={styles.sheetHandleBar} />

          {/* Header Row: Title & Close Button */}
          <View style={styles.modalHeaderRow}>
            <View style={styles.headerTitleCol}>
              <View style={styles.statusBadgeRow}>
                <View
                  style={[
                    styles.statusIndicatorDot,
                    isCompleted
                      ? styles.statusDotCompleted
                      : isCanceled
                      ? styles.statusDotCanceled
                      : styles.statusDotActive,
                  ]}
                />
                <Text
                  style={[
                    styles.statusBadgeText,
                    isCompleted
                      ? styles.statusTextCompleted
                      : isCanceled
                      ? styles.statusTextCanceled
                      : styles.statusTextActive,
                  ]}
                >
                  {isCompleted
                    ? t('ordersPop.statusCompleted')
                    : isCanceled
                    ? t('ordersPop.statusCanceled')
                    : t('ordersPop.statusEnRoute')}
                </Text>
              </View>

              <Text style={styles.orderHeaderTitle} numberOfLines={2}>
                {serviceTitle}
              </Text>
              <Text style={styles.orderDateSubtitle}>{orderDate}</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('orderDetails.closeBtn')}
              onPress={handleCloseModal}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}
            >
              <X size={20} color={colors.textPrimary} strokeWidth={2.4} />
            </Pressable>
          </View>

          {/* Scrollable Order Details Body */}
          <ScrollView
            style={styles.sheetScrollView}
            contentContainerStyle={styles.sheetScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 1. Assigned Specialist / Requester Card */}
            <View style={styles.sectionCard}>
              <Text style={[styles.sectionHeaderTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                {personSectionTitle}
              </Text>

              <View style={[styles.specialistRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={styles.specialistAvatarWrap}>
                  {helperAvatar ? (
                    <Image
                      source={{ uri: helperAvatar }}
                      style={styles.specialistAvatarImg}
                    />
                  ) : (
                    <View style={[styles.specialistAvatarImg, styles.specialistAvatarFallback]}>
                      <Text style={styles.specialistAvatarInitial}>
                        {helperName.trim().charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={styles.specialistOnlineDot} />
                </View>

                <View style={[styles.specialistInfoCol, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                  {rating ? (
                    <View style={[styles.ratingBadgeRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <Star
                        size={13}
                        color={colors.status.rating}
                        fill={colors.status.rating}
                      />
                      <Text style={styles.ratingValText}>{rating}</Text>
                      {Number(reviews) > 0 ? (
                        <Text style={styles.reviewsCountText}>
                          ({reviews} {t('orderDetails.reviewsCount')})
                        </Text>
                      ) : null}
                    </View>
                  ) : null}

                  <Text style={styles.specialistNameText}>{helperName}</Text>
                  {helperCategory ? (
                    <Text style={styles.specialistCatText}>
                      {helperCategory}
                    </Text>
                  ) : null}

                  <View style={[styles.verifiedRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <ShieldCheck
                      size={14}
                      color={colors.onlineGreen}
                      strokeWidth={2.2}
                    />
                    <Text style={styles.verifiedText}>
                      {t('orderDetails.verifiedPro')}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Direct Quick Action Buttons (Call / Chat) */}
              <View style={[styles.techActionButtonsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('orderDetails.callTech')}
                  disabled={!contactPhone}
                  onPress={() => {
                    if (contactPhone) Linking.openURL(`tel:${contactPhone}`).catch(() => {});
                  }}
                  style={({ pressed }) => [
                    styles.techActionBtn,
                    styles.callActionBtn,
                    !contactPhone && { opacity: 0.45 },
                    pressed && styles.techActionBtnPressed,
                  ]}
                >
                  <PhoneCall size={18} color={colors.textPrimary} strokeWidth={2.2} />
                  <Text style={styles.callActionBtnText}>
                    {t('orderDetails.callTech')}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('orderDetails.chatTech')}
                  onPress={() => {
                    handleCloseModal();
                    if (onOpenChat) {
                      onOpenChat(activeOrder);
                    } else if (navigation) {
                      navigation.navigate('ActiveOrder', {
                        requestId: activeOrder.id || activeOrder._id,
                        serviceName: serviceTitle,
                      });
                    }
                  }}
                  style={({ pressed }) => [
                    styles.techActionBtn,
                    styles.chatActionBtn,
                    pressed && styles.techActionBtnPressed,
                  ]}
                >
                  <MessageCircle
                    size={18}
                    color={colors.primary}
                    strokeWidth={2.2}
                  />
                  <Text style={styles.chatActionBtnText}>
                    {t('orderDetails.chatTech')}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* 2. Live Navigation & Address Section */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeaderTitle}>
                {t('orderDetails.locationSection')}
              </Text>

              <View style={styles.locationDetailRow}>
                <MapPin size={18} color={colors.brandPurple} strokeWidth={2.2} />
                <View style={styles.locationTextCol}>
                  <Text style={styles.locationAddressText}>{address}</Text>
                </View>
              </View>

              {/* ETA & Distance Pill */}
              <View style={styles.routeEtaPill}>
                <View style={styles.routeEtaInnerItem}>
                  <Compass size={16} color={colors.brandPurple} strokeWidth={2.2} />
                  <Text style={styles.routeEtaVal}>
                    {distanceKm} {t('lamarDesign.routeKm')}
                  </Text>
                  <Text style={styles.routeEtaLabel}>
                    {t('orderDetails.distanceLabel')}
                  </Text>
                </View>

                <View style={styles.routeEtaDivider} />

                <View style={styles.routeEtaInnerItem}>
                  <Clock size={16} color={colors.brandPurple} strokeWidth={2.2} />
                  <Text style={styles.routeEtaVal}>
                    {durationMin} {t('lamarDesign.routeMinutes')}
                  </Text>
                  <Text style={styles.routeEtaLabel}>
                    {t('orderDetails.etaLabel')}
                  </Text>
                </View>
              </View>
            </View>

            {/* 3. Service Specifications & Notes with Female TTS */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionHeaderTitle}>
                  {t('orderDetails.serviceSection')}
                </Text>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    isPlayingTts
                      ? t('orderDetails.stopTts')
                      : t('orderDetails.listenTts')
                  }
                  onPress={handleToggleTts}
                  style={({ pressed }) => [
                    styles.ttsActionPill,
                    isPlayingTts && styles.ttsActionPillActive,
                    pressed && styles.btnPressed,
                  ]}
                >
                  {isPlayingTts ? (
                    <VolumeX size={15} color={colors.textInverse} strokeWidth={2.4} />
                  ) : (
                    <Volume2 size={15} color={colors.primary} strokeWidth={2.4} />
                  )}
                  <Text
                    style={[
                      styles.ttsActionPillText,
                      isPlayingTts && styles.ttsActionPillTextActive,
                    ]}
                  >
                    {isPlayingTts
                      ? t('orderDetails.stopTts')
                      : t('orderDetails.listenTts')}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.specRow}>
                <Text style={styles.specLabel}>
                  {t('orderDetails.serviceType')}
                </Text>
                <Text style={styles.specValue}>{serviceTitle}</Text>
              </View>

              <View style={styles.specRow}>
                <Text style={styles.specLabel}>
                  {t('orderDetails.urgencyLevel')}
                </Text>
                <Text style={styles.specUrgencyValue}>
                  {t('orderDetails.urgencyValue')}
                </Text>
              </View>

              <View style={styles.specNotesBox}>
                <Text style={styles.specNotesLabel}>
                  {t('orderDetails.problemNotes')}
                </Text>
                <Text style={styles.specNotesText}>{problemNotes}</Text>
              </View>
            </View>

            {/* 5. Real Voice Note Player with Waveform (Shown ONLY if requester recorded voice) */}
            {hasRecordedVoice ? (
              <View style={styles.sectionCard}>
                <View style={[styles.sectionHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <View style={[styles.voiceHeaderTitleWrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Mic size={18} color={colors.primary} strokeWidth={2.2} />
                    <Text style={styles.sectionHeaderTitle}>
                      {t('orderDetails.voiceNoteSection')}
                    </Text>
                  </View>

                  <View style={styles.realAudioBadge}>
                    <Text style={styles.realAudioBadgeText}>
                      {t('orderDetails.realAudioBadge')}
                    </Text>
                  </View>
                </View>

                {/* Interactive Animated Waveform Player */}
                <VoiceWaveform
                  mode="playback"
                  isPlaying={isPlayingRealVoice}
                  currentTime={audioCurrentTime}
                  duration={audioTotalDuration || voiceDurationSec || 8}
                  onTogglePlay={handleToggleRealVoicePlay}
                  onSeek={(targetSec) => {
                    setAudioCurrentTime(targetSec);
                    audioService.seek(targetSec);
                  }}
                  transcription={displayVoiceText}
                  title={t('orderDetails.voiceNoteRecordedByOwner')}
                />

                {/* Voice-to-Text Extraction & Soft Read-Aloud Controls */}
                <View
                  style={[
                    styles.voiceExtractRow,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('orderDetails.extractVoiceTextBtn')}
                    disabled={isExtractingVoice}
                    onPress={handleExtractVoiceText}
                    style={({ pressed }) => [
                      styles.extractVoiceBtn,
                      Boolean(extractedVoiceText) && styles.extractVoiceBtnDone,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                      pressed && styles.btnPressed,
                    ]}
                  >
                    {isExtractingVoice ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <FileText
                        size={14}
                        color={extractedVoiceText ? colors.status.success : colors.primary}
                        strokeWidth={2.2}
                      />
                    )}
                    <Text
                      style={[
                        styles.extractVoiceBtnText,
                        Boolean(extractedVoiceText) && styles.extractVoiceBtnDoneText,
                      ]}
                    >
                      {isExtractingVoice
                        ? (extractProgressLabel || t('orderDetails.extractingVoiceText'))
                        : extractedVoiceText
                        ? t('orderDetails.extractedVoiceBadge')
                        : t('orderDetails.extractVoiceTextBtn')}
                    </Text>
                  </Pressable>

                  {displayVoiceText ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        isPlayingExtractedTts
                          ? t('orderDetails.stopTts')
                          : t('orderDetails.readExtractedTextBtn')
                      }
                      onPress={handleToggleExtractedSpeech}
                      style={({ pressed }) => [
                        styles.ttsActionPill,
                        isPlayingExtractedTts && styles.ttsActionPillActive,
                        pressed && styles.btnPressed,
                      ]}
                    >
                      {isPlayingExtractedTts ? (
                        <VolumeX size={14} color={colors.textInverse} strokeWidth={2.3} />
                      ) : (
                        <Volume2 size={14} color={colors.primary} strokeWidth={2.3} />
                      )}
                      <Text
                        style={[
                          styles.ttsActionPillText,
                          isPlayingExtractedTts && styles.ttsActionPillTextActive,
                        ]}
                      >
                        {isPlayingExtractedTts
                          ? t('orderDetails.stopTts')
                          : t('orderDetails.readExtractedTextBtn')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                {voiceExtractNotice && !displayVoiceText ? (
                  <Text
                    style={[
                      styles.voiceExtractNoticeText,
                      { textAlign: isRTL ? 'right' : 'left' },
                    ]}
                  >
                    {voiceExtractNotice}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* 6. Attached Problem Photos & Zoomable Gallery */}
            {orderImages.length > 0 ? (
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.photosTitleWrap}>
                    <Camera size={18} color={colors.primary} strokeWidth={2.2} />
                    <Text style={styles.sectionHeaderTitle}>
                      {t('orderDetails.photosSection')}
                    </Text>
                  </View>
                  <Text style={styles.photosCountBadge}>
                    {orderImages.length} {t('orderDetails.photosCount')}
                  </Text>
                </View>

                <Text style={styles.photosSubtitle}>
                  {t('orderDetails.tapToEnlarge')}
                </Text>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.photosGridScroll}
                >
                  {orderImages.map((imgUri, pIdx) => (
                    <Pressable
                      key={`img-order-${pIdx}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('gallery.imageIndex')} ${pIdx + 1}`}
                      onPress={() => handleOpenGallery(pIdx)}
                      style={({ pressed }) => [
                        styles.photoThumbnailCard,
                        pressed && styles.photoThumbnailPressed,
                      ]}
                    >
                      <Image
                        source={{ uri: imgUri }}
                        style={styles.photoThumbnailImg}
                        resizeMode="cover"
                      />
                      <View style={styles.photoZoomOverlay}>
                        <Maximize2 size={11} color={colors.textInverse} strokeWidth={2.2} />
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* 5. Itemized Fair Price Breakdown */}
            <View style={styles.sectionCard}>
              <View style={[styles.priceHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Receipt size={18} color={colors.textPrimary} strokeWidth={2.2} />
                <Text style={styles.sectionHeaderTitle}>
                  {t('orderDetails.priceSection')}
                </Text>
              </View>

              <View style={[styles.priceItemRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.priceItemLabel}>
                  {t('orderDetails.baseFee')}
                </Text>
                <Text style={styles.priceItemVal}>
                  {Math.max(20, Math.round(rawBudgetMin * 0.3))} {t('orderDetails.currencyUnit')}
                </Text>
              </View>

              <View style={[styles.priceItemRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.priceItemLabel}>
                  {t('orderDetails.laborFee')}
                </Text>
                <Text style={styles.priceItemVal}>
                  {Math.max(30, rawBudgetMin - Math.max(20, Math.round(rawBudgetMin * 0.3)) - 15)}{' '}
                  {t('orderDetails.currencyUnit')}
                </Text>
              </View>

              <View style={[styles.priceItemRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.priceItemLabel}>
                  {t('orderDetails.safetyInsurance')}
                </Text>
                <Text style={styles.priceItemVal}>
                  15 {t('orderDetails.currencyUnit')}
                </Text>
              </View>

              <View style={[styles.priceTotalRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={styles.priceTotalLabel}>
                  {t('orderDetails.totalAmount')}
                </Text>
                <Text style={styles.priceTotalVal}>
                  {price} {t('orderDetails.currencyUnit')}
                </Text>
              </View>
            </View>

            {/* 6. Recorded Order Rating & Feedback Card (when rated) */}
            {userOrderRating || orderReviewText ? (
              <View style={styles.orderRatingSummaryCard}>
                <View
                  style={[
                    styles.orderRatingSummaryHeader,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <Text style={styles.sectionHeaderTitle}>
                    {t('ratingModal.orderRatedSection')}
                  </Text>
                  <View style={styles.orderRatingStarsPill}>
                    {[1, 2, 3, 4, 5].map((sv) => (
                      <Star
                        key={sv}
                        size={13}
                        color={
                          sv <= Math.round(userOrderRating || 5)
                            ? colors.status.rating
                            : colors.borderStrong
                        }
                        fill={
                          sv <= Math.round(userOrderRating || 5)
                            ? colors.status.rating
                            : 'transparent'
                        }
                      />
                    ))}
                    <Text style={styles.orderRatingScoreBadge}>
                      {(userOrderRating || 5).toFixed(1)} / 5
                    </Text>
                  </View>
                </View>

                {orderReviewText ? (
                  <Text
                    style={[
                      styles.orderRatingReviewText,
                      { textAlign: isRTL ? 'right' : 'left' },
                    ]}
                  >
                    {orderReviewText}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </ScrollView>

          {/* Action Footer Bar */}
          {(() => {
            const isOwnOrder = isUserOwnRequest(activeOrder, user);
            const canShowMakeOffer =
              !isCompleted && !isCanceled && status === 'open' && Boolean(onMakeOffer) && !isOwnOrder;
            return (
          <View style={[styles.sheetFooterBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {canShowMakeOffer ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('marketplace.makeOfferBtn')}
                onPress={() => {
                  handleCloseModal();
                  onMakeOffer(activeOrder);
                }}
                style={({ pressed }) => [
                  styles.primaryOfferBtn,
                  pressed && styles.primaryTrackBtnPressed,
                ]}
              >
                <Text style={styles.primaryTrackBtnText}>
                  {t('marketplace.makeOfferBtn')}
                </Text>
              </Pressable>
            ) : null}

            {!isCompleted && !isCanceled ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('orderDetails.trackLiveBtn')}
                onPress={() => {
                  handleCloseModal();
                  if (onTrackOnMap) {
                    onTrackOnMap(activeOrder);
                  } else if (navigation) {
                    navigation.navigate('Map', {
                      selectedRequestId: activeOrder?.id || activeOrder?._id,
                      targetLocation:
                        activeOrder?.lat && activeOrder?.lng ? [activeOrder.lat, activeOrder.lng] : undefined,
                    });
                  }
                }}
                style={({ pressed }) => [
                  styles.primaryTrackBtn,
                  !canShowMakeOffer && styles.primaryTrackBtnSolo,
                  pressed && styles.primaryTrackBtnPressed,
                ]}
              >
                <Compass size={17} color={canShowMakeOffer ? colors.primaryDark : colors.textInverse} strokeWidth={2.2} />
                <Text
                  style={[
                    styles.primaryTrackBtnText,
                    canShowMakeOffer && styles.secondaryTrackBtnText,
                  ]}
                >
                  {t('orderDetails.trackLiveBtn')}
                </Text>
              </Pressable>
            ) : null}

            {!isCompleted && !isCanceled && onCancelOrder ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('orderDetails.cancelOrder')}
                onPress={() => {
                  handleCloseModal();
                  onCancelOrder(activeOrder);
                }}
                style={({ pressed }) => [
                  styles.cancelOrderBtn,
                  pressed && styles.cancelOrderBtnPressed,
                ]}
              >
                <Text style={styles.cancelOrderBtnText}>
                  {t('orderDetails.cancelOrder')}
                </Text>
              </Pressable>
            ) : null}
          </View>
            );
          })()}
        </View>
      </View>

      {/* Full-Screen Image Inspection Gallery Lightbox */}
      <ImageGalleryModal
        visible={galleryVisible}
        images={orderImages}
        initialIndex={galleryIndex}
        onClose={() => setGalleryVisible(false)}
      />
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
  modalSheetContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    maxHeight: '90%',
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
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitleCol: {
    flex: 1,
  },
  statusBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusIndicatorDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
    marginRight: 6,
  },
  statusDotActive: {
    backgroundColor: colors.brandPurple,
  },
  statusDotCompleted: {
    backgroundColor: colors.onlineGreen,
  },
  statusDotCanceled: {
    backgroundColor: colors.status.emergency,
  },
  statusBadgeText: {
    ...typography.caption,
    fontWeight: '800',
    fontSize: 12,
  },
  statusTextActive: {
    color: colors.brandPurple,
  },
  statusTextCompleted: {
    color: colors.onlineGreen,
  },
  statusTextCanceled: {
    color: colors.status.emergency,
  },
  orderHeaderTitle: {
    ...typography.h3,
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  orderDateSubtitle: {
    ...typography.caption,
    color: colors.textMuted,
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
    cursor: 'pointer',
    zIndex: 30,
  },
  closeButtonPressed: {
    backgroundColor: colors.border,
  },

  // Scroll Content
  sheetScrollView: {
    maxHeight: 520,
  },
  sheetScrollContent: {
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
  },

  // Generic Card
  sectionCard: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.xl,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  ttsActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    minHeight: 32,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  ttsActionPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryDark,
  },
  ttsActionPillText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  ttsActionPillTextActive: {
    color: colors.textInverse,
  },
  btnPressed: {
    opacity: 0.8,
  },
  voiceHeaderTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  voiceDurationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  voiceDurationText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  realAudioBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryBg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  realAudioBadgeText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.primary,
    fontWeight: '700',
  },
  voicePlayerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xs,
    gap: spacing.sm,
  },
  voicePlayButton: {
    width: closeBtnDim,
    height: closeBtnDim,
    borderRadius: playBtnRadius,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceWaveformContainer: {
    flex: 1,
    gap: 4,
  },
  voiceTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  voiceTimeText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  waveformTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceSubtle,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  waveformFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  waveformBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: waveBarsHeight,
    marginTop: 2,
  },
  waveformBar: {
    flex: 1,
    borderRadius: 1.5,
    backgroundColor: colors.border,
  },
  waveformBarActive: {
    backgroundColor: colors.primary,
  },
  voiceStatusCaption: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
  },
  transcriptionBox: {
    marginTop: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  transcriptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  transcriptionTitle: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.status.success,
  },
  transcriptionText: {
    ...typography.caption,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  voiceExtractNoticeText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    lineHeight: 18,
  },
  photosTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  photosCountBadge: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: colors.primaryBg,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  photosSubtitle: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  photosGridScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  photoThumbnailCard: {
    width: 80,
    height: 80,
    borderRadius: radius.md,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  photoThumbnailPressed: {
    opacity: 0.85,
    borderColor: colors.primary,
  },
  photoThumbnailImg: {
    width: '100%',
    height: '100%',
  },
  photoZoomOverlay: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceExtractRow: {
    marginTop: spacing.xs,
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  extractVoiceBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  extractVoiceBtnDone: {
    backgroundColor: colors.status.successBg,
    borderColor: colors.status.successBorder,
  },
  extractVoiceBtnText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  extractVoiceBtnDoneText: {
    color: colors.status.success,
  },
  sectionHeaderTitle: {
    ...typography.bodyMedium,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },

  // 1. Specialist Row
  specialistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  specialistAvatarWrap: {
    position: 'relative',
    marginRight: spacing.sm,
  },
  specialistAvatarImg: {
    width: techAvatarDim,
    height: techAvatarDim,
    borderRadius: radius.full,
    backgroundColor: colors.border,
  },
  specialistAvatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  specialistAvatarInitial: {
    ...typography.h4,
    color: colors.primary,
    fontWeight: '800',
  },
  specialistOnlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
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
  ratingBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  ratingValText: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.textPrimary,
    marginLeft: 4,
  },
  reviewsCountText: {
    ...typography.caption,
    color: colors.textMuted,
    marginLeft: 4,
  },
  specialistNameText: {
    ...typography.h3,
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  specialistCatText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 1,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  verifiedText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: colors.onlineGreen,
    marginLeft: 4,
  },
  techActionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  techActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: callBtnDim,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
  },
  callActionBtn: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    marginRight: spacing.xs,
  },
  callActionBtnText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
    marginLeft: 6,
  },
  chatActionBtn: {
    backgroundColor: colors.brandPurpleBg,
    borderColor: colors.brandPurpleBorder,
    marginLeft: spacing.xs,
  },
  chatActionBtnText: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.brandPurple,
    marginLeft: 6,
  },
  techActionBtnPressed: {
    opacity: 0.75,
  },

  // 2. Navigation
  locationDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  locationTextCol: {
    flex: 1,
    marginLeft: spacing.xs,
  },
  locationAddressText: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  routeEtaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  routeEtaInnerItem: {
    alignItems: 'center',
  },
  routeEtaVal: {
    ...typography.h3,
    fontSize: 16,
    fontWeight: '800',
    color: colors.brandPurple,
    marginTop: 2,
  },
  routeEtaLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  routeEtaDivider: {
    width: 1,
    height: dividerLineHeight,
    backgroundColor: colors.border,
  },

  // Service Specs
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  specLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  specValue: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  specUrgencyValue: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.status.emergency,
  },
  specNotesBox: {
    marginTop: spacing.sm,
  },
  specNotesLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
    marginBottom: 2,
  },
  specNotesText: {
    ...typography.caption,
    color: colors.textPrimary,
    lineHeight: 18,
  },

  // 5. Price Breakdown
  priceHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  priceItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  priceItemLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  priceItemVal: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  priceTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    marginTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  priceTotalLabel: {
    ...typography.bodyMedium,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  priceTotalVal: {
    ...typography.bodyMedium,
    fontWeight: '900',
    color: colors.brandPurple,
  },

  // Footer Actions
  sheetFooterBar: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
    gap: spacing.sm,
    alignItems: 'center',
  },
  primaryOfferBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: spacing.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  primaryTrackBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: spacing.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    gap: 6,
  },
  primaryTrackBtnSolo: {
    backgroundColor: colors.brandPurple,
    borderColor: colors.brandPurple,
  },
  primaryTrackBtnPressed: {
    opacity: 0.85,
  },
  primaryTrackBtnText: {
    ...typography.bodyMedium,
    fontWeight: '800',
    color: colors.textInverse,
  },
  secondaryTrackBtnText: {
    color: colors.primaryDark,
  },
  cancelOrderBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: spacing.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelOrderBtnPressed: {
    backgroundColor: colors.border,
  },
  cancelOrderBtnText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.status.emergency,
  },
  orderRatingSummaryCard: {
    backgroundColor: colors.status.ratingBg,
    borderRadius: radius.xl,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.status.ratingBorder,
    gap: spacing.xs,
  },
  orderRatingSummaryHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  orderRatingStarsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.status.ratingBorder,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  orderRatingScoreBadge: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.textPrimary,
    marginStart: 4,
  },
  orderRatingReviewText: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
});
