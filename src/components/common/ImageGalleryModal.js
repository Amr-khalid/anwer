// Full-Screen Image Gallery & Inspection Lightbox
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Emojis, Zero Raw Colors, 48dp Touch Targets

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Image,
  Pressable,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { X, ChevronLeft, ChevronRight } from 'lucide-react-native';

export const ImageGalleryModal = ({
  visible,
  images = [],
  initialIndex = 0,
  onClose,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  useEffect(() => {
    if (visible) {
      setCurrentIndex(Math.max(0, Math.min(initialIndex, images.length - 1)));
    }
  }, [visible, initialIndex, images.length]);

  if (!visible || !images || images.length === 0) return null;

  const currentUri = images[currentIndex];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
        {/* Top Header Bar */}
        <View style={styles.headerBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('gallery.closeGallery')}
            onPress={onClose}
            style={({ pressed }) => [
              styles.navBtn,
              pressed && styles.navBtnPressed,
            ]}
          >
            <X size={22} color={colors.textInverse} strokeWidth={2.4} />
          </Pressable>

          <View style={styles.counterBadge}>
            <Text style={styles.counterText}>
              {t('gallery.imageIndex')} {currentIndex + 1} {t('gallery.ofTotal')} {images.length}
            </Text>
          </View>

          <View style={styles.placeholderBtn} />
        </View>

        {/* Center Main Stage Image */}
        <View style={styles.stageContainer}>
          <Image
            source={{ uri: currentUri }}
            style={styles.mainImage}
            resizeMode="contain"
          />

          {/* Navigation Controls (If multiple images) */}
          {images.length > 1 ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('gallery.prevImage')}
                onPress={isRTL ? handleNext : handlePrev}
                style={({ pressed }) => [
                  styles.arrowBtn,
                  styles.arrowLeft,
                  pressed && styles.arrowBtnPressed,
                ]}
              >
                <ChevronLeft size={26} color={colors.textInverse} strokeWidth={2.6} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('gallery.nextImage')}
                onPress={isRTL ? handlePrev : handleNext}
                style={({ pressed }) => [
                  styles.arrowBtn,
                  styles.arrowRight,
                  pressed && styles.arrowBtnPressed,
                ]}
              >
                <ChevronRight size={26} color={colors.textInverse} strokeWidth={2.6} />
              </Pressable>
            </>
          ) : null}
        </View>

        {/* Bottom Thumbnail Strip */}
        {images.length > 1 ? (
          <View style={styles.thumbnailsContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbnailsScroll}
            >
              {images.map((imgUri, idx) => {
                const isSelected = idx === currentIndex;
                return (
                  <Pressable
                    key={`thumb-${idx}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('gallery.imageIndex')} ${idx + 1}`}
                    onPress={() => setCurrentIndex(idx)}
                    style={[
                      styles.thumbnailWrap,
                      isSelected && styles.thumbnailWrapSelected,
                    ]}
                  >
                    <Image
                      source={{ uri: imgUri }}
                      style={styles.thumbnailImg}
                      resizeMode="cover"
                    />
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Footer Hint */}
        <View style={styles.footerBar}>
          <Text style={styles.footerHintText}>{t('gallery.zoomHint')}</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const createStyles = (colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.textPrimary,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    height: spacing.headerHeight,
  },
  navBtn: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlay,
  },
  navBtnPressed: {
    backgroundColor: colors.primary,
  },
  placeholderBtn: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
  },
  counterBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.overlay,
  },
  counterText: {
    ...typography.caption,
    color: colors.textInverse,
    fontWeight: '700',
  },
  stageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginVertical: spacing.sm,
  },
  mainImage: {
    width: '100%',
    height: '100%',
  },
  arrowBtn: {
    position: 'absolute',
    top: '45%',
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.full,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  arrowBtnPressed: {
    backgroundColor: colors.primary,
  },
  arrowLeft: {
    left: spacing.md,
  },
  arrowRight: {
    right: spacing.md,
  },
  thumbnailsContainer: {
    height: 72,
    paddingVertical: spacing.xs,
  },
  thumbnailsScroll: {
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  thumbnailWrap: {
    width: 56,
    height: 56,
    borderRadius: radius.sm,
    overflow: 'hidden',
    marginRight: spacing.sm,
    borderWidth: 2,
    borderColor: colors.overlay,
  },
  thumbnailWrapSelected: {
    borderColor: colors.primary,
  },
  thumbnailImg: {
    width: '100%',
    height: '100%',
  },
  footerBar: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
  },
  footerHintText: {
    ...typography.caption,
    color: colors.textMuted,
  },
});

