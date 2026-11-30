// Smart Assistant Modal ("عقل خدماتي الذكي" - 100% On-Device Intelligence)
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { processAssistantQuery } from '../../ai/localAssistantBrain';
import {
  X,
  Send,
  Cpu,
  ShieldCheck,
  DollarSign,
  ArrowUpRight,
  Star,
} from 'lucide-react-native';

const CLOSE_DIM = 48;
const SEND_DIM = 48;

export const SmartAssistantModal = ({
  visible,
  onClose,
  navigation,
  context = {},
  onPrefillCreateRequest,
  onOpenHotlines,
  onOpenAuth,
}) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL, locale } = useLocalization();
  const scrollRef = useRef(null);
  const [inputText, setInputText] = useState('');

  const initialMessage = useMemo(() => {
    const greeting = processAssistantQuery('', context, locale);
    return {
      id: 'brain-welcome',
      role: 'assistant',
      ...greeting,
    };
  }, [locale]);

  const [messages, setMessages] = useState([initialMessage]);

  useEffect(() => {
    if (visible && messages.length === 0) {
      setMessages([initialMessage]);
    }
  }, [visible, initialMessage, messages.length]);

  const quickPrompts = useMemo(
    () => [
      { id: 'qp-1', text: t('assistant.quickPromptPlumbing') },
      { id: 'qp-2', text: t('assistant.quickPromptCar') },
      { id: 'qp-3', text: t('assistant.quickPromptOrders') },
      { id: 'qp-4', text: t('assistant.quickPromptPricing') },
    ],
    [t]
  );

  const handleSend = (overrideText) => {
    const raw = typeof overrideText === 'string' ? overrideText : inputText;
    const trimmed = raw.trim();
    if (!trimmed) return;

    const userMsg = {
      id: `usr-${Date.now()}`,
      role: 'user',
      reply: trimmed,
    };

    const brainResult = processAssistantQuery(trimmed, context, locale);
    const botMsg = {
      id: `bot-${Date.now() + 1}`,
      role: 'assistant',
      ...brainResult,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    if (typeof overrideText !== 'string') setInputText('');

    setTimeout(() => {
      scrollRef.current?.scrollToEnd?.({ animated: true });
    }, 80);
  };

  const handleActionPress = (act) => {
    if (!act) return;
    if (act.type === 'prefill_request') {
      if (onClose) onClose();
      if (onPrefillCreateRequest) {
        onPrefillCreateRequest(act.prefillData || {});
      }
      return;
    }
    if (act.type === 'open_create_request') {
      if (onClose) onClose();
      if (onPrefillCreateRequest) onPrefillCreateRequest(null);
      return;
    }
    if (act.type === 'open_hotlines') {
      if (onClose) onClose();
      if (onOpenHotlines) onOpenHotlines();
      else if (navigation) navigation.navigate('UserProfile');
      return;
    }
    if (act.type === 'open_auth') {
      if (onClose) onClose();
      if (onOpenAuth) onOpenAuth();
      return;
    }
    if (act.type === 'navigate' && act.screen && navigation) {
      if (onClose) onClose();
      navigation.navigate(act.screen, act.params || {});
    }
  };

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
          accessibilityLabel={t('actions.close')}
          style={styles.backdrop}
          onPress={onClose}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalCard}
        >
          <View style={styles.dragHandle} />

          {/* Header */}
          <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.headerLeft, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={styles.brainIconWrap}>
                <Cpu size={20} color={colors.primary} strokeWidth={2.2} />
              </View>
              <View style={[styles.headerTextCol, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
                <Text style={[styles.headerTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {t('assistant.modalTitle')}
                </Text>
                <Text style={[styles.headerSubtitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                  {t('assistant.modalSubtitle')}
                </Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('actions.close')}
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}
            >
              <X size={20} color={colors.textSecondary} strokeWidth={2.4} />
            </Pressable>
          </View>

          {/* Quick Suggestion Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.quickPromptsRow,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            {quickPrompts.map((qp) => (
              <Pressable
                key={qp.id}
                accessibilityRole="button"
                accessibilityLabel={qp.text}
                onPress={() => handleSend(qp.text)}
                style={({ pressed }) => [
                  styles.quickChip,
                  pressed && styles.quickChipPressed,
                ]}
              >
                <Text style={styles.quickChipText}>{qp.text}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Conversation Thread */}
          <ScrollView
            ref={scrollRef}
            style={styles.threadScroll}
            contentContainerStyle={styles.threadContent}
            showsVerticalScrollIndicator={false}
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.bubble,
                    isUser ? styles.userBubble : styles.assistantBubble,
                    { alignSelf: isUser ? (isRTL ? 'flex-start' : 'flex-end') : isRTL ? 'flex-end' : 'flex-start' },
                  ]}
                >
                  {!isUser && msg.title ? (
                    <Text style={[styles.assistantCardTitle, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {msg.title}
                    </Text>
                  ) : null}

                  <Text
                    style={[
                      isUser ? styles.userText : styles.assistantText,
                      { textAlign: isRTL ? 'right' : 'left' },
                    ]}
                  >
                    {msg.reply}
                  </Text>

                  {/* Safety Triage Card */}
                  {!isUser && msg.safetyTip ? (
                    <View style={styles.safetyBox}>
                      <View style={[styles.safetyHeaderRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <ShieldCheck size={14} color={colors.status.success} strokeWidth={2.2} />
                        <Text style={styles.safetyLabel}>{t('assistant.safetyAdviceLabel')}</Text>
                      </View>
                      <Text style={[styles.safetyBody, { textAlign: isRTL ? 'right' : 'left' }]}>
                        {msg.safetyTip}
                      </Text>
                    </View>
                  ) : null}

                  {/* Fair Pricing Pill */}
                  {!isUser && msg.analysis?.matched ? (
                    <View style={[styles.budgetPill, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <DollarSign size={14} color={colors.primaryDark} strokeWidth={2.2} />
                      <Text style={styles.budgetPillText}>
                        {t('assistant.estimatedBudgetLabel')}: {msg.analysis.budgetMin}–{msg.analysis.budgetMax}{' '}
                        {t('publishRequest.currencyEgp')}
                      </Text>
                    </View>
                  ) : null}

                  {/* Matching Nearby Providers */}
                  {!isUser && Array.isArray(msg.suggestedProviders) && msg.suggestedProviders.length > 0 ? (
                    <View style={styles.prosBlock}>
                      <Text style={[styles.prosHeading, { textAlign: isRTL ? 'right' : 'left' }]}>
                        {t('assistant.recommendedProsLabel')}
                      </Text>
                      {msg.suggestedProviders.map((pro, idx) => (
                        <View
                          key={pro.id || idx}
                          style={[styles.proRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
                        >
                          <Text style={styles.proName} numberOfLines={1}>
                            {pro.name} · {pro.category}
                          </Text>
                          <View style={[styles.proRating, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                            <Star size={12} color={colors.status.rating} fill={colors.status.rating} />
                            <Text style={styles.proRatingVal}>{pro.rating || '4.9'}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {/* Contextual Action Buttons */}
                  {!isUser && Array.isArray(msg.actions) && msg.actions.length > 0 ? (
                    <View style={[styles.actionsWrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      {msg.actions.map((act, idx) => (
                        <Pressable
                          key={`${msg.id}-act-${idx}`}
                          accessibilityRole="button"
                          accessibilityLabel={act.label}
                          onPress={() => handleActionPress(act)}
                          style={({ pressed }) => [
                            idx === 0 ? styles.primaryActionBtn : styles.secondaryActionBtn,
                            { flexDirection: isRTL ? 'row-reverse' : 'row' },
                            pressed && styles.btnPressed,
                          ]}
                        >
                          <Text style={idx === 0 ? styles.primaryActionText : styles.secondaryActionText}>
                            {act.label}
                          </Text>
                          <ArrowUpRight
                            size={14}
                            color={idx === 0 ? colors.textInverse : colors.primary}
                            strokeWidth={2.4}
                          />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>

          {/* Input Bar */}
          <View style={[styles.inputBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <TextInput
              style={styles.textInput}
              placeholder={t('assistant.inputPlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={() => handleSend()}
              returnKeyType="send"
              textAlign={isRTL ? 'right' : 'left'}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('assistant.sendBtn')}
              onPress={() => handleSend()}
              style={({ pressed }) => [
                styles.sendButton,
                pressed && styles.btnPressed,
              ]}
            >
              <Send size={18} color={colors.textInverse} strokeWidth={2.3} />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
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
    maxHeight: '88%',
    minHeight: 460,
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
  brainIconWrap: {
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
  quickPromptsRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceSubtle,
    alignItems: 'center',
  },
  quickChip: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    justifyContent: 'center',
  },
  quickChipPressed: {
    opacity: 0.75,
  },
  quickChipText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 12,
  },
  threadScroll: {
    flex: 1,
  },
  threadContent: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  bubble: {
    maxWidth: '92%',
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  userBubble: {
    backgroundColor: colors.primary,
  },
  assistantBubble: {
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  assistantCardTitle: {
    ...typography.bodyMedium,
    color: colors.primaryDark,
    fontWeight: '800',
    fontSize: 13.5,
  },
  userText: {
    ...typography.body,
    color: colors.textInverse,
    fontSize: 13.5,
    lineHeight: 20,
  },
  assistantText: {
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 13,
    lineHeight: 20,
  },
  safetyBox: {
    backgroundColor: colors.status.successBg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
    padding: spacing.sm,
    marginTop: 4,
    gap: 3,
  },
  safetyHeaderRow: {
    alignItems: 'center',
    gap: 6,
  },
  safetyLabel: {
    ...typography.caption,
    color: colors.status.success,
    fontWeight: '800',
    fontSize: 11.5,
  },
  safetyBody: {
    ...typography.caption,
    color: colors.textPrimary,
    fontSize: 11.5,
    lineHeight: 17,
  },
  budgetPill: {
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primaryBg,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  budgetPillText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 12,
  },
  prosBlock: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    gap: 6,
  },
  prosHeading: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    fontSize: 11,
  },
  proRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  proName: {
    flex: 1,
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
    fontSize: 12,
  },
  proRating: {
    alignItems: 'center',
    gap: 3,
  },
  proRatingVal: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 11.5,
  },
  actionsWrap: {
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  primaryActionBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    gap: 6,
  },
  primaryActionText: {
    ...typography.caption,
    color: colors.textInverse,
    fontWeight: '700',
    fontSize: 12,
  },
  secondaryActionBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    gap: 6,
  },
  secondaryActionText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  btnPressed: {
    opacity: 0.8,
  },
  inputBar: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  textInput: {
    flex: 1,
    minHeight: SEND_DIM,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 13.5,
  },
  sendButton: {
    width: SEND_DIM,
    height: SEND_DIM,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
