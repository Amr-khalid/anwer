// Centralized 4 Main Service Categories & Sub-Services Catalog
// Governed by AGENTS.md & GEMINI.md - Single Source of Truth across Home, Create Request, and Marketplace

import {
  RoadsideEmergencyIcon,
  HomeDisasterIcon,
  PhysicalAssistanceIcon,
  CriticalLogisticsIcon,
} from '../components/common/ServiceCatalogIcons';

export const SERVICE_CATEGORIES = [
  {
    id: 'roadside_emergencies',
    backendCategory: 'car_repair',
    icon: RoadsideEmergencyIcon,
    labelKey: 'serviceCatalog.roadside_emergencies.title',
    shortLabelKey: 'serviceCatalog.roadside_emergencies.shortTitle',
    subServices: [
      { id: 'battery_jump_start', labelKey: 'serviceCatalog.roadside_emergencies.subs.battery_jump_start' },
      { id: 'emergency_tire_swap', labelKey: 'serviceCatalog.roadside_emergencies.subs.emergency_tire_swap' },
      { id: 'emergency_fuel_run', labelKey: 'serviceCatalog.roadside_emergencies.subs.emergency_fuel_run' },
      { id: 'vehicle_extraction', labelKey: 'serviceCatalog.roadside_emergencies.subs.vehicle_extraction' },
      { id: 'mobile_road_mechanic', labelKey: 'serviceCatalog.roadside_emergencies.subs.mobile_road_mechanic' },
      { id: 'flatbed_towing', labelKey: 'serviceCatalog.roadside_emergencies.subs.flatbed_towing' },
    ],
  },
  {
    id: 'home_disaster_control',
    backendCategory: 'maintenance',
    icon: HomeDisasterIcon,
    labelKey: 'serviceCatalog.home_disaster_control.title',
    shortLabelKey: 'serviceCatalog.home_disaster_control.shortTitle',
    subServices: [
      { id: 'pipe_burst_leak_stop', labelKey: 'serviceCatalog.home_disaster_control.subs.pipe_burst_leak_stop' },
      { id: 'panel_short_circuit', labelKey: 'serviceCatalog.home_disaster_control.subs.panel_short_circuit' },
      { id: 'lpg_gas_cylinder_swap', labelKey: 'serviceCatalog.home_disaster_control.subs.lpg_gas_cylinder_swap' },
    ],
  },
  {
    id: 'physical_assistance',
    backendCategory: 'moving',
    icon: PhysicalAssistanceIcon,
    labelKey: 'serviceCatalog.physical_assistance.title',
    shortLabelKey: 'serviceCatalog.physical_assistance.shortTitle',
    subServices: [
      { id: 'stair_mobility_assist', labelKey: 'serviceCatalog.physical_assistance.subs.stair_mobility_assist' },
      { id: 'heavy_freight_hauling', labelKey: 'serviceCatalog.physical_assistance.subs.heavy_freight_hauling' },
      { id: 'one_hour_muscle_helper', labelKey: 'serviceCatalog.physical_assistance.subs.one_hour_muscle_helper' },
    ],
  },
  {
    id: 'critical_logistics',
    backendCategory: 'delivery',
    icon: CriticalLogisticsIcon,
    labelKey: 'serviceCatalog.critical_logistics.title',
    shortLabelKey: 'serviceCatalog.critical_logistics.shortTitle',
    subServices: [
      { id: 'midnight_pharmacy_run', labelKey: 'serviceCatalog.critical_logistics.subs.midnight_pharmacy_run' },
      { id: 'urgent_key_doc_dispatch', labelKey: 'serviceCatalog.critical_logistics.subs.urgent_key_doc_dispatch' },
    ],
  },
];

const CATEGORY_ALIASES = {
  roadside_emergencies: 'roadside_emergencies',
  car_repair: 'roadside_emergencies',
  car: 'roadside_emergencies',
  roadside: 'roadside_emergencies',
  home_disaster_control: 'home_disaster_control',
  maintenance: 'home_disaster_control',
  home: 'home_disaster_control',
  plumbing: 'home_disaster_control',
  electrical: 'home_disaster_control',
  ac: 'home_disaster_control',
  appliances: 'home_disaster_control',
  cleaning: 'home_disaster_control',
  other: 'home_disaster_control',
  physical_assistance: 'physical_assistance',
  moving: 'physical_assistance',
  physical: 'physical_assistance',
  day_labor: 'physical_assistance',
  critical_logistics: 'critical_logistics',
  delivery: 'critical_logistics',
  shopping: 'critical_logistics',
  health: 'critical_logistics',
  queuing: 'critical_logistics',
  logistics: 'critical_logistics',
};

export function normalizeMainCategory(catId) {
  if (!catId) return 'roadside_emergencies';
  const normalized = String(catId).trim().toLowerCase();
  return CATEGORY_ALIASES[normalized] || 'roadside_emergencies';
}

export function getCategoryEntry(catId) {
  const key = normalizeMainCategory(catId);
  return SERVICE_CATEGORIES.find((c) => c.id === key) || SERVICE_CATEGORIES[0];
}

export function getSubServicesForCategory(catId) {
  return getCategoryEntry(catId).subServices || [];
}

export function matchesRequestCategory(req, catId, subId = '', t = null) {
  if (!req || !catId || catId === 'all') return true;
  const reqCat = normalizeMainCategory(req.category);
  const targetCat = normalizeMainCategory(catId);
  if (reqCat !== targetCat) return false;
  if (!subId) return true;
  if (req.subService && String(req.subService) === String(subId)) return true;

  if (typeof t === 'function') {
    const entry = getCategoryEntry(targetCat);
    const subObj = entry.subServices.find((s) => s.id === subId);
    if (subObj) {
      const subLabel = String(t(subObj.labelKey) || '').trim().toLowerCase();
      const hay = `${req.title || ''} ${req.description || ''}`.toLowerCase();
      if (subLabel && hay.includes(subLabel)) return true;
    }
  }
  return false;
}
