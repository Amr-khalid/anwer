// ==============================================================================
// CENTRAL THEME & COLORS CONTROL CENTER (Single Source of Truth)
// ==============================================================================
// Edit ONLY this file to customize Light Mode, Dark Mode, Map Dark Filter,
// Default Mode, StatusBar appearance, or any UI / Map / Card color variable.
// Governed by AGENTS.md & GEMINI.md - Zero Raw Color Codes in UI Components.

/**
 * Helper to derive safe transparent tints from any hex color (#RRGGBB or #RGB)
 */
function hexToRgba(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string') return hex;
  let cleanHex = hex.replace('#', '');
  if (cleanHex.length === 3) {
    cleanHex = cleanHex.split('').map((c) => c + c).join('');
  }
  if (cleanHex.length !== 6) return hex;
  const num = parseInt(cleanHex, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ==============================================================================
// 1. GLOBAL MODE & BEHAVIOR VARIABLES
// ==============================================================================

// ==============================================================================
// 1. GLOBAL MODE & BEHAVIOR VARIABLES
// ==============================================================================
export const THEME_CONFIG = {
  defaultMode: 'light',
  modes: {
    light: 'light',
    dark: 'dark',
  },
  storageKey: '@khadamat_theme_mode',
  statusBar: {
    light: 'dark',
    dark: 'light',
  },
  transitionDuration: '0.25s',
  mapLightTileFilter:
    'contrast(108%) brightness(102%) saturate(92%)',
  mapDarkTileFilter:
    'invert(94%) hue-rotate(180deg) contrast(120%) brightness(104%) saturate(76%)',
};

// ==============================================================================
// 2. LIGHT MODE — LINKEDIN BLUE
// ==============================================================================
export const LIGHT_THEME_VARS = {
  // Brand Primary
  primary: '#0A66C2',
  primaryDark: '#004182',
  primaryLight: '#378FE9',
  primaryBg: '#E8F3FC',
  primaryBorder: '#C4DDF3',

  // Canvas & Surfaces
  background: '#F3F6F8',
  surface: '#FFFFFF',
  surfaceSecondary: '#EEF3F8',
  surfaceElevated: '#FFFFFF',

  // Typography
  textPrimary: '#191919',
  textSecondary: '#666666',
  textMuted: '#999999',
  textInverse: '#FFFFFF',

  // Borders
  border: '#DDE3E8',
  borderFocus: '#0A66C2',
  borderStrong: '#B8C4CE',

  // Status Colors
  emergency: '#D92D20',
  emergencyDark: '#B42318',
  emergencyBg: '#FEE4E2',
  emergencyBorder: '#FECDCA',

  warning: '#E6A23C',
  warningDark: '#B45309',
  warningBg: '#FEF0C7',
  warningBorder: '#FEDF89',

  success: '#16835D',
  successBg: '#E8F5EF',
  successBorder: '#BDE4D0',

  // Overlays & Shadows
  overlay: 'rgba(25, 25, 25, 0.60)',
  shadow: 'rgba(25, 25, 25, 0.05)',
  shadowDark: 'rgba(25, 25, 25, 0.12)',

  // Interactive Map Colors
  mapBackground: '#E8EDF1',
  mapWater: '#D5E9F5',
  mapWaterBg: '#EAF4FA',
  mapPark: '#DDEEDC',
  mapRoad: '#FFFFFF',
  mapRoadBorder: '#DDE3E8',
  mapBuilding: '#F0F2F4',
  mapPulseOpacity: 0.28,
  mapMarkerShadow: 'rgba(25, 25, 25, 0.16)',
  mapBadgeShadow: 'rgba(25, 25, 25, 0.08)',
  mapCardShadow: 'rgba(25, 25, 25, 0.06)',
  userPinBadge: '#0A66C2',

  // Bento Cards & Category Accents
  cardWarmBg: '#FFF5EF',
  cardWarmBorder: '#FEE4D6',
  cardWarmText: '#C2410C',
  cardCoolBg: '#EAF3FC',
  cardCoolBorder: '#D5E6F6',
  cardAmberBg: '#FEF8EB',
  cardAmberBorder: '#FDECCB',
  cardAmberText: '#B45309',
  cardTerracotta: '#C2542B',
  cardTerracottaBg: '#FDF4F0',
  cardPhotoOverlay: 'rgba(25, 25, 25, 0.42)',
  cardTextOverlay: '#FFFFFF',
  cardTextOverlayMuted: 'rgba(255, 255, 255, 0.88)',
  cardBorderSubtle: 'rgba(25, 25, 25, 0.04)',

  // Hero Banner & Diagonal Split Accents
  heroBtnScheduleBg: 'rgba(255, 255, 255, 0.15)',
  heroBtnScheduleBorder: 'rgba(255, 255, 255, 0.35)',
  heroBadgeBg: 'rgba(255, 255, 255, 0.12)',
  heroBadgeBorder: 'rgba(255, 255, 255, 0.22)',
  heroTextMuted: 'rgba(255, 255, 255, 0.85)',
  diagonalTopBg: '#0A66C2',
  diagonalTopDark: '#004182',
  diagonalDivider: 'rgba(255, 255, 255, 0.35)',
  diagonalPlateWhite: 'rgba(255, 255, 255, 0.18)',
  diagonalPlateBorder: 'rgba(255, 255, 255, 0.28)',
};

// ==============================================================================
// 3. DARK MODE — LINKEDIN DEEP BLUE
// ==============================================================================

// ==============================================================================
// 3. DARK MODE — MIDNIGHT NAVY & LINKEDIN BLUE
// ==============================================================================

// ==============================================================================
// 3. DARK MODE — DEEP MIDNIGHT NAVY & LINKEDIN BLUE
// ==============================================================================
export const DARK_THEME_VARS = {
  // Brand Primary
  primary: '#70B5F9',
  primaryDark: '#378FE9',
  primaryLight: '#A6D5FA',
  primaryBg: 'rgba(112, 181, 249, 0.14)',
  primaryBorder: 'rgba(112, 181, 249, 0.32)',

  // Canvas & Surfaces — Deep Midnight Navy
  background: '#060F1E',
  surface: '#0A1729',
  surfaceSecondary: '#0F1F35',
  surfaceElevated: '#152640',

  // Typography
  textPrimary: '#F1F5FB',
  textSecondary: '#A8B8CC',
  textMuted: '#71839B',
  textInverse: '#FFFFFF',

  // Borders
  border: '#1C2D45',
  borderFocus: '#70B5F9',
  borderStrong: '#2B405B',

  // Status Colors
  emergency: '#F97066',
  emergencyDark: '#FCA5A5',
  emergencyBg: 'rgba(240, 68, 56, 0.16)',
  emergencyBorder: 'rgba(240, 68, 56, 0.34)',

  warning: '#F5B041',
  warningDark: '#F8C471',
  warningBg: 'rgba(245, 176, 65, 0.16)',
  warningBorder: 'rgba(245, 176, 65, 0.34)',

  success: '#3FC99A',
  successBg: 'rgba(63, 201, 154, 0.16)',
  successBorder: 'rgba(63, 201, 154, 0.34)',

  // Overlays & Shadows
  overlay: 'rgba(2, 8, 20, 0.84)',
  shadow: 'rgba(0, 0, 0, 0.36)',
  shadowDark: 'rgba(0, 0, 0, 0.58)',

  // Interactive Map Colors
  mapBackground: '#091525',
  mapWater: '#0D2235',
  mapWaterBg: '#091C2D',
  mapPark: '#0D2521',
  mapRoad: '#20344C',
  mapRoadBorder: '#172940',
  mapBuilding: '#112138',
  mapPulseOpacity: 0.36,
  mapMarkerShadow: 'rgba(0, 0, 0, 0.55)',
  mapBadgeShadow: 'rgba(0, 0, 0, 0.45)',
  mapCardShadow: 'rgba(0, 0, 0, 0.50)',
  userPinBadge: '#70B5F9',

  // Bento Cards & Category Accents
  cardWarmBg: 'rgba(194, 65, 12, 0.16)',
  cardWarmBorder: 'rgba(251, 146, 60, 0.28)',
  cardWarmText: '#FB923C',

  cardCoolBg: 'rgba(55, 143, 233, 0.14)',
  cardCoolBorder: 'rgba(55, 143, 233, 0.28)',

  cardAmberBg: 'rgba(245, 176, 65, 0.16)',
  cardAmberBorder: 'rgba(245, 176, 65, 0.30)',
  cardAmberText: '#FBBF24',

  cardTerracotta: '#EA7A4E',
  cardTerracottaBg: 'rgba(194, 84, 43, 0.16)',

  cardPhotoOverlay: 'rgba(5, 12, 25, 0.58)',
  cardTextOverlay: '#FFFFFF',
  cardTextOverlayMuted: 'rgba(255, 255, 255, 0.88)',
  cardBorderSubtle: 'rgba(255, 255, 255, 0.06)',

  // Hero Banner & Diagonal Split Accents
  heroBtnScheduleBg: 'rgba(255, 255, 255, 0.12)',
  heroBtnScheduleBorder: 'rgba(255, 255, 255, 0.25)',
  heroBadgeBg: 'rgba(255, 255, 255, 0.10)',
  heroBadgeBorder: 'rgba(255, 255, 255, 0.20)',
  heroTextMuted: 'rgba(255, 255, 255, 0.85)',

  diagonalTopBg: '#0A66C2',
  diagonalTopDark: '#003366',
  diagonalDivider: 'rgba(255, 255, 255, 0.28)',
  diagonalPlateWhite: 'rgba(255, 255, 255, 0.15)',
  diagonalPlateBorder: 'rgba(255, 255, 255, 0.24)',
};






// Backwards-compatible & indexed theme map exports
export const PALETTE = LIGHT_THEME_VARS;
export const LIGHT_PALETTE = LIGHT_THEME_VARS;
export const DARK_PALETTE = DARK_THEME_VARS;
export const THEMES = {
  [THEME_CONFIG.modes.light]: LIGHT_THEME_VARS,
  [THEME_CONFIG.modes.dark]: DARK_THEME_VARS,
};

/**
 * Builds the complete reactive token dictionary from the active theme variables.
 */
export function buildColors(palette = LIGHT_THEME_VARS, isDark = false) {
  const base = isDark ? DARK_THEME_VARS : LIGHT_THEME_VARS;
  const v = palette ? { ...base, ...palette } : base;

  const p = v.primary;
  const primaryBg = v.primaryBg || hexToRgba(p, isDark ? 0.14 : 0.06);
  const primaryBorder = v.primaryBorder || hexToRgba(p, isDark ? 0.32 : 0.16);
  const primaryDark = v.primaryDark;
  const primaryLight = v.primaryLight;

  return {
    isDark,
    mode: isDark ? THEME_CONFIG.modes.dark : THEME_CONFIG.modes.light,

    // Brand Primary Palette
    primary: p,
    primaryLight,
    primaryDark,
    primaryBg,
    primaryBorder,

    // Accent Aliases
    accent: p,
    accentHover: primaryDark,
    accentBg: primaryBg,

    // Canvas & Surfaces
    background: v.background,
    surface: v.surface,
    surfaceSubtle: v.surfaceSecondary,
    surfaceSecondary: v.surfaceSecondary,
    surfaceElevated: v.surfaceElevated,
    surfaceClean: v.surface,
    quoteBg: v.background,

    // Typography
    textPrimary: v.textPrimary,
    textSecondary: v.textSecondary,
    textMuted: v.textMuted,
    textInverse: v.textInverse,

    // Borders
    border: v.border,
    borderSubtle: v.cardBorderSubtle || v.border,
    borderFocus: v.borderFocus || p,
    borderStrong: v.borderStrong,

    // Functional Status
    status: {
      emergency: v.emergency,
      emergencyDark: v.emergencyDark,
      emergencyBg: v.emergencyBg,
      emergencyBorder: v.emergencyBorder,
      error: v.emergency,
      errorDark: v.emergencyDark,

      warning: v.warning,
      warningDark: v.warningDark,
      warningBg: v.warningBg,
      warningBorder: v.warningBorder,

      success: v.success,
      successDark: v.successDark || v.success,
      successBg: v.successBg,
      successBorder: v.successBorder,

      info: p,
      infoBg: primaryBg,
      infoBorder: primaryBorder,

      rating: v.warning,
      ratingBg: v.warningBg,
      ratingBorder: v.warningBorder,
    },

    // Overlays & Elevation Shadows
    overlay: v.overlay,
    shadow: v.shadow,
    shadowDark: v.shadowDark,
    shadowPurple: hexToRgba(p, 0.22),

    // Archetypes
    archetype: {
      specialist: p,
      specialistBg: primaryBg,
      specialistBorder: primaryBorder,
      community: v.success,
      communityBg: v.successBg,
      communityBorder: v.successBorder,
    },

    // Map Theme Tokens
    map: {
      background: v.mapBackground,
      water: v.mapWater,
      waterBg: v.mapWaterBg,
      park: v.mapPark,
      road: v.mapRoad,
      roadBorder: v.mapRoadBorder,
      building: v.mapBuilding,
      pulseHalo: hexToRgba(p, v.mapPulseOpacity),
      pulseHaloEnd: hexToRgba(p, 0),
      markerShadow: v.mapMarkerShadow,
      selectedShadow: hexToRgba(p, 0.34),
      badgeShadow: v.mapBadgeShadow,
      pinDark: v.textPrimary,
      pinActive: v.success,
      pinPurple: p,
      pinPurpleBg: primaryBg,
      cardShadow: v.mapCardShadow,
      actionBlue: p,
      tileFilter: isDark
        ? THEME_CONFIG.mapDarkTileFilter
        : THEME_CONFIG.mapLightTileFilter,
      tileColorWash: isDark
        ? hexToRgba(primaryDark, 0.28)
        : hexToRgba(p, 0.08),
      tileBaseWash: 'transparent',
      tileBaseBlend: 'normal',
    },

    // Semantic Aliases
    brandPurple: p,
    brandPurpleDark: primaryDark,
    brandPurpleLight: primaryLight,
    brandPurpleBg: primaryBg,
    brandPurpleBorder: primaryBorder,

    brandBlue: p,
    brandBlueBg: primaryBg,
    brandBlueBorder: primaryBorder,

    onlineGreen: v.success,
    heartMuted: v.textMuted,
    heartActive: v.emergency,

    tagCategoryBg: v.surfaceSecondary,
    tagCategoryText: v.textPrimary,
    tagNeutralBg: v.surfaceSecondary,
    tagNeutralText: v.textSecondary,

    userPinBg: p,
    userPinBadge: v.userPinBadge,
    mapPinBlue: p,
    mapPinBlueBg: primaryBg,
    mapPinBlueBorder: primaryBorder,

    // Bento Cards & Request Accent Tokens
    cardWarmBg: v.cardWarmBg,
    cardWarmBorder: v.cardWarmBorder,
    cardWarmText: v.cardWarmText,
    cardCoolBg: v.cardCoolBg,
    cardCoolBorder: v.cardCoolBorder,
    cardCoolText: p,
    cardAmberBg: v.cardAmberBg,
    cardAmberBorder: v.cardAmberBorder,
    cardAmberText: v.cardAmberText,
    cardTerracotta: v.cardTerracotta,
    cardTerracottaBg: v.cardTerracottaBg,
    cardPhotoOverlay: v.cardPhotoOverlay,
    cardTextOverlay: v.cardTextOverlay,
    cardTextOverlayMuted: v.cardTextOverlayMuted,
    cardBorderSubtle: v.cardBorderSubtle,

    // Hero Promo & Action Banner Tokens
    heroBannerBg: primaryDark,
    heroBtnScheduleBg: v.heroBtnScheduleBg,
    heroBtnScheduleBorder: v.heroBtnScheduleBorder,
    heroBadgeBg: v.heroBadgeBg,
    heroBadgeBorder: v.heroBadgeBorder,
    heroTextMuted: v.heroTextMuted,
    heroOverlayDark: hexToRgba(primaryDark, 0.88),
    heroOverlayLight: hexToRgba(primaryDark, 0.22),

    // Diagonal Split Design Tokens
    diagonalTopBg: v.diagonalTopBg || p,
    diagonalTopDark: v.diagonalTopDark || primaryDark,
    diagonalDivider: v.diagonalDivider,
    diagonalPlateWhite: v.diagonalPlateWhite,
    diagonalPlateBorder: v.diagonalPlateBorder,
    diagonalBottomBg: v.surface,
    diagonalBottomDark: v.surfaceSecondary,

    solidBlack: v.textPrimary,
  };
}

/**
 * Convenience helper to resolve a complete theme token dictionary by mode name.
 */
export function getThemeColors(mode = THEME_CONFIG.defaultMode, customOverrides = null) {
  const isDark = mode === THEME_CONFIG.modes.dark;
  const base = THEMES[mode] || (isDark ? DARK_THEME_VARS : LIGHT_THEME_VARS);
  const palette = customOverrides ? { ...base, ...customOverrides } : base;
  return buildColors(palette, isDark);
}

export const colors = getThemeColors(THEME_CONFIG.defaultMode);
