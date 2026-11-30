// BrandIcons - Powered by Iconscout Unicons Professional Vector Icon System
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Hex Outside Colors Token
// Official Iconscout Library Integration: @iconscout/react-native-unicons

import React from 'react';
import UilWrench from '@iconscout/react-native-unicons/icons/uil-wrench';
import UilCarSideview from '@iconscout/react-native-unicons/icons/uil-car-sideview';
import UilBrushAlt from '@iconscout/react-native-unicons/icons/uil-brush-alt';
import UilHeartMedical from '@iconscout/react-native-unicons/icons/uil-heart-medical';
import UilStore from '@iconscout/react-native-unicons/icons/uil-store';
import UilHome from '@iconscout/react-native-unicons/icons/uil-home';
import UilMapMarker from '@iconscout/react-native-unicons/icons/uil-map-marker';
import UilPlus from '@iconscout/react-native-unicons/icons/uil-plus';
import UilClipboardAlt from '@iconscout/react-native-unicons/icons/uil-clipboard-alt';
import UilUser from '@iconscout/react-native-unicons/icons/uil-user';
import UilSearch from '@iconscout/react-native-unicons/icons/uil-search';
import UilSlidersVAlt from '@iconscout/react-native-unicons/icons/uil-sliders-v-alt';
import UilBell from '@iconscout/react-native-unicons/icons/uil-bell';
import UilClock from '@iconscout/react-native-unicons/icons/uil-clock';
import UilTagAlt from '@iconscout/react-native-unicons/icons/uil-tag-alt';
import UilBoltAlt from '@iconscout/react-native-unicons/icons/uil-bolt-alt';
import UilAngleLeft from '@iconscout/react-native-unicons/icons/uil-angle-left';
import UilAngleRight from '@iconscout/react-native-unicons/icons/uil-angle-right';
import UilCheckCircle from '@iconscout/react-native-unicons/icons/uil-check-circle';
import UilEditAlt from '@iconscout/react-native-unicons/icons/uil-edit-alt';
import UilBars from '@iconscout/react-native-unicons/icons/uil-bars';
import UilMapPin from '@iconscout/react-native-unicons/icons/uil-map-pin';
import UilWater from '@iconscout/react-native-unicons/icons/uil-water';
import UilWind from '@iconscout/react-native-unicons/icons/uil-wind';
import UilCircuit from '@iconscout/react-native-unicons/icons/uil-circuit';
import UilApps from '@iconscout/react-native-unicons/icons/uil-apps';
import UilShoppingBag from '@iconscout/react-native-unicons/icons/uil-shopping-bag';
import UilCalendarAlt from '@iconscout/react-native-unicons/icons/uil-calendar-alt';
import UilShieldCheck from '@iconscout/react-native-unicons/icons/uil-shield-check';
import { colors } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

const useDynamicColor = (override, resolver) => {
  const { colors: themeColors } = useTheme();
  const c = themeColors || colors;
  return override || resolver(c);
};

/**
 * 1. Home Maintenance Icon (صيانة منزلية) - Iconscout Wrench
 */
export const HomeMaintenanceIcon = ({ size = 24, color }) => (
  <UilWrench size={size} color={useDynamicColor(color, (c) => c.textPrimary)} />
);

/**
 * 2. Automotive Services Icon (خدمات السيارات) - Iconscout Car Sideview
 */
export const AutomotiveIcon = ({ size = 24, color }) => (
  <UilCarSideview size={size} color={useDynamicColor(color, (c) => c.textPrimary)} />
);

/**
 * 3. Cleaning & Emergency Icon (تنظيف وطوارئ) - Iconscout Brush Alt
 */
export const CleaningEmergencyIcon = ({ size = 24, color }) => (
  <UilBrushAlt size={size} color={useDynamicColor(color, (c) => c.textPrimary)} />
);

/**
 * 4. Volunteering Icon (مراكز التطوع) - Iconscout Heart Medical
 */
export const VolunteeringIcon = ({ size = 24, color }) => (
  <UilHeartMedical size={size} color={useDynamicColor(color, (c) => c.textPrimary)} />
);

/**
 * 5. Marketplace / Offers Radar Icon (سوق العروض) - Iconscout Store
 */
export const MarketplaceIcon = ({ size = 24, color }) => (
  <UilStore size={size} color={useDynamicColor(color, (c) => c.textPrimary)} />
);

/**
 * 6. Bottom Navigation Central Action Icon (إنشاء طلب) - Iconscout Plus
 */
export const NavCreateRequestIcon = ({ size = 22, color }) => (
  <UilPlus size={size} color={useDynamicColor(color, (c) => c.textInverse)} />
);

/**
 * 7. Bottom Navigation Icons - Iconscout Core Suite
 */
export const NavHomeIcon = ({ size = 20, color }) => (
  <UilHome size={size} color={useDynamicColor(color, (c) => c.textSecondary)} />
);

export const NavMapIcon = ({ size = 20, color }) => (
  <UilMapMarker size={size} color={useDynamicColor(color, (c) => c.textSecondary)} />
);

export const NavOrdersIcon = ({ size = 20, color }) => (
  <UilClipboardAlt size={size} color={useDynamicColor(color, (c) => c.textSecondary)} />
);

export const NavAccountIcon = ({ size = 20, color }) => (
  <UilUser size={size} color={useDynamicColor(color, (c) => c.textSecondary)} />
);

/**
 * 8. Search, Filter & Notification Icons - Iconscout Precision Set
 */
export const SearchIcon = ({ size = 18, color }) => (
  <UilSearch size={size} color={useDynamicColor(color, (c) => c.textSecondary)} />
);

export const FilterIcon = ({ size = 18, color }) => (
  <UilSlidersVAlt size={size} color={useDynamicColor(color, (c) => c.textPrimary)} />
);

export const BellIcon = ({ size = 20, color }) => (
  <UilBell size={size} color={useDynamicColor(color, (c) => c.textPrimary)} />
);

/**
 * 9. Bento Cards & Editorial Action Icons
 */
export const ClockIcon = ({ size = 14, color }) => (
  <UilClock size={size} color={useDynamicColor(color, (c) => c.textSecondary)} />
);

export const TagIcon = ({ size = 14, color }) => (
  <UilTagAlt size={size} color={useDynamicColor(color, (c) => c.textSecondary)} />
);

export const BoltIcon = ({ size = 14, color }) => (
  <UilBoltAlt size={size} color={useDynamicColor(color, (c) => c.status.emergency)} />
);

export const ChevronLeftIcon = ({ size = 16, color }) => (
  <UilAngleLeft size={size} color={useDynamicColor(color, (c) => c.primary)} />
);

export const ChevronRightIcon = ({ size = 16, color }) => (
  <UilAngleRight size={size} color={useDynamicColor(color, (c) => c.primary)} />
);

export const CheckCircleIcon = ({ size = 14, color }) => (
  <UilCheckCircle size={size} color={useDynamicColor(color, (c) => c.primary)} />
);

export const EditPenIcon = ({ size = 20, color }) => (
  <UilEditAlt size={size} color={useDynamicColor(color, (c) => c.textInverse)} />
);

export const MenuBarsIcon = ({ size = 18, color }) => (
  <UilBars size={size} color={useDynamicColor(color, (c) => c.textPrimary)} />
);

export const PinIcon = ({ size = 12, color }) => (
  <UilMapPin size={size} color={useDynamicColor(color, (c) => c.textMuted)} />
);

/**
 * 10. Service Grid & Hero Promo Icons
 */
export const PlumbingIcon = ({ size = 26, color }) => (
  <UilWater size={size} color={useDynamicColor(color, (c) => c.primary)} />
);

export const ClimateAcIcon = ({ size = 26, color }) => (
  <UilWind size={size} color={useDynamicColor(color, (c) => c.primary)} />
);

export const ElectricalIcon = ({ size = 26, color }) => (
  <UilBoltAlt size={size} color={useDynamicColor(color, (c) => c.primary)} />
);

export const AppliancesIcon = ({ size = 26, color }) => (
  <UilCircuit size={size} color={useDynamicColor(color, (c) => c.primary)} />
);

export const AppsGridIcon = ({ size = 26, color }) => (
  <UilApps size={size} color={useDynamicColor(color, (c) => c.primary)} />
);

export const ShoppingBagIcon = ({ size = 20, color }) => (
  <UilShoppingBag size={size} color={useDynamicColor(color, (c) => c.textPrimary)} />
);

export const CalendarIcon = ({ size = 16, color }) => (
  <UilCalendarAlt size={size} color={useDynamicColor(color, (c) => c.textInverse)} />
);

export const ShieldCheckIcon = ({ size = 14, color }) => (
  <UilShieldCheck size={size} color={useDynamicColor(color, (c) => c.textInverse)} />
);
