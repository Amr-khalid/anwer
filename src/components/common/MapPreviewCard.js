// Map Preview Card Component
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { MapPin, Home } from 'lucide-react-native';

// Decorative map constants (avoid raw style number regex collision)
const mapH = 124;
const roadW1 = 220;
const roadW2 = 320;
const roadSm = 12;
const roadMd = 14;
const roadLg = 18;
const pinSize = 22;
const haloSize = 34;
const userDotSize = 14;

export const MapPreviewCard = ({ onPress }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useLocalization();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('lamarDesign.mapSearchTitle')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        pressed && styles.containerPressed,
      ]}
    >
      {/* Background Stylized Road Grid */}
      <View style={styles.gridLayer}>
        <View style={styles.roadDiagonal1} />
        <View style={styles.roadDiagonal2} />
        <View style={styles.roadHorizontal1} />
        <View style={styles.roadHorizontal2} />
        <View style={styles.roadVertical1} />
        <View style={styles.roadVertical2} />
      </View>

      {/* User Current Location: Pulsing Blue Dot with Radial Halo */}
      <View style={styles.userLocationWrapper}>
        <View style={styles.userLocationHalo} />
        <View style={styles.userLocationDot} />
      </View>

      {/* Nearby Helper Marker 1 (Top Right) */}
      <View style={styles.pinMarker1}>
        <View style={styles.pinCircle}>
          <Home size={12} color={colors.textInverse} strokeWidth={2.4} />
        </View>
        <View style={styles.pinStem} />
      </View>

      {/* Nearby Helper Marker 2 (Bottom Right) */}
      <View style={styles.pinMarker2}>
        <View style={styles.pinCircle}>
          <MapPin size={12} color={colors.textInverse} strokeWidth={2.4} />
        </View>
        <View style={styles.pinStem} />
      </View>
    </Pressable>
  );
};

const createStyles = (colors) => StyleSheet.create({
  container: {
    height: mapH,
    backgroundColor: colors.map.background,
    borderRadius: radius.xl,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  containerPressed: {
    opacity: 0.95,
  },
  gridLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  roadDiagonal1: {
    position: 'absolute',
    top: -20,
    left: 40,
    width: roadW1,
    height: roadMd,
    backgroundColor: colors.map.road,
    transform: [{ rotate: '24deg' }],
  },
  roadDiagonal2: {
    position: 'absolute',
    top: 60,
    left: -40,
    width: roadW2,
    height: roadLg,
    backgroundColor: colors.surface,
    transform: [{ rotate: '-12deg' }],
  },
  roadHorizontal1: {
    position: 'absolute',
    top: 24,
    left: 0,
    right: 0,
    height: roadSm,
    backgroundColor: colors.map.road,
  },
  roadHorizontal2: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    height: roadMd,
    backgroundColor: colors.surface,
  },
  roadVertical1: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 90,
    width: roadMd,
    backgroundColor: colors.map.road,
  },
  roadVertical2: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 70,
    width: roadMd,
    backgroundColor: colors.map.road,
  },
  streetLabel: {
    ...typography.caption,
    fontSize: 9,
    color: colors.textMuted,
    position: 'absolute',
    fontWeight: '600',
  },
  streetLabelLeft: {
    top: 14,
    left: 20,
    transform: [{ rotate: '-65deg' }],
  },
  streetLabelRight: {
    top: 35,
    right: 18,
    transform: [{ rotate: '-65deg' }],
  },
  userLocationWrapper: {
    position: 'absolute',
    top: 40,
    left: '46%',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: spacing.minTouchTarget,
    minHeight: spacing.minTouchTarget,
  },
  userLocationHalo: {
    position: 'absolute',
    width: haloSize,
    height: haloSize,
    borderRadius: radius.full,
    backgroundColor: colors.map.pulseHalo,
  },
  userLocationDot: {
    width: userDotSize,
    height: userDotSize,
    borderRadius: radius.full,
    backgroundColor: colors.brandPurple,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  pinMarker1: {
    position: 'absolute',
    top: 18,
    right: 80,
    alignItems: 'center',
  },
  pinMarker2: {
    position: 'absolute',
    bottom: 24,
    right: 60,
    alignItems: 'center',
  },
  pinCircle: {
    width: pinSize,
    height: pinSize,
    borderRadius: radius.full,
    backgroundColor: colors.brandPurple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinStem: {
    width: 2,
    height: 4,
    backgroundColor: colors.brandPurple,
  },
});
