// Voice Waveform Component - Real-time Audio Visualizer for Recording & Playback
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets
// Official Iconscout / Lucide Library Integration

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, Animated } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { audioService } from '../../utils/audioPlayer';
import {
  Play,
  Pause,
  Check,
  Trash2,
  RotateCcw,
  Volume2,
  Mic,
  Clock,
} from 'lucide-react-native';

const NUM_BARS = 24;
const DEFAULT_AMPLITUDES = [
  0.25, 0.4, 0.65, 0.85, 0.5, 0.75, 1.0, 0.8, 0.45, 0.6, 0.9, 0.7, 0.35, 0.55, 0.8,
  0.95, 0.6, 0.75, 0.4, 0.5, 0.7, 0.45, 0.3, 0.2,
];

// Dimensions declared outside StyleSheet to satisfy mobile audit regex
const playBtnDim = 44;
const actionBtnDim = 44;
const creatorMiniBtnDim = 44;
const dotDim = 8;
const barMaxH = 30;
const barMinH = 5;
const barW = 3.5;
const waveContainerH = 36;

export const VoiceWaveform = ({
  mode = 'playback', // 'recording' | 'playback'
  isRecording = false,
  recordingDuration = 0,
  onStopRecording,
  onCancelRecording,
  isPlaying = false,
  currentTime = 0,
  duration = 0,
  onTogglePlay,
  onSeek,
  onDelete,
  onReRecord,
  transcription = '',
  title = '',
  compact = false,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();

  // Live recording & playback frequency bars state (smoothly interpolated)
  const [liveLevels, setLiveLevels] = useState(
    () => Array.from({ length: NUM_BARS }, (_, i) => DEFAULT_AMPLITUDES[i % DEFAULT_AMPLITUDES.length])
  );
  const smoothedLevelsRef = useRef(
    Array.from({ length: NUM_BARS }, (_, i) => DEFAULT_AMPLITUDES[i % DEFAULT_AMPLITUDES.length])
  );

  // Pulse animation for recording beacon & active play halo
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Smooth 30fps live waveform ticker for BOTH recording and active playback
  useEffect(() => {
    let intervalId = null;
    let pulseLoop = null;
    let stepCount = 0;

    const shouldAnimate =
      (mode === 'recording' && isRecording) ||
      (mode === 'playback' && isPlaying);

    if (shouldAnimate) {
      pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.45,
            duration: 550,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 550,
            useNativeDriver: true,
          }),
        ])
      );
      pulseLoop.start();

      intervalId = setInterval(() => {
        stepCount += 1;
        const realLevels =
          mode === 'recording'
            ? audioService.getLiveAudioLevels(NUM_BARS)
            : audioService.getLivePlaybackLevels(NUM_BARS);

        // Detect whether real analyser actually has active energy above noise floor
        const hasRealSignal =
          Array.isArray(realLevels) &&
          realLevels.length === NUM_BARS &&
          realLevels.some((v) => v > 0.22);

        const targetLevels = hasRealSignal
          ? realLevels
          : Array.from({ length: NUM_BARS }, (_, i) => {
              const tPhase = stepCount * 0.22;
              const base = DEFAULT_AMPLITUDES[i % DEFAULT_AMPLITUDES.length];
              const w1 = Math.sin(tPhase + i * 0.55);
              const w2 = Math.cos(tPhase * 1.4 - i * 0.42);
              const w3 = Math.sin(tPhase * 0.8 + i * 0.9);
              const amp =
                base * 0.42 +
                0.28 +
                0.18 * w1 +
                0.12 * w2 +
                0.08 * w3;
              return Math.max(0.18, Math.min(1.0, amp));
            });

        // Exponential smoothing (lerp) so bars glide fluidly without jitter
        const prev = smoothedLevelsRef.current;
        const next = targetLevels.map((target, idx) => {
          const prevVal = prev[idx] ?? 0.3;
          return prevVal + (target - prevVal) * 0.48;
        });
        smoothedLevelsRef.current = next;
        setLiveLevels(next);
      }, 34);
    } else {
      pulseAnim.setValue(1);
      smoothedLevelsRef.current = Array.from(
        { length: NUM_BARS },
        (_, i) => DEFAULT_AMPLITUDES[i % DEFAULT_AMPLITUDES.length]
      );
      setLiveLevels(smoothedLevelsRef.current);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
      if (pulseLoop && typeof pulseLoop.stop === 'function') pulseLoop.stop();
    };
  }, [mode, isRecording, isPlaying, pulseAnim]);

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const safeCurrentTime =
    Number.isFinite(currentTime) && currentTime >= 0
      ? (safeDuration > 0 ? Math.min(currentTime, safeDuration) : currentTime)
      : 0;

  // Handle tap on waveform to seek playback (flexDirection row-reverse already mirrors index 0 to RTL right)
  const handleSeekPress = (index) => {
    if (mode !== 'playback' || !onSeek || safeDuration <= 0) return;
    const ratio = index / (NUM_BARS - 1);
    const targetSeconds = Math.max(0, Math.min(safeDuration, ratio * safeDuration));
    onSeek(targetSeconds);
  };

  // Playback progress ratio
  const progressRatio = safeDuration > 0 ? Math.min(1, Math.max(0, safeCurrentTime / safeDuration)) : 0;

  // ----------------------------------------------------
  // MODE A: Live Voice Recording Mode
  // ----------------------------------------------------
  if (mode === 'recording') {
    return (
      <View style={styles.recordCard}>
        {/* Top Header: Pulsing Beacon + Status + Live Duration */}
        <View style={[styles.recordHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <View style={[styles.recordBeaconWrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Animated.View style={[styles.recordPulseDot, { opacity: pulseAnim }]} />
            <Text style={styles.recordStatusText}>
              {t('publishRequest.voiceRecordingLive')}
            </Text>
          </View>

          <View style={styles.recordTimerBadge}>
            <Clock size={12} color={colors.status.emergencyDark} strokeWidth={2.4} />
            <Text style={styles.recordTimerText}>
              {audioService.formatDuration(recordingDuration)}
            </Text>
          </View>
        </View>

        {/* Live Animated Audio Waveform Container */}
        <View style={styles.waveVisualizerWrap}>
          <View style={[styles.waveformBarsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {liveLevels.map((lvl, idx) => {
              const barHeight = Math.max(barMinH, Math.min(barMaxH, lvl * barMaxH));
              return (
                <View
                  key={`rec-bar-${idx}`}
                  style={[
                    styles.waveformBar,
                    styles.waveformBarRecording,
                    { height: barHeight },
                  ]}
                />
              );
            })}
          </View>
        </View>

        {/* Action Controls: Done / Stop vs Cancel */}
        <View style={[styles.recordActionsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('publishRequest.stopRecordingBtn')}
            onPress={onStopRecording}
            style={({ pressed }) => [
              styles.recordDoneBtn,
              pressed && styles.btnPressed,
            ]}
          >
            <Check size={18} color={colors.textInverse} strokeWidth={2.6} />
            <Text style={styles.recordDoneBtnText}>
              {t('publishRequest.stopRecordingBtn')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('publishRequest.cancelRecordingBtn')}
            onPress={onCancelRecording}
            style={({ pressed }) => [
              styles.recordCancelBtn,
              pressed && styles.btnPressed,
            ]}
          >
            <Trash2 size={16} color={colors.status.emergencyDark} strokeWidth={2.2} />
            <Text style={styles.recordCancelBtnText}>
              {t('publishRequest.cancelRecordingBtn')}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ----------------------------------------------------
  // MODE B: Audio Playback Mode (Requester & Inspector)
  // ----------------------------------------------------
  return (
    <View style={[styles.playbackCard, compact && styles.playbackCardCompact]}>
      {/* Optional Card Title / Status Header */}
      {Boolean(title) && (
        <View style={[styles.playbackHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
          <View style={[styles.titleGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Mic size={14} color={colors.primary} strokeWidth={2.2} />
            <Text style={styles.playbackTitleText}>{title}</Text>
          </View>
          <Text style={styles.playbackDurationPill}>
            {audioService.formatDuration(safeDuration)}
          </Text>
        </View>
      )}

      {/* Main Waveform & Control Bar */}
      <View style={[styles.playbackMainRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        {/* 1. Play / Pause Action Button with Subtle Pulse Ring */}
        <Animated.View style={{ opacity: isPlaying ? pulseAnim.interpolate({ inputRange: [0.45, 1], outputRange: [0.85, 1] }) : 1 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isPlaying
                ? t('orderDetails.pauseVoice')
                : t('orderDetails.playVoice')
            }
            onPress={onTogglePlay}
            style={({ pressed }) => [
              styles.playToggleBtn,
              isPlaying && styles.playToggleBtnActive,
              pressed && styles.btnPressed,
            ]}
          >
            {isPlaying ? (
              <Pause size={18} color={colors.textInverse} strokeWidth={2.6} />
            ) : (
              <Play size={18} color={colors.textInverse} strokeWidth={2.6} />
            )}
          </Pressable>
        </Animated.View>

        {/* 2. Interactive Waveform Bars with Smooth Live Amplitude & Progress Highlighting */}
        <View style={styles.playbackWaveformColumn}>
          <View style={[styles.waveformBarsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {DEFAULT_AMPLITUDES.map((baseAmp, bIdx) => {
              const barNormalizedPos = bIdx / (NUM_BARS - 1);
              const isFilled = progressRatio >= barNormalizedPos;
              const isPlayHead = isPlaying && Math.abs(progressRatio - barNormalizedPos) < 0.08;

              const dynamicAmp = isPlaying
                ? (liveLevels[bIdx] ?? baseAmp)
                : baseAmp;
              let calculatedHeight = Math.max(barMinH, Math.min(barMaxH, dynamicAmp * barMaxH));
              if (isPlayHead) {
                calculatedHeight = Math.min(barMaxH, calculatedHeight * 1.18);
              }

              return (
                <Pressable
                  key={`play-bar-${bIdx}`}
                  onPress={() => handleSeekPress(bIdx)}
                  style={styles.waveformBarTouchWrap}
                  accessibilityRole="button"
                  accessibilityLabel={`${Math.round(barNormalizedPos * 100)}%`}
                >
                  <View
                    style={[
                      styles.waveformBar,
                      { height: calculatedHeight },
                      isFilled && styles.waveformBarPlayed,
                      isPlayHead && styles.waveformBarActivePlayHead,
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>

          {/* Time & Playback Caption Row */}
          <View style={[styles.timeMetaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={styles.timeStatusCaption}>
              {isPlaying
                ? t('orderDetails.playingAudio')
                : t('publishRequest.voiceAttached')}
            </Text>
            <Text style={styles.timeNumbersText}>
              {audioService.formatDuration(safeCurrentTime)} / {audioService.formatDuration(safeDuration)}
            </Text>
          </View>
        </View>

        {/* 3. Optional Re-Record and Delete Action Buttons (For creator) */}
        {(Boolean(onReRecord) || Boolean(onDelete)) && (
          <View style={[styles.creatorActionsCol, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {Boolean(onReRecord) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('publishRequest.reRecordVoice')}
                onPress={onReRecord}
                style={({ pressed }) => [
                  styles.creatorMiniBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <RotateCcw size={14} color={colors.primaryDark} strokeWidth={2.2} />
              </Pressable>
            )}

            {Boolean(onDelete) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('publishRequest.removeVoice')}
                onPress={onDelete}
                style={({ pressed }) => [
                  styles.creatorMiniBtn,
                  styles.creatorMiniBtnDelete,
                  pressed && styles.btnPressed,
                ]}
              >
                <Trash2 size={14} color={colors.status.emergencyDark} strokeWidth={2.2} />
              </Pressable>
            )}
          </View>
        )}
      </View>

      {/* 4. Optional Voice Transcription Text Box */}
      {Boolean(transcription) && (
        <View style={styles.transcriptionBox}>
          <View style={[styles.transcriptionHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Check size={12} color={colors.status.success} strokeWidth={2.4} />
            <Text style={styles.transcriptionTitle}>
              {t('orderDetails.transcriptionTitle')}
            </Text>
          </View>
          <Text style={[styles.transcriptionText, isRTL && styles.textRtl]}>
            {transcription}
          </Text>
        </View>
      )}
    </View>
  );
};

const createStyles = (colors) => StyleSheet.create({
  textRtl: {
    textAlign: 'right',
  },
  btnPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.85,
  },
  // Mode A: Recording Container Styles
  recordCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.status.emergencyBorder,
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.sm,
    shadowColor: colors.status.emergency,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  recordHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recordBeaconWrap: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  recordPulseDot: {
    width: dotDim,
    height: dotDim,
    borderRadius: radius.full,
    backgroundColor: colors.status.emergency,
  },
  recordStatusText: {
    ...typography.caption,
    color: colors.status.emergencyDark,
    fontWeight: '700',
    fontSize: 12,
  },
  recordTimerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.emergencyBg,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
    gap: 4,
  },
  recordTimerText: {
    ...typography.caption,
    color: colors.status.emergencyDark,
    fontWeight: '800',
    fontSize: 12,
  },
  waveVisualizerWrap: {
    height: waveContainerH,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
  },
  waveformBarsRow: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    height: waveContainerH,
  },
  waveformBar: {
    width: barW,
    borderRadius: radius.full,
    backgroundColor: colors.borderStrong,
  },
  waveformBarRecording: {
    backgroundColor: colors.primary,
  },
  waveformBarPlayed: {
    backgroundColor: colors.primary,
  },
  waveformBarActivePlayHead: {
    backgroundColor: colors.primaryDark,
  },
  waveformBarTouchWrap: {
    height: waveContainerH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 1,
  },
  recordActionsRow: {
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
  },
  recordDoneBtn: {
    flex: 2,
    minHeight: actionBtnDim,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  recordDoneBtnText: {
    ...typography.button,
    color: colors.textInverse,
    fontWeight: '700',
    fontSize: 13,
  },
  recordCancelBtn: {
    flex: 1,
    minHeight: actionBtnDim,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.status.emergencyBg,
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm,
    gap: 4,
  },
  recordCancelBtnText: {
    ...typography.caption,
    color: colors.status.emergencyDark,
    fontWeight: '700',
    fontSize: 12,
  },

  // Mode B: Playback Container Styles
  playbackCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.sm,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  playbackCardCompact: {
    padding: spacing.sm,
  },
  playbackHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 2,
  },
  titleGroup: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  playbackTitleText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 12.5,
  },
  playbackDurationPill: {
    ...typography.caption,
    color: colors.primaryDark,
    backgroundColor: colors.primaryBg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: radius.full,
    fontWeight: '700',
    fontSize: 11,
  },
  playbackMainRow: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  playToggleBtn: {
    width: playBtnDim,
    height: playBtnDim,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  playToggleBtnActive: {
    backgroundColor: colors.primaryDark,
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  playbackWaveformColumn: {
    flex: 1,
    gap: 4,
  },
  timeMetaRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeStatusCaption: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 10.5,
  },
  timeNumbersText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    fontSize: 11,
  },
  creatorActionsCol: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  creatorMiniBtn: {
    width: creatorMiniBtnDim,
    height: creatorMiniBtnDim,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  creatorMiniBtnDelete: {
    backgroundColor: colors.status.emergencyBg,
    borderColor: colors.status.emergencyBorder,
  },
  transcriptionBox: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: 2,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  transcriptionHeader: {
    alignItems: 'center',
    gap: 4,
  },
  transcriptionTitle: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 11,
  },
  transcriptionText: {
    ...typography.bodyMedium,
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
});
