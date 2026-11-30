// Add Emergency SOS Contact Modal
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets

import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, Modal, TextInput } from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { Button } from './Button';
import { UserPlus } from 'lucide-react-native';

export const AddContactModal = ({ visible, onClose, onAdd }) => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [phone, setPhone] = useState('');

  const handleSave = () => {
    if (!name.trim() || !phone.trim()) return;
    onAdd({
      name: name.trim() + (relation.trim() ? ` (${relation.trim()})` : ''),
      phone: phone.trim(),
    });
    setName('');
    setRelation('');
    setPhone('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          <View style={styles.iconWrapper}>
            <UserPlus size={24} color={colors.accent} strokeWidth={2.4} />
          </View>
          <Text style={styles.title}>{t('profile.addContactModalTitle')}</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{t('profile.contactNameLabel')}</Text>
            <TextInput
              style={[styles.input, { textAlign: isRTL ? 'right' : 'left' }]}
              value={name}
              onChangeText={setName}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{t('profile.contactRelationLabel')}</Text>
            <TextInput
              style={[styles.input, { textAlign: isRTL ? 'right' : 'left' }]}
              value={relation}
              onChangeText={setRelation}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{t('profile.contactPhoneLabel')}</Text>
            <TextInput
              style={[styles.input, { textAlign: isRTL ? 'right' : 'left' }]}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.footerRow}>
            <Button
              label={t('actions.cancelOrder')}
              variant="secondary"
              onPress={onClose}
              style={{ flex: 1, marginRight: spacing.sm }}
            />
            <Button
              label={t('profile.saveContactBtn')}
              variant="primary"
              onPress={handleSave}
              style={{ flex: 2 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.gutter,
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    width: '100%',
    padding: spacing.cardPadding,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconWrapper: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radius.full,
    backgroundColor: colors.accentBg,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  inputContainer: {
    marginBottom: spacing.md,
  },
  inputLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: 4,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: spacing.minTouchTarget,
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  footerRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
});

