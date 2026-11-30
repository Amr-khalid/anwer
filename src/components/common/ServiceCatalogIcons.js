// Bespoke Luxury Dual-Tone Gradient SVG Icons for Service Catalog
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Theme-Synced

import React, { useId } from 'react';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Path,
  Circle,
  Rect,
  G,
} from 'react-native-svg';
import { useTheme } from '../../context/ThemeContext';
import { colors as defaultColors } from '../../theme/colors';

/**
 * 1. Roadside Emergencies (خدمات الطوارئ على الطريق)
 * Dimensional front vehicle silhouette + jewel headlights + dispatch bolt accent
 */
export const RoadsideEmergencyIcon = ({ size = 34 }) => {
  const { colors: themeColors, isDark } = useTheme();
  const c = themeColors || defaultColors;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const modeKey = isDark ? 'dark' : 'light';
  const bodyGradId = `svcRoadside-${modeKey}-${uid}`;
  const glassGradId = `svcRoadGlass-${modeKey}-${uid}`;

  const shineColor = isDark ? c.textPrimary : c.surface;
  const undercarriageColor = isDark ? c.background : c.primaryDark;
  const coreLightColor = isDark ? c.primaryBg : c.primaryLight;

  return (
    <Svg key={modeKey} width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Defs>
        <LinearGradient id={bodyGradId} x1="6" y1="10" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor={c.primaryLight} />
          <Stop offset="55%" stopColor={c.primary} />
          <Stop offset="100%" stopColor={c.primaryDark} />
        </LinearGradient>
        <LinearGradient id={glassGradId} x1="12" y1="12" x2="34" y2="24" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor={c.primaryLight} stopOpacity={isDark ? '0.62' : '0.45'} />
          <Stop offset="100%" stopColor={c.primaryDark} stopOpacity={isDark ? '0.35' : '0.18'} />
        </LinearGradient>
      </Defs>

      {/* Wheel Foundations */}
      <Rect x="7.5" y="32" width="6.5" height="8" rx="2.5" fill={undercarriageColor} />
      <Rect x="34" y="32" width="6.5" height="8" rx="2.5" fill={undercarriageColor} />

      {/* Outer Vehicle Body */}
      <Path
        d="M9.5 22.5L13.2 13.5C14.1 11.4 16.1 10 18.4 10H29.6C31.9 10 33.9 11.4 34.8 13.5L38.5 22.5C40.5 23.4 42 25.4 42 27.8V33.5C42 35.2 40.6 36.5 39 36.5H9C7.4 36.5 6 35.2 6 33.5V27.8C6 25.4 7.5 23.4 9.5 22.5Z"
        fill={`url(#${bodyGradId})`}
      />

      {/* Windshield Glass Facet */}
      <Path
        d="M15.6 13.8C16.1 12.7 17.2 12 18.4 12H29.6C30.8 12 31.9 12.7 32.4 13.8L35.4 21.2H12.6L15.6 13.8Z"
        fill={shineColor}
        fillOpacity={isDark ? '0.92' : '0.88'}
      />
      <Path
        d="M15.6 13.8C16.1 12.7 17.2 12 18.4 12H29.6C30.8 12 31.9 12.7 32.4 13.8L35.4 21.2H12.6L15.6 13.8Z"
        fill={`url(#${glassGradId})`}
      />

      {/* Side Mirrors */}
      <Rect x="4.5" y="19.5" width="4.5" height="3" rx="1.5" fill={c.primaryDark} />
      <Rect x="39" y="19.5" width="4.5" height="3" rx="1.5" fill={c.primaryDark} />

      {/* Twin Jewel Headlights */}
      <Circle cx="12.5" cy="28" r="2.8" fill={shineColor} />
      <Circle cx="12.5" cy="28" r="1.4" fill={coreLightColor} />
      <Circle cx="35.5" cy="28" r="2.8" fill={shineColor} />
      <Circle cx="35.5" cy="28" r="1.4" fill={coreLightColor} />

      {/* Precision Front Grille */}
      <Rect x="18.5" y="27" width="11" height="4.5" rx="2.25" fill={shineColor} fillOpacity="0.32" />
      <Rect x="20.5" y="28.6" width="7" height="1.3" rx="0.65" fill={shineColor} />

      {/* Priority Dispatch Spark / Beacon Accent */}
      <Circle cx="39" cy="11" r="6.5" fill={c.status.warning} />
      <Path
        d="M39.8 7.5L36.8 11.4H39.1L38.2 14.5L41.2 10.6H38.9L39.8 7.5Z"
        fill={isDark ? c.background : c.textInverse}
      />
    </Svg>
  );
};

/**
 * 2. Home Disaster Control (خدمات السيطرة على طوارئ المنزل)
 * Architectural home frame + protective shield core + control spark
 */
export const HomeDisasterIcon = ({ size = 34 }) => {
  const { colors: themeColors, isDark } = useTheme();
  const c = themeColors || defaultColors;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const modeKey = isDark ? 'dark' : 'light';
  const roofGradId = `svcHomeRoof-${modeKey}-${uid}`;
  const shieldGradId = `svcHomeShield-${modeKey}-${uid}`;

  return (
    <Svg key={modeKey} width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Defs>
        <LinearGradient id={roofGradId} x1="6" y1="6" x2="42" y2="38" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor={c.primaryLight} />
          <Stop offset="60%" stopColor={c.primary} />
          <Stop offset="100%" stopColor={c.primaryDark} />
        </LinearGradient>
        <LinearGradient id={shieldGradId} x1="17" y1="17" x2="31" y2="37" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor={isDark ? c.primaryLight : c.primary} />
          <Stop offset="100%" stopColor={c.primaryDark} />
        </LinearGradient>
      </Defs>

      {/* Architectural Home Facade */}
      <Path
        d="M10 21.5L24 10L38 21.5V37.5C38 39.2 36.7 40.5 35 40.5H13C11.3 40.5 10 39.2 10 37.5V21.5Z"
        fill={c.primary}
        fillOpacity={isDark ? '0.24' : '0.16'}
      />
      <Path
        d="M10 21.5L24 10L38 21.5V37.5C38 39.2 36.7 40.5 35 40.5H13C11.3 40.5 10 39.2 10 37.5V21.5Z"
        stroke={`url(#${roofGradId})`}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Crisp Executive Gable Roof */}
      <Path
        d="M5.5 22.5L22.6 8.4C23.4 7.7 24.6 7.7 25.4 8.4L42.5 22.5"
        stroke={`url(#${roofGradId})`}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Centered Safety Shield Core */}
      <Path
        d="M24 17.5L31.5 20.5V26.2C31.5 30.8 28.3 34.7 24 36.2C19.7 34.7 16.5 30.8 16.5 26.2V20.5L24 17.5Z"
        fill={`url(#${shieldGradId})`}
      />

      {/* Precision Utility Spark Inside Shield */}
      <Path
        d="M24.9 21.8L21.5 26.8H24.1L23.1 31.2L26.7 25.9H24.1L24.9 21.8Z"
        fill={isDark ? c.background : c.textInverse}
      />
    </Svg>
  );
};

/**
 * 3. Physical Assistance (خدمات المساعدة البدنية)
 * 3D isometric heavy freight crate + upward lift arrows
 */
export const PhysicalAssistanceIcon = ({ size = 34 }) => {
  const { colors: themeColors, isDark } = useTheme();
  const c = themeColors || defaultColors;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const modeKey = isDark ? 'dark' : 'light';
  const leftGradId = `svcPhysLeft-${modeKey}-${uid}`;
  const rightGradId = `svcPhysRight-${modeKey}-${uid}`;

  const strapColor = isDark ? c.textPrimary : c.surface;
  const badgeCircleFill = isDark ? c.primary : c.primaryDark;
  const badgeArrowColor = isDark ? c.background : c.textInverse;

  return (
    <Svg key={modeKey} width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Defs>
        <LinearGradient id={leftGradId} x1="8" y1="18" x2="24" y2="41" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor={isDark ? c.primaryLight : c.primary} />
          <Stop offset="100%" stopColor={c.primaryDark} />
        </LinearGradient>
        <LinearGradient id={rightGradId} x1="24" y1="18" x2="40" y2="41" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor={c.primaryLight} stopOpacity={isDark ? '0.52' : '0.48'} />
          <Stop offset="100%" stopColor={c.primary} stopOpacity={isDark ? '0.32' : '0.28'} />
        </LinearGradient>
      </Defs>

      {/* Top Isometric Diamond Lid */}
      <Path
        d="M24 9L39.5 17.2L24 25.4L8.5 17.2L24 9Z"
        fill={c.primaryLight}
        fillOpacity={isDark ? '0.40' : '0.34'}
        stroke={c.primary}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />

      {/* Left Shaded Facet */}
      <Path
        d="M8.5 17.2L24 25.4V41L8.5 32.8V17.2Z"
        fill={`url(#${leftGradId})`}
        stroke={c.primaryDark}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Right Highlighted Facet */}
      <Path
        d="M39.5 17.2L24 25.4V41L39.5 32.8V17.2Z"
        fill={`url(#${rightGradId})`}
        stroke={c.primary}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />

      {/* Precision Cross-Seal Strap Across Lid */}
      <Path
        d="M16.2 13.1L31.8 21.3"
        stroke={strapColor}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Subtle Grip/Strength Emblem on Shaded Face */}
      <Path
        d="M13 27L16.2 24.8L19.4 28.8"
        stroke={isDark ? c.background : c.textInverse}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Top Upward Lift Badge */}
      <G>
        <Circle cx="38" cy="11.5" r="6" fill={badgeCircleFill} />
        <Path
          d="M38 14.5V8.8M35.5 11.2L38 8.5L40.5 11.2"
          stroke={badgeArrowColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  );
};

/**
 * 4. Critical Logistics (خدمات التوصيلات العاجلة)
 * Aerodynamic express parcel + speed lines + urgent priority seal
 */
export const CriticalLogisticsIcon = ({ size = 34 }) => {
  const { colors: themeColors, isDark } = useTheme();
  const c = themeColors || defaultColors;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const modeKey = isDark ? 'dark' : 'light';
  const boxGradId = `svcLogBox-${modeKey}-${uid}`;

  const flapColor = isDark ? c.textPrimary : c.surface;
  const highlightBarColor = isDark ? c.background : c.textInverse;

  return (
    <Svg key={modeKey} width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Defs>
        <LinearGradient id={boxGradId} x1="12" y1="11" x2="42" y2="39" gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor={c.primaryLight} />
          <Stop offset="55%" stopColor={c.primary} />
          <Stop offset="100%" stopColor={c.primaryDark} />
        </LinearGradient>
      </Defs>

      {/* Aerodynamic Speed Streaks */}
      <Path d="M4.5 17H11.5" stroke={c.primary} strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.88" />
      <Path d="M3 23.5H10" stroke={c.primary} strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.65" />
      <Path d="M5.5 30H11" stroke={c.primary} strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.45" />

      {/* Express Parcel Main Body */}
      <Rect
        x="13.5"
        y="12"
        width="27.5"
        height="26"
        rx="6"
        fill={`url(#${boxGradId})`}
      />

      {/* Top Seal Flap Groove */}
      <Path
        d="M23.5 12V20.5L27.25 18.2L31 20.5V12"
        fill={flapColor}
        fillOpacity="0.92"
      />

      {/* Subtle Bottom Specular Highlight Bar */}
      <Rect
        x="18"
        y="30.5"
        width="10"
        height="2.6"
        rx="1.3"
        fill={highlightBarColor}
        fillOpacity={isDark ? '0.65' : '0.72'}
      />

      {/* Urgent Priority Seal (Medical/Critical Dispatch Cross) */}
      <Circle cx="38.5" cy="12" r="6.5" fill={c.status.emergency} />
      <Path
        d="M38.5 9V15M35.5 12H41.5"
        stroke={c.textInverse}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </Svg>
  );
};
