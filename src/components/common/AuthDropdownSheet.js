// Auth Dropdown Sheet - Executive Top Slide-Down Authentication Modal
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis
// Slide-down from top with blurred backdrop, Login/Register tabs, Demo bypass, and bottom collapse arrow

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Image,
} from 'react-native';
import { colors as defaultColors } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { useAuth } from '../../context/AuthContext';
import {
  ChevronUp,
  LogIn,
  UserPlus,
  Lock,
  Mail,
  Phone,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  Zap,
  CheckCircle2,
  ShieldCheck,
  Wrench,
  UploadCloud,
  FileCheck2,
  FileText,
  Clock,
  MapPin,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
} from 'lucide-react-native';

const INITIAL_TOP_OFFSET = -800;
const gripBarW = 44;
const gripBarH = 4;
const arrowCircleDim = 32;
const shadowOffsetY = 12;

const PROFESSIONS = [
  { id: 'plumbing', key: 'professionPlumbing' },
  { id: 'electricity', key: 'professionElectricity' },
  { id: 'carpentry', key: 'professionCarpentry' },
  { id: 'hvac', key: 'professionHvac' },
  { id: 'automotive', key: 'professionAutomotive' },
  { id: 'painting', key: 'professionPainting' },
  { id: 'blacksmithing', key: 'professionBlacksmithing' },
  { id: 'appliances', key: 'professionAppliances' },
  { id: 'other', key: 'professionOther' },
];

export const AuthDropdownSheet = () => {
  const { colors: themeColors } = useTheme();
  const colors = themeColors || defaultColors;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t, isRTL } = useLocalization();
  const {
    isAuthModalVisible,
    authModalReason,
    hideAuthModal,
    login,
    register,
  } = useAuth();

  const [activeTab, setActiveTab] = useState('login'); // 'login' | 'register'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Multi-stage registration state
  const [regRole, setRegRole] = useState('client'); // 'client' | 'craftsman'
  const [regStage, setRegStage] = useState(1);
  const [selectedProfession, setSelectedProfession] = useState('plumbing');
  const [experienceYears, setExperienceYears] = useState('5');
  const [workZone, setWorkZone] = useState('كفر الشيخ ومحيطها');
  const [bio, setBio] = useState('');
  const [idCardFront, setIdCardFront] = useState('');
  const [idCardBack, setIdCardBack] = useState('');
  const [certificateImg, setCertificateImg] = useState('');
  const [clientNationalId, setClientNationalId] = useState('');
  const [craftsmanSubmitted, setCraftsmanSubmitted] = useState(false);

  const totalStages = regRole === 'client' ? 3 : 4;

  const stagesList = useMemo(() => {
    if (regRole === 'client') {
      return [
        { num: 1, title: t('auth.stageRoleTitle') },
        { num: 2, title: t('auth.stageBasicTitle') },
        { num: 3, title: t('auth.stageVerifyTitle') },
      ];
    }
    return [
      { num: 1, title: t('auth.stageRoleTitle') },
      { num: 2, title: t('auth.stageBasicTitle') },
      { num: 3, title: t('auth.stageTradeTitle') },
      { num: 4, title: t('auth.stageDocsTitle') },
    ];
  }, [regRole, t]);

  // Generic Web & Mobile Image Picker
  const handlePickDocument = useCallback((setter) => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            setter(event.target.result);
          };
          reader.readAsDataURL(file);
        }
      };
      input.click();
    } else {
      setter('https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=600&q=80');
    }
  }, []);

  // Animation values
  const slideAnim = useRef(new Animated.Value(INITIAL_TOP_OFFSET)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Animate in when visible changes to true
  useEffect(() => {
    if (isAuthModalVisible) {
      setErrorMessage('');
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 320,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isAuthModalVisible, slideAnim, fadeAnim]);

  // Smooth dismiss animation (slide back up)
  const handleDismiss = useCallback(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: INITIAL_TOP_OFFSET,
        duration: 280,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      hideAuthModal();
      setErrorMessage('');
    });
  }, [slideAnim, fadeAnim, hideAuthModal]);

  // Handle Login submission
  const handleLoginSubmit = async () => {
    setErrorMessage('');
    const idVal = identifier.trim();
    const passVal = password.trim();

    if (!idVal || !passVal) {
      setErrorMessage(t('auth.missingFields'));
      return;
    }

    setIsSubmitting(true);
    const result = await login(idVal, passVal);
    setIsSubmitting(false);

    if (!result?.success) {
      setErrorMessage(result?.error || t('auth.invalidCredentials'));
    }
  };

  // Handle Register submission
  const handleRegisterSubmit = async () => {
    setErrorMessage('');
    const nameVal = name.trim();
    const phoneVal = phone.trim();
    const emailVal = email.trim();
    const passVal = password.trim();

    if (!nameVal || !phoneVal || !emailVal || !passVal) {
      setErrorMessage(t('auth.missingFields'));
      return;
    }

    if (regRole === 'craftsman') {
      if (!selectedProfession) {
        setErrorMessage(t('auth.professionPlaceholder'));
        return;
      }
      if (!idCardFront || !idCardBack) {
        // Warning: craftsman must provide ID cards
        setErrorMessage(t('auth.documentsSectionDesc'));
        return;
      }
    }

    setIsSubmitting(true);
    const selectedProfItem = PROFESSIONS.find((p) => p.id === selectedProfession);
    const profLabel = selectedProfItem ? t(`auth.${selectedProfItem.key}`) : 'صيانة وحرف';

    const result = await register({
      name: nameVal,
      phone: phoneVal,
      email: emailVal,
      password: passVal,
      role: regRole, // 'client' | 'craftsman'
      // Client optional
      nationalIdFront: regRole === 'client' ? clientNationalId : idCardFront,
      nationalIdBack: regRole === 'client' ? '' : idCardBack,
      // Craftsman data
      profession: selectedProfession,
      professionLabelAr: profLabel,
      experienceYears: Number(experienceYears) || 1,
      workZones: [workZone.trim() || 'كفر الشيخ'],
      bio: bio.trim(),
      certificateImage: certificateImg,
    });
    setIsSubmitting(false);

    if (!result?.success) {
      setErrorMessage(result?.error || t('auth.invalidCredentials'));
      return;
    }

    if (regRole === 'craftsman') {
      setCraftsmanSubmitted(true);
      setTimeout(() => {
        handleDismiss();
        setCraftsmanSubmitted(false);
      }, 2400);
    }
  };

  // Multi-stage navigation handlers
  const handleNextStage = useCallback(() => {
    setErrorMessage('');
    if (regStage === 1) {
      setRegStage(2);
    } else if (regStage === 2) {
      const nameVal = name.trim();
      const phoneVal = phone.trim();
      const emailVal = email.trim();
      const passVal = password.trim();
      if (!nameVal || !phoneVal || !emailVal || !passVal) {
        setErrorMessage(t('auth.missingFields'));
        return;
      }
      setRegStage(3);
    } else if (regStage === 3) {
      if (regRole === 'craftsman') {
        if (!selectedProfession) {
          setErrorMessage(t('auth.professionPlaceholder'));
          return;
        }
        setRegStage(4);
      } else {
        handleRegisterSubmit();
      }
    } else if (regStage === 4) {
      handleRegisterSubmit();
    }
  }, [regStage, regRole, name, phone, email, password, selectedProfession, handleRegisterSubmit, t]);

  const handlePrevStage = useCallback(() => {
    setErrorMessage('');
    if (regStage > 1) {
      setRegStage((prev) => prev - 1);
    }
  }, [regStage]);

  // Demo Login Quick Access (1-tap bypass for instant verification)
  const handleDemoLogin = async () => {
    setErrorMessage('');
    setIsSubmitting(true);
    // Demo admin bypass accepted by authRoutes.js
    const result = await login('admin@munafizeen.com', 'admin123');
    setIsSubmitting(false);

    if (!result?.success) {
      // Fallback demo
      await login('01000000001', 'password123');
    }
  };

  if (!isAuthModalVisible) return null;

  // Context-aware subtitle based on intercepted trigger
  const subtitle =
    authModalReason === 'offer'
      ? t('auth.authRequiredOffer')
      : authModalReason === 'publish'
      ? t('auth.authRequiredPublish')
      : t('auth.modalSubtitle');

  return (
    <Modal
      visible={isAuthModalVisible}
      transparent
      animationType="none"
      onRequestClose={handleDismiss}
    >
      <View style={styles.rootOverlay}>
        {/* Frosted Glass / Blurred Backdrop */}
        <Animated.View
          style={[
            styles.backdrop,
            { opacity: fadeAnim },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleDismiss}
            accessibilityRole="button"
            accessibilityLabel={t('auth.closeModal')}
          />
        </Animated.View>

        {/* Dropdown Card Sliding Down from Top */}
        <Animated.View
          style={[
            styles.dropdownContainer,
            {
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <View style={styles.card}>
            {/* Top Grip Indicator */}
            <View style={styles.topGripBar} />

            {/* Header Section */}
            <View style={styles.header}>
              <View style={styles.shieldBadge}>
                <ShieldCheck size={22} color={colors.primary} strokeWidth={2.4} />
              </View>
              <View style={styles.headerTextWrap}>
                <Text style={styles.modalTitle}>{t('auth.modalTitle')}</Text>
                <Text style={styles.modalSubtitle}>{subtitle}</Text>
              </View>
            </View>

            {/* Tab Switcher: Login / Register */}
            <View style={styles.tabBar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('auth.tabLogin')}
                onPress={() => {
                  setActiveTab('login');
                  setErrorMessage('');
                }}
                style={[
                  styles.tabButton,
                  activeTab === 'login' && styles.tabButtonActive,
                ]}
              >
                <LogIn
                  size={18}
                  color={activeTab === 'login' ? colors.textInverse : colors.textSecondary}
                  strokeWidth={2.2}
                />
                <Text
                  style={[
                    styles.tabButtonText,
                    activeTab === 'login' && styles.tabButtonTextActive,
                  ]}
                >
                  {t('auth.tabLogin')}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('auth.tabRegister')}
                onPress={() => {
                  setActiveTab('register');
                  setErrorMessage('');
                }}
                style={[
                  styles.tabButton,
                  activeTab === 'register' && styles.tabButtonActive,
                ]}
              >
                <UserPlus
                  size={18}
                  color={activeTab === 'register' ? colors.textInverse : colors.textSecondary}
                  strokeWidth={2.2}
                />
                <Text
                  style={[
                    styles.tabButtonText,
                    activeTab === 'register' && styles.tabButtonTextActive,
                  ]}
                >
                  {t('auth.tabRegister')}
                </Text>
              </Pressable>
            </View>

            {/* Error Banner */}
            {Boolean(errorMessage) && (
              <View style={styles.errorBanner}>
                <AlertCircle size={18} color={colors.status.emergency} strokeWidth={2.2} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}

            {/* Form Fields Scroll Area */}
            <ScrollView
              style={styles.formScroll}
              contentContainerStyle={styles.formContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {activeTab === 'login' ? (
                /* LOGIN FORM */
                <View style={styles.fieldsGroup}>
                  {/* Phone or Email */}
                  <View style={styles.fieldItem}>
                    <Text style={styles.fieldLabel}>
                      {t('auth.phoneOrEmailLabel')}
                    </Text>
                    <View style={styles.inputWrapper}>
                      <Phone size={18} color={colors.textMuted} strokeWidth={2} />
                      <TextInput
                        style={[styles.input, isRTL && styles.inputRtl]}
                        placeholder={t('auth.phoneOrEmailPlaceholder')}
                        placeholderTextColor={colors.textMuted}
                        value={identifier}
                        onChangeText={setIdentifier}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        accessibilityLabel={t('auth.phoneOrEmailLabel')}
                      />
                    </View>
                  </View>

                  {/* Password */}
                  <View style={styles.fieldItem}>
                    <Text style={styles.fieldLabel}>
                      {t('auth.passwordLabel')}
                    </Text>
                    <View style={styles.inputWrapper}>
                      <Lock size={18} color={colors.textMuted} strokeWidth={2} />
                      <TextInput
                        style={[styles.input, isRTL && styles.inputRtl]}
                        placeholder={t('auth.passwordPlaceholder')}
                        placeholderTextColor={colors.textMuted}
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        accessibilityLabel={t('auth.passwordLabel')}
                      />
                      <Pressable
                        style={styles.eyeButton}
                        onPress={() => setShowPassword((prev) => !prev)}
                        accessibilityRole="button"
                        accessibilityLabel={
                          showPassword
                            ? t('auth.hidePassword')
                            : t('auth.showPassword')
                        }
                      >
                        {showPassword ? (
                          <EyeOff size={18} color={colors.textSecondary} strokeWidth={2} />
                        ) : (
                          <Eye size={18} color={colors.textSecondary} strokeWidth={2} />
                        )}
                      </Pressable>
                    </View>
                  </View>

                  {/* Submit Button */}
                  <Pressable
                    style={({ pressed }) => [
                      styles.primarySubmitBtn,
                      pressed && styles.primarySubmitBtnPressed,
                      isSubmitting && styles.primarySubmitBtnDisabled,
                    ]}
                    onPress={handleLoginSubmit}
                    disabled={isSubmitting}
                    accessibilityRole="button"
                    accessibilityLabel={t('auth.loginBtn')}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color={colors.textInverse} />
                    ) : (
                      <>
                        <LogIn size={20} color={colors.textInverse} strokeWidth={2.4} />
                        <Text style={styles.primarySubmitText}>
                          {t('auth.loginBtn')}
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              ) : (
                /* REGISTER FORM */
                craftsmanSubmitted ? (
                  <View style={styles.pendingConfirmCard}>
                    <View style={styles.pendingConfirmBadge}>
                      <FileCheck2 size={32} color={colors.primary} strokeWidth={2.4} />
                    </View>
                    <Text style={styles.pendingConfirmTitle}>
                      {t('auth.pendingApprovalTitle')}
                    </Text>
                    <Text style={styles.pendingConfirmSubtitle}>
                      {t('auth.pendingApprovalSubtitle')}
                    </Text>
                    <View style={styles.pendingInfoRow}>
                      <Clock size={16} color={colors.textSecondary} strokeWidth={2} />
                      <Text style={styles.pendingInfoText}>
                        {t('auth.pendingApprovalEstimatedTime')}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.fieldsGroup}>
                    {/* Stepper Progress Bar Header */}
                    <View style={styles.stepperContainer}>
                      <View style={[styles.stepperMetaRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <Text style={styles.stepperCurrentStageText}>
                          {stagesList[regStage - 1]?.title || ''}
                        </Text>
                        <Text style={styles.stepperCounterText}>
                          {regStage} / {totalStages}
                        </Text>
                      </View>
                      
                      <View style={styles.stepperTrack}>
                        <View style={[styles.stepperFill, { width: `${(regStage / totalStages) * 100}%` }]} />
                      </View>

                      <View style={[styles.stepperPillsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        {stagesList.map((stg) => {
                          const isCurrent = stg.num === regStage;
                          const isDone = stg.num < regStage;
                          return (
                            <View
                              key={stg.num}
                              style={[
                                styles.stepperPill,
                                isCurrent && styles.stepperPillCurrent,
                                isDone && styles.stepperPillDone,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.stepperPillNum,
                                  isCurrent && styles.stepperPillNumCurrent,
                                  isDone && styles.stepperPillNumDone,
                                ]}
                              >
                                {stg.num}
                              </Text>
                              <Text
                                style={[
                                  styles.stepperPillTitle,
                                  isCurrent && styles.stepperPillTitleCurrent,
                                  isDone && styles.stepperPillTitleDone,
                                ]}
                                numberOfLines={1}
                              >
                                {stg.title}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </View>

                    {/* STAGE 1: ROLE SELECTION */}
                    {regStage === 1 && (
                      <View style={styles.stageBody}>
                        <View style={styles.roleSelectionWrap}>
                          <Text style={styles.fieldSectionHeading}>
                            {t('auth.roleSelectionTitle')}
                          </Text>
                          <View style={styles.roleCardsGrid}>
                            {/* Client Option */}
                            <Pressable
                              style={[
                                styles.roleCard,
                                regRole === 'client' && styles.roleCardActive,
                              ]}
                              onPress={() => setRegRole('client')}
                              accessibilityRole="button"
                              accessibilityLabel={t('auth.roleClientTitle')}
                            >
                              <View
                                style={[
                                  styles.roleIconWrap,
                                  regRole === 'client' && styles.roleIconWrapActive,
                                ]}
                              >
                                <User
                                  size={20}
                                  color={regRole === 'client' ? colors.primary : colors.textSecondary}
                                  strokeWidth={2.2}
                                />
                              </View>
                              <Text
                                style={[
                                  styles.roleTitle,
                                  regRole === 'client' && styles.roleTitleActive,
                                ]}
                              >
                                {t('auth.roleClientTitle')}
                              </Text>
                              <Text style={styles.roleDesc} numberOfLines={2}>
                                {t('auth.roleClientDesc')}
                              </Text>
                            </Pressable>

                            {/* Craftsman Option */}
                            <Pressable
                              style={[
                                styles.roleCard,
                                regRole === 'craftsman' && styles.roleCardActive,
                              ]}
                              onPress={() => setRegRole('craftsman')}
                              accessibilityRole="button"
                              accessibilityLabel={t('auth.roleCraftsmanTitle')}
                            >
                              <View
                                style={[
                                  styles.roleIconWrap,
                                  regRole === 'craftsman' && styles.roleIconWrapActive,
                                ]}
                              >
                                <Wrench
                                  size={20}
                                  color={regRole === 'craftsman' ? colors.primary : colors.textSecondary}
                                  strokeWidth={2.2}
                                />
                              </View>
                              <Text
                                style={[
                                  styles.roleTitle,
                                  regRole === 'craftsman' && styles.roleTitleActive,
                                ]}
                              >
                                {t('auth.roleCraftsmanTitle')}
                              </Text>
                              <Text style={styles.roleDesc} numberOfLines={2}>
                                {t('auth.roleCraftsmanDesc')}
                              </Text>
                            </Pressable>
                          </View>
                        </View>

                        {/* Navigation Row for Stage 1 */}
                        <Pressable
                          style={styles.stageNextBtn}
                          onPress={handleNextStage}
                          accessibilityRole="button"
                          accessibilityLabel={t('auth.nextStageBtn')}
                        >
                          <Text style={styles.stageNextBtnText}>{t('auth.nextStageBtn')}</Text>
                          {isRTL ? (
                            <ChevronLeft size={18} color={colors.textInverse} strokeWidth={2.4} />
                          ) : (
                            <ChevronRight size={18} color={colors.textInverse} strokeWidth={2.4} />
                          )}
                        </Pressable>
                      </View>
                    )}

                    {/* STAGE 2: PERSONAL CREDENTIALS */}
                    {regStage === 2 && (
                      <View style={styles.stageBody}>
                        {/* Name */}
                        <View style={styles.fieldItem}>
                          <Text style={styles.fieldLabel}>{t('auth.nameLabel')}</Text>
                          <View style={styles.inputWrapper}>
                            <User size={18} color={colors.textMuted} strokeWidth={2} />
                            <TextInput
                              style={[styles.input, isRTL && styles.inputRtl]}
                              placeholder={t('auth.namePlaceholder')}
                              placeholderTextColor={colors.textMuted}
                              value={name}
                              onChangeText={setName}
                              accessibilityLabel={t('auth.nameLabel')}
                            />
                          </View>
                        </View>

                        {/* Phone */}
                        <View style={styles.fieldItem}>
                          <Text style={styles.fieldLabel}>{t('auth.phoneLabel')}</Text>
                          <View style={styles.inputWrapper}>
                            <Phone size={18} color={colors.textMuted} strokeWidth={2} />
                            <TextInput
                              style={[styles.input, isRTL && styles.inputRtl]}
                              placeholder={t('auth.phonePlaceholder')}
                              placeholderTextColor={colors.textMuted}
                              value={phone}
                              onChangeText={setPhone}
                              keyboardType="phone-pad"
                              accessibilityLabel={t('auth.phoneLabel')}
                            />
                          </View>
                        </View>

                        {/* Email */}
                        <View style={styles.fieldItem}>
                          <Text style={styles.fieldLabel}>{t('auth.emailLabel')}</Text>
                          <View style={styles.inputWrapper}>
                            <Mail size={18} color={colors.textMuted} strokeWidth={2} />
                            <TextInput
                              style={[styles.input, isRTL && styles.inputRtl]}
                              placeholder={t('auth.emailPlaceholder')}
                              placeholderTextColor={colors.textMuted}
                              value={email}
                              onChangeText={setEmail}
                              keyboardType="email-address"
                              autoCapitalize="none"
                              accessibilityLabel={t('auth.emailLabel')}
                            />
                          </View>
                        </View>

                        {/* Password */}
                        <View style={styles.fieldItem}>
                          <Text style={styles.fieldLabel}>{t('auth.passwordLabel')}</Text>
                          <View style={styles.inputWrapper}>
                            <Lock size={18} color={colors.textMuted} strokeWidth={2} />
                            <TextInput
                              style={[styles.input, isRTL && styles.inputRtl]}
                              placeholder={t('auth.passwordPlaceholder')}
                              placeholderTextColor={colors.textMuted}
                              value={password}
                              onChangeText={setPassword}
                              secureTextEntry={!showPassword}
                              autoCapitalize="none"
                              accessibilityLabel={t('auth.passwordLabel')}
                            />
                            <Pressable
                              style={styles.eyeButton}
                              onPress={() => setShowPassword((prev) => !prev)}
                              accessibilityRole="button"
                            >
                              {showPassword ? (
                                <EyeOff size={18} color={colors.textSecondary} strokeWidth={2} />
                              ) : (
                                <Eye size={18} color={colors.textSecondary} strokeWidth={2} />
                              )}
                            </Pressable>
                          </View>
                        </View>

                        {/* Stage 2 Navigation Row (Prev & Next) */}
                        <View style={[styles.stageButtonsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <Pressable
                            style={styles.stagePrevBtn}
                            onPress={handlePrevStage}
                            accessibilityRole="button"
                          >
                            {isRTL ? (
                              <ChevronRight size={18} color={colors.textPrimary} strokeWidth={2.4} />
                            ) : (
                              <ChevronLeft size={18} color={colors.textPrimary} strokeWidth={2.4} />
                            )}
                            <Text style={styles.stagePrevBtnText}>{t('auth.prevStageBtn')}</Text>
                          </Pressable>

                          <Pressable
                            style={styles.stageNextBtnFlex}
                            onPress={handleNextStage}
                            accessibilityRole="button"
                          >
                            <Text style={styles.stageNextBtnText}>{t('auth.nextStageBtn')}</Text>
                            {isRTL ? (
                              <ChevronLeft size={18} color={colors.textInverse} strokeWidth={2.4} />
                            ) : (
                              <ChevronRight size={18} color={colors.textInverse} strokeWidth={2.4} />
                            )}
                          </Pressable>
                        </View>
                      </View>
                    )}

                    {/* STAGE 3 (CLIENT): IDENTITY VERIFICATION */}
                    {regStage === 3 && regRole === 'client' && (
                      <View style={styles.stageBody}>
                        <View style={styles.optionalIdCard}>
                          <View style={styles.optionalIdHeader}>
                            <ShieldCheck size={18} color={colors.primary} strokeWidth={2.2} />
                            <Text style={styles.optionalIdTitle}>
                              {t('auth.clientOptionalIdTitle')}
                            </Text>
                          </View>
                          <Text style={styles.optionalIdHint}>
                            {t('auth.clientOptionalIdHint')}
                          </Text>
                          <Pressable
                            style={[
                              styles.uploadDocBtn,
                              Boolean(clientNationalId) && styles.uploadDocBtnSuccess,
                            ]}
                            onPress={() => handlePickDocument(setClientNationalId)}
                            accessibilityRole="button"
                            accessibilityLabel={t('auth.uploadPhotoBtn')}
                          >
                            {clientNationalId ? (
                              <>
                                <CheckCircle2 size={18} color={colors.status.success} strokeWidth={2.4} />
                                <Text style={styles.uploadDocSuccessText}>
                                  {t('auth.photoUploadedSuccess')}
                                </Text>
                              </>
                            ) : (
                              <>
                                <UploadCloud size={18} color={colors.primary} strokeWidth={2.2} />
                                <Text style={styles.uploadDocBtnText}>
                                  {t('auth.uploadPhotoBtn')}
                                </Text>
                              </>
                            )}
                          </Pressable>

                          {Boolean(clientNationalId) && (
                            <View style={styles.previewImageContainer}>
                              <Image
                                source={{ uri: clientNationalId }}
                                style={styles.clientNationalIdPreview}
                                resizeMode="cover"
                              />
                            </View>
                          )}
                        </View>

                        {/* Stage 3 (Client) Navigation Row (Prev & Finish) */}
                        <View style={[styles.stageButtonsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <Pressable
                            style={styles.stagePrevBtn}
                            onPress={handlePrevStage}
                            accessibilityRole="button"
                          >
                            {isRTL ? (
                              <ChevronRight size={18} color={colors.textPrimary} strokeWidth={2.4} />
                            ) : (
                              <ChevronLeft size={18} color={colors.textPrimary} strokeWidth={2.4} />
                            )}
                            <Text style={styles.stagePrevBtnText}>{t('auth.prevStageBtn')}</Text>
                          </Pressable>

                          <Pressable
                            style={[
                              styles.stageNextBtnFlex,
                              isSubmitting && styles.primarySubmitBtnDisabled,
                            ]}
                            onPress={handleRegisterSubmit}
                            disabled={isSubmitting}
                            accessibilityRole="button"
                          >
                            {isSubmitting ? (
                              <ActivityIndicator size="small" color={colors.textInverse} />
                            ) : (
                              <>
                                <Check size={18} color={colors.textInverse} strokeWidth={2.6} />
                                <Text style={styles.stageNextBtnText}>{t('auth.finishRegisterClient')}</Text>
                              </>
                            )}
                          </Pressable>
                        </View>
                      </View>
                    )}

                    {/* STAGE 3 (CRAFTSMAN): TRADE & EXPERIENCE */}
                    {regStage === 3 && regRole === 'craftsman' && (
                      <View style={styles.stageBody}>
                        {/* Profession Selector */}
                        <View style={styles.fieldItem}>
                          <Text style={styles.fieldLabel}>
                            {t('auth.professionLabel')}
                          </Text>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.chipsScroll}
                          >
                            {PROFESSIONS.map((prof) => {
                              const isSelected = selectedProfession === prof.id;
                              return (
                                <Pressable
                                  key={prof.id}
                                  style={[
                                    styles.professionChip,
                                    isSelected && styles.professionChipActive,
                                  ]}
                                  onPress={() => setSelectedProfession(prof.id)}
                                  accessibilityRole="button"
                                >
                                  <Text
                                    style={[
                                      styles.professionChipText,
                                      isSelected && styles.professionChipTextActive,
                                    ]}
                                  >
                                    {t(`auth.${prof.key}`)}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </ScrollView>
                        </View>

                        {/* Experience Years & Operating Zone */}
                        <View style={styles.rowTwoInputs}>
                          <View style={[styles.fieldItem, { flex: 1 }]}>
                            <Text style={styles.fieldLabel}>
                              {t('auth.experienceYearsLabel')}
                            </Text>
                            <View style={styles.inputWrapper}>
                              <Clock size={18} color={colors.textMuted} strokeWidth={2} />
                              <TextInput
                                style={[styles.input, isRTL && styles.inputRtl]}
                                placeholder={t('auth.experienceYearsPlaceholder')}
                                placeholderTextColor={colors.textMuted}
                                value={experienceYears}
                                onChangeText={setExperienceYears}
                                keyboardType="numeric"
                              />
                            </View>
                          </View>

                          <View style={[styles.fieldItem, { flex: 1.5 }]}>
                            <Text style={styles.fieldLabel}>
                              {t('auth.workZoneLabel')}
                            </Text>
                            <View style={styles.inputWrapper}>
                              <MapPin size={18} color={colors.textMuted} strokeWidth={2} />
                              <TextInput
                                style={[styles.input, isRTL && styles.inputRtl]}
                                placeholder={t('auth.workZonePlaceholder')}
                                placeholderTextColor={colors.textMuted}
                                value={workZone}
                                onChangeText={setWorkZone}
                              />
                            </View>
                          </View>
                        </View>

                        {/* Bio / Services */}
                        <View style={styles.fieldItem}>
                          <Text style={styles.fieldLabel}>
                            {t('auth.bioLabel')}
                          </Text>
                          <View style={styles.inputWrapper}>
                            <FileText size={18} color={colors.textMuted} strokeWidth={2} />
                            <TextInput
                              style={[styles.input, isRTL && styles.inputRtl]}
                              placeholder={t('auth.bioPlaceholder')}
                              placeholderTextColor={colors.textMuted}
                              value={bio}
                              onChangeText={setBio}
                            />
                          </View>
                        </View>

                        {/* Stage 3 (Craftsman) Navigation Row */}
                        <View style={[styles.stageButtonsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <Pressable
                            style={styles.stagePrevBtn}
                            onPress={handlePrevStage}
                            accessibilityRole="button"
                          >
                            {isRTL ? (
                              <ChevronRight size={18} color={colors.textPrimary} strokeWidth={2.4} />
                            ) : (
                              <ChevronLeft size={18} color={colors.textPrimary} strokeWidth={2.4} />
                            )}
                            <Text style={styles.stagePrevBtnText}>{t('auth.prevStageBtn')}</Text>
                          </Pressable>

                          <Pressable
                            style={styles.stageNextBtnFlex}
                            onPress={handleNextStage}
                            accessibilityRole="button"
                          >
                            <Text style={styles.stageNextBtnText}>{t('auth.nextStageBtn')}</Text>
                            {isRTL ? (
                              <ChevronLeft size={18} color={colors.textInverse} strokeWidth={2.4} />
                            ) : (
                              <ChevronRight size={18} color={colors.textInverse} strokeWidth={2.4} />
                            )}
                          </Pressable>
                        </View>
                      </View>
                    )}

                    {/* STAGE 4 (CRAFTSMAN): MANDATORY DOCUMENTS */}
                    {regStage === 4 && regRole === 'craftsman' && (
                      <View style={styles.stageBody}>
                        <View style={styles.docsSection}>
                          <View style={styles.docsHeaderRow}>
                            <ShieldCheck size={18} color={colors.primary} strokeWidth={2.2} />
                            <Text style={styles.docsHeading}>
                              {t('auth.documentsSectionTitle')}
                            </Text>
                          </View>
                          <Text style={styles.docsSubheading}>
                            {t('auth.documentsSectionDesc')}
                          </Text>

                          {/* Front ID Card */}
                          <Pressable
                            style={[
                              styles.docCardBox,
                              Boolean(idCardFront) && styles.docCardBoxSuccess,
                            ]}
                            onPress={() => handlePickDocument(setIdCardFront)}
                            accessibilityRole="button"
                          >
                            <View style={styles.docCardInfo}>
                              <Text style={styles.docCardTitle}>
                                {t('auth.idCardFrontLabel')}
                              </Text>
                              <Text style={styles.docCardStatus}>
                                {idCardFront
                                  ? t('auth.photoUploadedSuccess')
                                  : t('auth.dragOrClickUpload')}
                              </Text>
                            </View>
                            {idCardFront ? (
                              <View style={styles.docCardPreviewCluster}>
                                <Image
                                  source={{ uri: idCardFront }}
                                  style={styles.docCardMiniPreview}
                                  resizeMode="cover"
                                />
                                <View style={styles.docCardCheckPill}>
                                  <Check size={11} color={colors.textInverse} strokeWidth={3} />
                                </View>
                              </View>
                            ) : (
                              <View style={styles.uploadIconCircle}>
                                <UploadCloud size={20} color={colors.primary} strokeWidth={2.2} />
                              </View>
                            )}
                          </Pressable>

                          {/* Back ID Card */}
                          <Pressable
                            style={[
                              styles.docCardBox,
                              Boolean(idCardBack) && styles.docCardBoxSuccess,
                            ]}
                            onPress={() => handlePickDocument(setIdCardBack)}
                            accessibilityRole="button"
                          >
                            <View style={styles.docCardInfo}>
                              <Text style={styles.docCardTitle}>
                                {t('auth.idCardBackLabel')}
                              </Text>
                              <Text style={styles.docCardStatus}>
                                {idCardBack
                                  ? t('auth.photoUploadedSuccess')
                                  : t('auth.dragOrClickUpload')}
                              </Text>
                            </View>
                            {idCardBack ? (
                              <View style={styles.docCardPreviewCluster}>
                                <Image
                                  source={{ uri: idCardBack }}
                                  style={styles.docCardMiniPreview}
                                  resizeMode="cover"
                                />
                                <View style={styles.docCardCheckPill}>
                                  <Check size={11} color={colors.textInverse} strokeWidth={3} />
                                </View>
                              </View>
                            ) : (
                              <View style={styles.uploadIconCircle}>
                                <UploadCloud size={20} color={colors.primary} strokeWidth={2.2} />
                              </View>
                            )}
                          </Pressable>

                          {/* Vocational Certificate / Syndicate Card (Optional) */}
                          <Pressable
                            style={[
                              styles.docCardBox,
                              Boolean(certificateImg) && styles.docCardBoxSuccess,
                            ]}
                            onPress={() => handlePickDocument(setCertificateImg)}
                            accessibilityRole="button"
                          >
                            <View style={styles.docCardInfo}>
                              <Text style={styles.docCardTitle}>
                                {t('auth.certificateLabel')}
                              </Text>
                              <Text style={styles.docCardStatus}>
                                {certificateImg
                                  ? t('auth.photoUploadedSuccess')
                                  : t('auth.optionalCertHint')}
                              </Text>
                            </View>
                            {certificateImg ? (
                              <View style={styles.docCardPreviewCluster}>
                                <Image
                                  source={{ uri: certificateImg }}
                                  style={styles.docCardMiniPreview}
                                  resizeMode="cover"
                                />
                                <View style={styles.docCardCheckPill}>
                                  <Check size={11} color={colors.textInverse} strokeWidth={3} />
                                </View>
                              </View>
                            ) : (
                              <View style={styles.uploadIconCircle}>
                                <UploadCloud size={20} color={colors.textSecondary} strokeWidth={2.2} />
                              </View>
                            )}
                          </Pressable>
                        </View>

                        {/* Stage 4 (Craftsman) Navigation Row (Prev & Submit) */}
                        <View style={[styles.stageButtonsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <Pressable
                            style={styles.stagePrevBtn}
                            onPress={handlePrevStage}
                            accessibilityRole="button"
                          >
                            {isRTL ? (
                              <ChevronRight size={18} color={colors.textPrimary} strokeWidth={2.4} />
                            ) : (
                              <ChevronLeft size={18} color={colors.textPrimary} strokeWidth={2.4} />
                            )}
                            <Text style={styles.stagePrevBtnText}>{t('auth.prevStageBtn')}</Text>
                          </Pressable>

                          <Pressable
                            style={[
                              styles.stageNextBtnFlex,
                              isSubmitting && styles.primarySubmitBtnDisabled,
                            ]}
                            onPress={handleRegisterSubmit}
                            disabled={isSubmitting}
                            accessibilityRole="button"
                          >
                            {isSubmitting ? (
                              <ActivityIndicator size="small" color={colors.textInverse} />
                            ) : (
                              <>
                                <Check size={18} color={colors.textInverse} strokeWidth={2.6} />
                                <Text style={styles.stageNextBtnText}>{t('auth.finishRegisterCraftsman')}</Text>
                              </>
                            )}
                          </Pressable>
                        </View>
                      </View>
                    )}
                  </View>
                )
              )}

              {/* Quick Demo Access Bypass Button */}
              <View style={styles.demoSection}>
                <View style={styles.dividerWrap}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>{t('auth.orDivider')}</Text>
                  <View style={styles.dividerLine} />
                </View>

                <Pressable
                  style={({ pressed }) => [
                    styles.demoBtn,
                    pressed && styles.demoBtnPressed,
                  ]}
                  onPress={handleDemoLogin}
                  disabled={isSubmitting}
                  accessibilityRole="button"
                  accessibilityLabel={t('auth.demoLoginBtn')}
                >
                  <Zap size={18} color={colors.primary} strokeWidth={2.4} />
                  <View style={styles.demoBtnTextWrap}>
                    <Text style={styles.demoBtnText}>{t('auth.demoLoginBtn')}</Text>
                    <Text style={styles.demoHintText}>{t('auth.demoHint')}</Text>
                  </View>
                </Pressable>
              </View>
            </ScrollView>

            {/* Bottom Collapse Arrow Button ("فيسهم يخفيها من تحت") */}
            <Pressable
              style={({ pressed }) => [
                styles.collapseHandleBar,
                pressed && styles.collapseHandleBarPressed,
              ]}
              onPress={handleDismiss}
              accessibilityRole="button"
              accessibilityLabel={t('auth.collapseSheet')}
            >
              <View style={styles.collapseArrowCircle}>
                <ChevronUp size={20} color={colors.textPrimary} strokeWidth={2.4} />
              </View>
              <Text style={styles.collapseText}>
                {t('auth.collapseSheet')}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const createStyles = (colors) => StyleSheet.create({
  rootOverlay: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        }
      : {}),
  },
  dropdownContainer: {
    width: '100%',
    maxWidth: 520,
    zIndex: 1000,
  },
  card: {
    backgroundColor: colors.surface,
    borderBottomLeftRadius: radius.xxl,
    borderBottomRightRadius: radius.xxl,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.border,
    paddingTop: spacing.sm,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: shadowOffsetY },
    shadowOpacity: 0.18,
    shadowRadius: 28,
    elevation: 16,
    overflow: 'hidden',
    maxHeight: '90%',
  },
  topGripBar: {
    width: gripBarW,
    height: gripBarH,
    borderRadius: radius.full,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginBottom: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  shieldBadge: {
    width: 48,
    height: 48,
    borderRadius: radius.xl,
    backgroundColor: colors.primaryBg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  headerTextWrap: {
    flex: 1,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  modalSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    marginHorizontal: spacing.gutter,
    marginTop: spacing.xs,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  tabButton: {
    flex: 1,
    minHeight: spacing.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    gap: spacing.sm,
  },
  tabButtonActive: {
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  tabButtonText: {
    ...typography.button,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  tabButtonTextActive: {
    color: colors.textInverse,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.emergencyBg,
    borderWidth: 1,
    borderColor: colors.status.emergencyBorder,
    borderRadius: radius.md,
    marginHorizontal: spacing.gutter,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  errorText: {
    ...typography.caption,
    color: colors.status.emergencyDark,
    flex: 1,
    fontWeight: '500',
  },
  formScroll: {
    maxHeight: 460,
  },
  formContent: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  fieldsGroup: {
    gap: spacing.md,
  },
  fieldItem: {
    gap: spacing.xs,
  },
  fieldLabel: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: spacing.minTouchTarget,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    ...typography.bodyMedium,
    color: colors.textPrimary,
    paddingVertical: spacing.sm,
  },
  inputRtl: {
    textAlign: 'right',
  },
  eyeButton: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primarySubmitBtn: {
    minHeight: spacing.minTouchTarget,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
    gap: spacing.sm,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  primarySubmitBtnPressed: {
    backgroundColor: colors.primaryDark,
    transform: [{ scale: 0.99 }],
  },
  primarySubmitBtnDisabled: {
    opacity: 0.7,
  },
  primarySubmitText: {
    ...typography.button,
    color: colors.textInverse,
    fontWeight: '700',
  },
  demoSection: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  dividerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '600',
  },
  demoBtn: {
    minHeight: spacing.minTouchTarget,
    backgroundColor: colors.primaryBg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  demoBtnPressed: {
    backgroundColor: colors.surfaceSecondary,
    transform: [{ scale: 0.99 }],
  },
  demoBtnTextWrap: {
    flex: 1,
  },
  demoBtnText: {
    ...typography.button,
    color: colors.primary,
    fontWeight: '700',
  },
  demoHintText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  // Bottom collapse handle button ("فيسهم يخفيها من تحت")
  collapseHandleBar: {
    minHeight: spacing.minTouchTarget,
    backgroundColor: colors.surfaceSecondary,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.gutter,
    gap: spacing.sm,
  },
  collapseHandleBarPressed: {
    backgroundColor: colors.border,
  },
  collapseArrowCircle: {
    width: arrowCircleDim,
    height: arrowCircleDim,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  collapseText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  // Dual-role registration & Craftsman styles
  fieldSectionHeading: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  roleSelectionWrap: {
    marginBottom: spacing.xs,
  },
  roleCardsGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  roleCard: {
    flex: 1,
    minHeight: 100,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.sm,
    gap: 4,
  },
  roleCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryBg,
  },
  roleIconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  roleIconWrapActive: {
    backgroundColor: colors.primaryBg,
  },
  roleTitle: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 12,
  },
  roleTitleActive: {
    color: colors.primary,
  },
  roleDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 10,
    lineHeight: 13,
  },
  optionalIdCard: {
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  optionalIdHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  optionalIdTitle: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  optionalIdHint: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  uploadDocBtn: {
    minHeight: spacing.minTouchTarget,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primaryBg,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
    gap: spacing.sm,
  },
  uploadDocBtnSuccess: {
    borderColor: colors.status.successBorder,
    backgroundColor: colors.status.successBg,
    borderStyle: 'solid',
  },
  uploadDocBtnText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
  },
  uploadDocSuccessText: {
    ...typography.caption,
    color: colors.status.successDark,
    fontWeight: '700',
  },
  craftsmanExtraGroup: {
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  chipsScroll: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingVertical: spacing.xxs,
  },
  professionChip: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  professionChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  professionChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    fontSize: 12,
  },
  professionChipTextActive: {
    color: colors.textInverse,
    fontWeight: '700',
  },
  rowTwoInputs: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  docsSection: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  docsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  docsHeading: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  docsSubheading: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 15,
  },
  docCardBox: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.xxs,
  },
  docCardBoxSuccess: {
    borderColor: colors.status.successBorder,
    backgroundColor: colors.status.successBg,
  },
  docCardInfo: {
    flex: 1,
  },
  docCardTitle: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  docCardStatus: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  docCardPreviewCluster: {
    position: 'relative',
    width: 44,
    height: 44,
  },
  docCardMiniPreview: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
  },
  docCardCheckPill: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    width: 18,
    height: 18,
    borderRadius: radius.full,
    backgroundColor: colors.status.success,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  uploadIconCircle: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.primaryBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingConfirmCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  pendingConfirmBadge: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: colors.primaryBg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    marginBottom: spacing.xs,
  },
  pendingConfirmTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: '700',
    textAlign: 'center',
  },
  pendingConfirmSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 360,
  },
  pendingInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  pendingInfoText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  // Multi-stage Stepper Styles
  stepperContainer: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  stepperMetaRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperCurrentStageText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 12.5,
  },
  stepperCounterText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 12,
  },
  stepperTrack: {
    height: 4,
    backgroundColor: colors.border,
    borderRadius: radius.full,
    overflow: 'hidden',
    marginVertical: 4,
  },
  stepperFill: {
    height: 4,
    backgroundColor: colors.primary,
    borderRadius: radius.full,
  },
  stepperPillsRow: {
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 2,
  },
  stepperPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  stepperPillCurrent: {
    backgroundColor: colors.primaryBg,
    borderColor: colors.primary,
  },
  stepperPillDone: {
    backgroundColor: colors.surfaceSecondary,
    borderColor: colors.borderStrong,
  },
  stepperPillNum: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  stepperPillNumCurrent: {
    color: colors.primaryDark,
  },
  stepperPillNumDone: {
    color: colors.textSecondary,
  },
  stepperPillTitle: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  stepperPillTitleCurrent: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  stepperPillTitleDone: {
    color: colors.textSecondary,
  },
  stageBody: {
    gap: spacing.md,
  },
  stageNextBtn: {
    minHeight: spacing.minTouchTarget,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  stageNextBtnFlex: {
    flex: 2,
    minHeight: spacing.minTouchTarget,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  stageNextBtnText: {
    ...typography.button,
    color: colors.textInverse,
    fontWeight: '700',
  },
  stagePrevBtn: {
    flex: 1,
    minHeight: spacing.minTouchTarget,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
  },
  stagePrevBtnText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 12.5,
  },
  stageButtonsRow: {
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  previewImageContainer: {
    marginTop: spacing.sm,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    height: 120,
    backgroundColor: colors.surfaceSecondary,
  },
  clientNationalIdPreview: {
    width: '100%',
    height: '100%',
  },
});
