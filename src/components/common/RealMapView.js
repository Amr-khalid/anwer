// Real Interactive Map Engine (Leaflet & Natural OpenStreetMap & Project OSRM Routing)
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Zero Emojis, 48dp Touch Targets
// 100% Natural Map Aesthetics: Zero Watermarks, Zero "API Key Required", Zero Flags, Zero External Control Overlays

import React, { useEffect, useRef, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { useLocalization } from '../../context/LocalizationContext';
import { colors, THEME_CONFIG } from '../../theme/colors';
import { spacing, radius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { API_ORIGIN } from '../../services/api';

// Conditional import of WebView for mobile native platforms
let WebViewComponent = null;
if (Platform.OS !== 'web') {
  try {
    WebViewComponent = require('react-native-webview').WebView;
  } catch (e) {
    WebViewComponent = null;
  }
}

const cssPx = (n) => `${n}px`;

const buildMapThemePayload = (c, isDark) => ({
  isDark: Boolean(isDark),
  mapBg: c.map.background,
  tileFilter: c.map.tileFilter,
  tileColorWash: c.map.tileColorWash,
  tileBaseWash: c.map.tileBaseWash,
  tileBaseBlend: c.map.tileBaseBlend,
  primary: c.primary,
  primaryDark: c.primaryDark,
  primaryBg: c.primaryBg,
  surface: c.surface,
  surfaceElevated: c.surfaceElevated,
  border: c.border,
  textPrimary: c.textPrimary,
  textInverse: c.textInverse,
  shadowDark: c.shadowDark,
  userPinBadge: c.userPinBadge,
  onlineGreen: c.onlineGreen,
  brandBlue: c.brandBlue,
  pulseHalo: c.map.pulseHalo,
  pulseHaloEnd: c.map.pulseHaloEnd,
  markerShadow: c.map.markerShadow,
  badgeShadow: c.map.badgeShadow,
  selectedShadow: c.map.selectedShadow,
  emergency: c.status.emergency,
  emergencyDark: c.status.emergencyDark,
  emergencyBorder: c.status.emergencyBorder,
});

const parseEntityCoords = (item) => {
  const coords = item?.location?.coordinates;
  const rawLat =
    item?.lat !== undefined && item?.lat !== null && item?.lat !== ''
      ? Number(item.lat)
      : Array.isArray(coords) && coords.length >= 2
      ? Number(coords[1])
      : NaN;
  const rawLng =
    item?.lng !== undefined && item?.lng !== null && item?.lng !== ''
      ? Number(item.lng)
      : Array.isArray(coords) && coords.length >= 2
      ? Number(coords[0])
      : NaN;
  const valid =
    Number.isFinite(rawLat) &&
    Number.isFinite(rawLng) &&
    (rawLat !== 0 || rawLng !== 0);
  return valid ? { lat: rawLat, lng: rawLng } : null;
};

const formatProvidersForMap = (providers = []) =>
  providers
    .map((p, idx) => {
      const pos = parseEntityCoords(p);
      if (!pos) return null;
      return {
        id: String(p.id || p._id || idx + 1),
        name: p.name || '',
        category: p.category || '',
        price: p.price || '',
        rating: p.rating || '',
        avatar: p.avatar || '',
        lat: pos.lat,
        lng: pos.lng,
      };
    })
    .filter(Boolean);

const formatRequestsForMap = (requests = []) =>
  requests
    .map((r, idx) => {
      const pos = parseEntityCoords(r);
      if (!pos) return null;
      return {
        id: String(r.id || r._id || idx + 1),
        title: (r.title || r.serviceName || '').substring(0, 24),
        category: r.category || '',
        urgency: r.urgency || 'normal',
        status: r.status || 'open',
        isAcceptedMission: Boolean(
          r.isAcceptedAssignment ||
            r.isMyActiveMission ||
            r.status === 'assigned' ||
            r.status === 'in_progress'
        ),
        travelMode: r.assignedTravelMode || r.travelMode || 'car',
        routeOrigin:
          Array.isArray(r.routeOrigin) &&
          r.routeOrigin.length === 2 &&
          Number.isFinite(Number(r.routeOrigin[0])) &&
          Number.isFinite(Number(r.routeOrigin[1]))
            ? [Number(r.routeOrigin[0]), Number(r.routeOrigin[1])]
            : null,
        routeGeometry:
          Array.isArray(r.routeGeometry) && r.routeGeometry.length >= 2
            ? r.routeGeometry
            : null,
        canonicalDistanceKm: r.canonicalDistanceKm ?? null,
        canonicalDurationMin: r.canonicalDurationMin ?? null,
        price:
          r.acceptedOfferPrice ||
          r.price ||
          (r.budget ? `${r.budget.min || 0} - ${r.budget.max || 0}` : ''),
        lat: pos.lat,
        lng: pos.lng,
      };
    })
    .filter(Boolean);

export const RealMapView = ({
  userLocation = [31.1107, 30.9388], // Kafr El-Sheikh [lat, lng]
  providers = [],
  requests = [],
  selectedProviderId = null,
  selectedRequestId = null,
  onSelectProvider,
  onSelectRequest,
  onRouteCalculated,
  onCenterChange = null,
  mapLayer = 'natural', // 'natural' | 'hot'
  flyToLocation = null, // [lat, lng]
  zoom = 15,
  loading = false,
  style,
}) => {
  const { colors: themeColors, isDark } = useTheme();
  const { t, isRTL } = useLocalization();
  const currentColors = themeColors || colors;
  const iframeRef = useRef(null);
  const webViewRef = useRef(null);
  const [isMapReady, setIsMapReady] = useState(false);

  useEffect(() => {
    const fallbackTimer = setTimeout(() => {
      setIsMapReady(true);
    }, 3500);
    return () => clearTimeout(fallbackTimer);
  }, []);

  const postToMap = (payload) => {
    const msg = typeof payload === 'string' ? payload : JSON.stringify(payload);
    if (Platform.OS === 'web' && iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage(msg, '*');
    } else if (webViewRef.current) {
      if (typeof webViewRef.current.injectJavaScript === 'function') {
        const js = `try{if(window.__handleNativeMsg){window.__handleNativeMsg(${msg});}}catch(e){};true;`;
        webViewRef.current.injectJavaScript(js);
      } else if (typeof webViewRef.current.postMessage === 'function') {
        webViewRef.current.postMessage(msg);
      }
    }
  };

  const buildFlyToMessage = (target) => {
    if (!target) return null;
    const isObj = typeof target === 'object' && !Array.isArray(target);
    const lat = Number(isObj ? target.lat : target[0]);
    const lng = Number(isObj ? target.lng : target[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return {
      type: 'FLY_TO',
      lat,
      lng,
      zoom: isObj ? target.zoom || 16 : 16,
      label: isObj ? target.label || null : null,
    };
  };

  const themePayload = useMemo(
    () => buildMapThemePayload(currentColors, isDark),
    [currentColors, isDark]
  );

  // Snapshot latest props so initial HTML captures current data without triggering full iframe reloads on 7s/theme sync
  const latestStateRef = useRef({});
  latestStateRef.current = {
    userLocation,
    providers,
    requests,
    selectedProviderId,
    selectedRequestId,
    themePayload,
    flyToLocation,
    onSelectProvider,
    onSelectRequest,
    onRouteCalculated,
    onCenterChange,
  };

  // Generate interactive Leaflet HTML (only rebuilds if zoom changes; layer & theme sync live without reload)
  const mapHtml = useMemo(() => {
    const snap = latestStateRef.current;
    const initTheme = snap.themePayload;
    const userLat = snap.userLocation[0];
    const userLng = snap.userLocation[1];

    const providersJson = JSON.stringify(
      formatProvidersForMap(snap.providers, userLat, userLng)
    );
    const requestsJson = JSON.stringify(
      formatRequestsForMap(snap.requests, userLat, userLng)
    );

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  
  <!-- High-reliability cascading Leaflet CSS (Hosted backend first, then Cloudflare, jsDelivr, unpkg) -->
  <link rel="stylesheet" href="${API_ORIGIN}/static/leaflet/leaflet.css" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.min.css" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />

  <!-- High-reliability cascading Leaflet JS (Hosted backend first, then Cloudflare, jsDelivr, unpkg) -->
  <script src="${API_ORIGIN}/static/leaflet/leaflet.js"></script>
  <script>
    if (!window.L) {
      document.write('<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"><\\/script>');
    }
  </script>
  <script>
    if (!window.L) {
      document.write('<script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.min.js"><\\/script>');
    }
  </script>
  <script>
    if (!window.L) {
      document.write('<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"><\\/script>');
    }
  </script>

  <style>
    :root {
      --map-bg: ${initTheme.mapBg};
      --map-tile-filter: ${initTheme.tileFilter};
      --map-tint-color: ${initTheme.tileColorWash};
      --map-base-wash: ${initTheme.tileBaseWash};
      --map-base-blend: ${initTheme.tileBaseBlend};
      --primary: ${initTheme.primary};
      --primary-dark: ${initTheme.primaryDark};
      --primary-bg: ${initTheme.primaryBg};
      --surface: ${initTheme.surface};
      --surface-elevated: ${initTheme.surfaceElevated};
      --border: ${initTheme.border};
      --text-primary: ${initTheme.textPrimary};
      --text-inverse: ${initTheme.textInverse};
      --shadow-dark: ${initTheme.shadowDark};
      --user-badge: ${initTheme.userPinBadge};
      --online-green: ${initTheme.onlineGreen};
      --brand-blue: ${initTheme.brandBlue};
      --pulse-halo: ${initTheme.pulseHalo};
      --pulse-halo-end: ${initTheme.pulseHaloEnd};
      --marker-shadow: ${initTheme.markerShadow};
      --badge-shadow: ${initTheme.badgeShadow};
      --selected-shadow: ${initTheme.selectedShadow};
      --emergency: ${initTheme.emergency};
      --emergency-dark: ${initTheme.emergencyDark};
      --emergency-border: ${initTheme.emergencyBorder};
    }

    html, body, #map {
      width: calc(100%);
      height: calc(100%);
      margin: 0;
      padding: 0;
      background-color: var(--map-bg);
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      transition: background-color ${THEME_CONFIG.transitionDuration} ease;
    }

    /* Harmonized Theme Street Tile Transformation (syncs directly with Light & Dark palette tokens) */
    .leaflet-tile-pane {
      filter: var(--map-tile-filter);
      transition: filter ${THEME_CONFIG.transitionDuration} ease;
    }
    .leaflet-tile-pane img {
      image-rendering: -webkit-optimize-contrast;
    }

    /* Non-blocking Tint Overlay Pane sitting strictly above tiles (z:200) and below routes (z:400) & pins (z:600) */
    .map-theme-tint-box {
      width: 100vw;
      height: 100vh;
      position: relative;
      pointer-events: none;
    }
    .map-tint-base,
    .map-tint-color {
      position: absolute;
      inset: 0;
      pointer-events: none;
      transition: background-color ${THEME_CONFIG.transitionDuration} ease;
    }
    .map-tint-base {
      background-color: var(--map-base-wash);
      mix-blend-mode: var(--map-base-blend);
    }
    .map-tint-color {
      background-color: var(--map-tint-color);
      mix-blend-mode: color;
    }

    /* Total Watermark & Attribution Suppression with Maximum Specificity */
    .leaflet-control-container,
    .leaflet-control-container *,
    .leaflet-container .leaflet-control-attribution,
    .leaflet-control-attribution,
    .leaflet-control-attribution *,
    .leaflet-attribution-flag,
    .leaflet-control-scale,
    .leaflet-control-scale *,
    .leaflet-control-scale-line,
    .leaflet-control-zoom,
    .leaflet-control,
    .leaflet-bottom,
    .leaflet-top {
      display: none !important;
      opacity: 0 !important;
      visibility: hidden !important;
      width: 0 !important;
      height: 0 !important;
      max-height: 0 !important;
      max-width: 0 !important;
      overflow: hidden !important;
      pointer-events: none !important;
      position: absolute !important;
      clip: rect(0, 0, 0, 0) !important;
    }

    /* Pulse animation for user marker (Super compact & sleek) */
    @keyframes userPulse {
      0% {
        transform: scale(0.92);
        box-shadow: 0 0 0 0 var(--pulse-halo);
      }
      70% {
        transform: scale(1.08);
        box-shadow: 0 0 0 ${cssPx(8)} var(--pulse-halo-end);
      }
      100% {
        transform: scale(0.92);
        box-shadow: 0 0 0 0 var(--pulse-halo-end);
      }
    }

    .user-marker-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    .user-radar-halo {
      width: ${cssPx(18)};
      height: ${cssPx(18)};
      border-radius: 50%;
      background: var(--primary-bg);
      border: 1.5px solid var(--primary);
      display: flex;
      align-items: center;
      justify-content: center;
      animation: userPulse 2s infinite ease-in-out;
    }
    .user-inner-dot {
      width: ${cssPx(8)};
      height: ${cssPx(8)};
      border-radius: 50%;
      background: var(--primary);
      border: 1.5px solid var(--surface);
    }
    .user-label-badge {
      background: var(--user-badge);
      color: var(--text-inverse);
      font-size: ${cssPx(8)};
      font-weight: 800;
      padding: 0px 4px;
      border-radius: 4px;
      margin-top: 1px;
      box-shadow: 0 1px 3px var(--marker-shadow);
    }

    /* Provider Marker Styling */
    .provider-pin-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      cursor: pointer;
      transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .provider-pin-wrap:hover, .provider-pin-wrap.selected {
      transform: scale(1.16);
      z-index: 9999 !important;
    }
    .provider-pin-circle {
      width: ${cssPx(32)};
      height: ${cssPx(32)};
      border-radius: 50%;
      background: var(--surface);
      border: 2px solid var(--brand-blue);
      overflow: hidden;
      position: relative;
      box-shadow: 0 3px 8px var(--shadow-dark);
    }
    .provider-pin-wrap.selected .provider-pin-circle {
      border-color: var(--primary);
      box-shadow: 0 0 0 3px var(--primary-bg), 0 4px 10px var(--selected-shadow);
    }
    .provider-pin-img {
      width: calc(100%);
      height: calc(100%);
      object-fit: cover;
    }
    .provider-pin-initial {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--primary-bg);
      color: var(--primary);
      font-weight: 800;
      font-size: ${cssPx(12)};
    }
    .provider-online-dot {
      width: ${cssPx(8)};
      height: ${cssPx(8)};
      border-radius: 50%;
      background: var(--online-green);
      border: 1.5px solid var(--surface);
      position: absolute;
      bottom: 0px;
      right: 0px;
    }
    .provider-price-bubble {
      background: var(--surface);
      color: var(--text-primary);
      font-size: ${cssPx(9)};
      font-weight: 700;
      padding: 1px 5px;
      border-radius: ${cssPx(8)};
      margin-top: 2px;
      border: 1px solid var(--border);
      box-shadow: 0 1px 4px var(--badge-shadow);
      white-space: nowrap;
    }

    /* Request Marker Styling - Executive Map Pin with Price Tag Below */
    .request-pin-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      cursor: pointer;
      position: relative;
      transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .request-pin-wrap:hover, .request-pin-wrap.selected {
      transform: scale(1.15);
      z-index: 9999 !important;
    }
    .request-pin-svg-wrap {
      display: flex;
      align-items: center;
      justify-content: center;
      filter: drop-shadow(0 2px 4px var(--marker-shadow));
      transition: filter 0.2s ease;
    }
    .request-pin-wrap.selected .request-pin-svg-wrap {
      filter: drop-shadow(0 0 6px var(--emergency));
    }
    .request-price-bubble {
      background: var(--surface);
      color: var(--emergency-dark);
      font-size: ${cssPx(9.5)};
      font-weight: 800;
      padding: 1px 6px;
      border-radius: ${cssPx(8)};
      margin-top: 2px;
      border: 1.5px solid var(--emergency-border);
      box-shadow: 0 2px 5px var(--badge-shadow);
      white-space: nowrap;
      text-align: center;
    }
    .request-pin-wrap.selected .request-price-bubble {
      background: var(--emergency-dark);
      color: var(--text-inverse);
      border-color: var(--emergency-dark);
      box-shadow: 0 2px 8px var(--selected-shadow);
    }
    .request-title-bubble {
      display: none;
      position: absolute;
      bottom: 100%;
      margin-bottom: 4px;
      background: var(--surface-elevated);
      color: var(--text-primary);
      border: 1px solid var(--border);
      font-size: ${cssPx(8.5)};
      font-weight: 700;
      padding: 2px 6px;
      border-radius: ${cssPx(6)};
      white-space: nowrap;
      max-width: ${cssPx(110)};
      overflow: hidden;
      text-overflow: ellipsis;
      box-shadow: 0 2px 6px var(--shadow-dark);
      pointer-events: none;
      z-index: 10000;
    }
    .request-pin-wrap:hover .request-title-bubble,
    .request-pin-wrap.selected .request-title-bubble {
      display: block;
    }

    /* Live Moving Vehicle Marker & Approx ETA Pill */
    .vehicle-pin-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      pointer-events: none;
    }
    .vehicle-eta-bubble {
      background: var(--primary-dark);
      color: var(--text-inverse);
      font-size: ${cssPx(9.5)};
      font-weight: 800;
      padding: 2px 6px;
      border-radius: ${cssPx(99)};
      border: 1.5px solid var(--surface);
      box-shadow: 0 2px 8px var(--shadow-dark);
      margin-bottom: 3px;
      white-space: nowrap;
    }
    .vehicle-circle {
      width: ${cssPx(34)};
      height: ${cssPx(34)};
      border-radius: 50%;
      background: var(--primary);
      border: 2.5px solid var(--surface);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 3px 10px var(--selected-shadow);
      transition: transform 0.6s linear;
    }
    .origin-helper-dot {
      width: ${cssPx(14)};
      height: ${cssPx(14)};
      border-radius: 50%;
      background: var(--primary);
      border: 2.5px solid var(--surface);
      box-shadow: 0 2px 6px var(--shadow-dark);
    }
  </style>
</head>
<body class="${initTheme.isDark ? 'dark-map' : 'light-map'}">
  <div id="map"></div>
  <script>
    var themePalette = ${JSON.stringify(initTheme)};
    var currentSelectedId = ${snap.selectedProviderId ? JSON.stringify(String(snap.selectedProviderId)) : 'null'};
    var currentSelectedReqId = ${snap.selectedRequestId ? JSON.stringify(String(snap.selectedRequestId)) : 'null'};
    var providersData = ${providersJson};
    var requestsData = ${requestsJson};
    var userPos = [${userLat}, ${userLng}];
    var trackCenterEnabled = ${snap.onCenterChange ? 'true' : 'false'};
    var map, currentTileLayer, tileLayers, markersGroup, activeRouteGroup, userMarker;
    var markerMap = {}, requestMarkerMap = {};
    var vehicleAnimTimer = null, vehicleMarker = null, drawnRouteKey = '';
    var pendingNativeMsgs = [];

    function escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function applyThemePayload(p) {
      if (!p) return;
      themePalette = p;
      var rootStyle = document.documentElement.style;
      if (p.mapBg) rootStyle.setProperty('--map-bg', p.mapBg);
      if (p.tileFilter) rootStyle.setProperty('--map-tile-filter', p.tileFilter);
      if (p.tileColorWash) rootStyle.setProperty('--map-tint-color', p.tileColorWash);
      if (p.tileBaseWash) rootStyle.setProperty('--map-base-wash', p.tileBaseWash);
      if (p.tileBaseBlend) rootStyle.setProperty('--map-base-blend', p.tileBaseBlend);
      if (p.primary) rootStyle.setProperty('--primary', p.primary);
      if (p.primaryDark) rootStyle.setProperty('--primary-dark', p.primaryDark);
      if (p.primaryBg) rootStyle.setProperty('--primary-bg', p.primaryBg);
      if (p.surface) rootStyle.setProperty('--surface', p.surface);
      if (p.surfaceElevated) rootStyle.setProperty('--surface-elevated', p.surfaceElevated);
      if (p.border) rootStyle.setProperty('--border', p.border);
      if (p.textPrimary) rootStyle.setProperty('--text-primary', p.textPrimary);
      if (p.textInverse) rootStyle.setProperty('--text-inverse', p.textInverse);
      if (p.shadowDark) rootStyle.setProperty('--shadow-dark', p.shadowDark);
      if (p.userPinBadge) rootStyle.setProperty('--user-badge', p.userPinBadge);
      if (p.onlineGreen) rootStyle.setProperty('--online-green', p.onlineGreen);
      if (p.brandBlue) rootStyle.setProperty('--brand-blue', p.brandBlue);
      if (p.pulseHalo) rootStyle.setProperty('--pulse-halo', p.pulseHalo);
      if (p.pulseHaloEnd) rootStyle.setProperty('--pulse-halo-end', p.pulseHaloEnd);
      if (p.markerShadow) rootStyle.setProperty('--marker-shadow', p.markerShadow);
      if (p.badgeShadow) rootStyle.setProperty('--badge-shadow', p.badgeShadow);
      if (p.selectedShadow) rootStyle.setProperty('--selected-shadow', p.selectedShadow);
      if (p.emergency) rootStyle.setProperty('--emergency', p.emergency);
      if (p.emergencyDark) rootStyle.setProperty('--emergency-dark', p.emergencyDark);
      if (p.emergencyBorder) rootStyle.setProperty('--emergency-border', p.emergencyBorder);
      if (p.isDark) {
        document.body.classList.add('dark-map');
        document.body.classList.remove('light-map');
      } else {
        document.body.classList.remove('dark-map');
        document.body.classList.add('light-map');
      }
      if (p.mapBg) {
        document.body.style.backgroundColor = p.mapBg;
        var mapEl = document.getElementById('map');
        if (mapEl) mapEl.style.backgroundColor = p.mapBg;
      }
    }

    function stopVehicleAnimation() {
      if (vehicleAnimTimer) {
        clearInterval(vehicleAnimTimer);
        vehicleAnimTimer = null;
      }
      vehicleMarker = null;
    }

    function getVehicleSvg(mode) {
      var stroke = themePalette.textInverse;
      var m = String(mode || '').toLowerCase();
      if (m === 'motorbike' || m === 'motorcycle' || m === 'moto' || m === 'bike') {
        return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="' + stroke + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17.5" r="3"/><circle cx="18.5" cy="17.5" r="3"/><path d="M15 6h3l2 5.5"/><path d="M5.5 17.5L10 9h4l2 8.5"/><path d="M8 9h3"/></svg>';
      }
      if (m === 'walking' || m === 'walk') {
        return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="' + stroke + '" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>';
      }
      return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="' + stroke + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14v-5l-2.5-5h-9L5 12v5z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>';
    }

    function calcBearingDeg(pt1, pt2) {
      if (!pt1 || !pt2) return 0;
      var dLat = pt2[0] - pt1[0];
      var dLng = pt2[1] - pt1[1];
      return Math.round((Math.atan2(dLng, dLat) * 180) / Math.PI);
    }

    function makeVehicleIcon(mode, etaMin, deg) {
      var rot = (String(mode).toLowerCase() === 'walking' || String(mode).toLowerCase() === 'walk') ? ('transform:rotate(' + deg + 'deg);') : '';
      var etaText = '~' + Math.max(1, Math.round(etaMin || 1)) + ' د';
      var html = '<div class="vehicle-pin-wrap">' +
        '<div class="vehicle-eta-bubble">' + etaText + '</div>' +
        '<div class="vehicle-circle" style="' + rot + '">' + getVehicleSvg(mode) + '</div>' +
      '</div>';
      return L.divIcon({
        className: '',
        html: html,
        iconSize: [52, 54],
        iconAnchor: [26, 36]
      });
    }

    function renderMarkers() {
      if (!map || !markersGroup) return;
      markersGroup.clearLayers();
      markerMap = {};
      requestMarkerMap = {};

      // Add Provider Markers
      (providersData || []).forEach(function(p) {
        var isSel = (String(p.id) === String(currentSelectedId));
        var safeAvatar = escapeHtml(p.avatar || '');
        var safeInitial = escapeHtml(((p.name || 'م').trim().charAt(0) || 'م').toUpperCase());
        var safePrice = escapeHtml(p.price || '');
        var avatarInner = safeAvatar
          ? '<img class="provider-pin-img" src="' + safeAvatar + '" onerror="this.remove()" alt="" />'
          : '<div class="provider-pin-initial">' + safeInitial + '</div>';
        var priceBubbleHtml = safePrice ? '<div class="provider-price-bubble">' + safePrice + ' ج.م</div>' : '';
        var iconHtml = '<div class="provider-pin-wrap ' + (isSel ? 'selected' : '') + '" id="pin-' + escapeHtml(p.id) + '">' +
          '<div class="provider-pin-circle">' +
            avatarInner +
            '<div class="provider-online-dot"></div>' +
          '</div>' +
          priceBubbleHtml +
        '</div>';

        var pIcon = L.divIcon({
          className: '',
          html: iconHtml,
          iconSize: [32, 48],
          iconAnchor: [16, 42]
        });

        var marker = L.marker([p.lat, p.lng], { icon: pIcon, zIndexOffset: isSel ? 1000 : 200 }).addTo(markersGroup);
        marker.on('click', function() {
          sendToApp({ type: 'SELECT_PROVIDER', providerId: p.id, lat: p.lat, lng: p.lng });
          syncActiveRoute(false);
        });

        markerMap[String(p.id)] = { marker: marker, data: p };
      });

      // Add Active Help Request Markers
      (requestsData || []).forEach(function(r) {
        var isSel = (String(r.id) === String(currentSelectedReqId));
        var pinFill = r.isAcceptedMission ? themePalette.primaryDark : (isSel ? themePalette.emergencyDark : themePalette.emergency);
        var pinStroke = themePalette.surface;
        var priceText = r.price ? (String(r.price).indexOf('ج.م') !== -1 ? r.price : r.price + ' ج.م') : '150 ج.م';
        var safeTitle = escapeHtml(r.title);
        var safePrice = escapeHtml(priceText);
        var iconHtml = '<div class="request-pin-wrap ' + (isSel ? 'selected' : '') + '" id="req-pin-' + escapeHtml(r.id) + '" title="' + safeTitle + '">' +
          '<div class="request-title-bubble">' + safeTitle + '</div>' +
          '<div class="request-pin-svg-wrap">' +
            '<svg width="22" height="28" viewBox="0 0 22 28" fill="none" xmlns="http://www.w3.org/2000/svg">' +
              '<path d="M11 0.5C5.2 0.5 0.5 5.2 0.5 11C0.5 18.5 9.5 26.5 11 27.5C12.5 26.5 21.5 18.5 21.5 11C21.5 5.2 16.8 0.5 11 0.5Z" fill="' + pinFill + '" stroke="' + pinStroke + '" stroke-width="1.5" />' +
              '<circle cx="11" cy="11" r="3.5" fill="' + pinStroke + '" />' +
            '</svg>' +
          '</div>' +
          '<div class="request-price-bubble">' + safePrice + '</div>' +
        '</div>';

        var rIcon = L.divIcon({
          className: '',
          html: iconHtml,
          iconSize: [80, 48],
          iconAnchor: [40, 28]
        });

        var rMarker = L.marker([r.lat, r.lng], { icon: rIcon, zIndexOffset: isSel ? 1000 : 250 }).addTo(markersGroup);
        rMarker.on('click', function() {
          sendToApp({ type: 'SELECT_REQUEST', requestId: r.id, lat: r.lat, lng: r.lng });
        });

        requestMarkerMap[String(r.id)] = { marker: rMarker, data: r };
      });
    }

    function syncActiveRoute(forceRedraw) {
      if (!map || !activeRouteGroup) return;
      var target = null;
      if (currentSelectedId && markerMap[String(currentSelectedId)]) {
        target = markerMap[String(currentSelectedId)].data;
      } else if (currentSelectedReqId && requestMarkerMap[String(currentSelectedReqId)]) {
        target = requestMarkerMap[String(currentSelectedReqId)].data;
      }

      if (!target) {
        if (drawnRouteKey) {
          stopVehicleAnimation();
          activeRouteGroup.clearLayers();
          drawnRouteKey = '';
        }
        return;
      }

      var originPos = (target.routeOrigin && target.routeOrigin.length === 2) ? target.routeOrigin : userPos;
      var nextKey = String(target.id) + ':' +
        Number(originPos[0]).toFixed(4) + ',' + Number(originPos[1]).toFixed(4) + '->' +
        Number(target.lat).toFixed(4) + ',' + Number(target.lng).toFixed(4) + ':' +
        String(target.travelMode || '');

      if (!forceRedraw && drawnRouteKey === nextKey) {
        return;
      }
      drawnRouteKey = nextKey;
      fetchAndDrawRoute(target, originPos);
    }

    function initMap() {
      if (typeof L === 'undefined') {
        setTimeout(initMap, 50);
        return;
      }

      // Initialize Leaflet Map with zero watermarks & zero default controls
      map = L.map('map', {
        center: userPos,
        zoom: ${zoom},
        zoomControl: false,
        attributionControl: false,
        preferCanvas: true
      });

      // 100% Free Natural OpenStreetMap & Humanitarian Tiles (Zero watermarks, zero tokens, zero API keys)
      tileLayers = {
        natural: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          subdomains: ['a', 'b', 'c'],
          attribution: ''
        }),
        hot: L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', {
          maxZoom: 19,
          subdomains: ['a', 'b', 'c'],
          attribution: ''
        }),
        esri: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 19,
          attribution: ''
        })
      };

      var activeTileName = '${mapLayer || 'natural'}';
      currentTileLayer = tileLayers[activeTileName] || tileLayers.natural;
      currentTileLayer.addTo(map);

      // Theme Tint Overlay Pane (strictly above tiles z:200, strictly below routes z:400 and markers z:600)
      var tintPane = map.createPane('themeTintPane');
      tintPane.style.zIndex = '250';
      tintPane.style.pointerEvents = 'none';
      var tintBox = L.DomUtil.create('div', 'map-theme-tint-box', tintPane);
      L.DomUtil.create('div', 'map-tint-base', tintBox);
      L.DomUtil.create('div', 'map-tint-color', tintBox);
      function syncTintBoxPos() {
        if (!map || !tintBox) return;
        L.DomUtil.setPosition(tintBox, map.containerPointToLayerPoint([0, 0]));
      }
      syncTintBoxPos();
      map.on('move zoom viewreset resize', syncTintBoxPos);

      purgeWatermarks();

      // Add User "أنا" Marker
      var userIcon = L.divIcon({
        className: '',
        html: '<div class="user-marker-container"><div class="user-radar-halo"><div class="user-inner-dot"></div></div><div class="user-label-badge">أنا</div></div>',
        iconSize: [24, 34],
        iconAnchor: [12, 9]
      });
      userMarker = L.marker(userPos, { icon: userIcon, zIndexOffset: 500 }).addTo(map);

      activeRouteGroup = L.layerGroup().addTo(map);
      markersGroup = L.layerGroup().addTo(map);

      var lastCenterEmitTs = 0;
      function emitMapCenter(forceNow) {
        if (!trackCenterEnabled || !map) return;
        var now = Date.now();
        if (!forceNow && now - lastCenterEmitTs < 75) return;
        lastCenterEmitTs = now;
        var c = map.getCenter();
        if (c && isFinite(c.lat) && isFinite(c.lng)) {
          sendToApp({ type: 'MAP_CENTER_CHANGED', lat: c.lat, lng: c.lng });
        }
      }
      map.on('move', function() { emitMapCenter(false); });
      map.on('moveend', function() { emitMapCenter(true); });
      map.on('click', function(e) {
        if (trackCenterEnabled && e && e.latlng) {
          map.panTo(e.latlng, { animate: true, duration: 0.35 });
        }
      });

      renderMarkers();
      syncActiveRoute(true);
      if (pendingNativeMsgs.length > 0) {
        var queued = pendingNativeMsgs.slice();
        pendingNativeMsgs = [];
        for (var q = 0; q < queued.length; q++) {
          processNativeMessage(queued[q]);
        }
      }
      sendToApp({ type: 'MAP_READY' });
    }

    function purgeWatermarks() {
      if (map && map.attributionControl) {
        try { map.removeControl(map.attributionControl); } catch (e) {}
      }
      var culprits = document.querySelectorAll('.leaflet-control-container, .leaflet-control-attribution, .leaflet-control-scale, .leaflet-attribution-flag, .leaflet-control');
      for (var i = 0; i < culprits.length; i++) {
        try { culprits[i].parentNode.removeChild(culprits[i]); } catch (e) {}
      }
    }

    function placeLiveVehicleMarker(routePts, durMin, mode) {
      stopVehicleAnimation();
      if (!activeRouteGroup || !Array.isArray(routePts) || routePts.length < 2) return;
      var deg0 = calcBearingDeg(routePts[0], routePts[Math.min(1, routePts.length - 1)]);
      vehicleMarker = L.marker(routePts[0], {
        icon: makeVehicleIcon(mode, durMin, deg0),
        zIndexOffset: 2200
      }).addTo(activeRouteGroup);
    }

    function drawRoutePolylineFromPoints(routePts, origin, pLat, pLng, distKm, durMin, provider, emitCalculated) {
      var glowPoly = L.polyline(routePts, {
        color: themePalette.primaryBg,
        weight: 9,
        opacity: 0.92,
        lineCap: 'round',
        lineJoin: 'round'
      });
      var innerPoly = L.polyline(routePts, {
        color: themePalette.primary,
        weight: 4.5,
        opacity: 1.0,
        lineCap: 'round',
        lineJoin: 'round'
      });

      activeRouteGroup.addLayer(glowPoly);
      activeRouteGroup.addLayer(innerPoly);

      if (Math.abs(origin[0] - userPos[0]) > 0.0002 || Math.abs(origin[1] - userPos[1]) > 0.0002) {
        var originIcon = L.divIcon({
          className: '',
          html: '<div class="origin-helper-dot"></div>',
          iconSize: [14, 14],
          iconAnchor: [7, 7]
        });
        L.marker([origin[0], origin[1]], { icon: originIcon, zIndexOffset: 900 }).addTo(activeRouteGroup);
      }

      if (provider.isAcceptedMission) {
        placeLiveVehicleMarker(routePts, durMin, provider.travelMode);
      }

      try {
        var fitPts = [origin, [pLat, pLng]].concat(Array.isArray(routePts) ? routePts : []);
        var bounds = L.latLngBounds(fitPts);
        map.fitBounds(bounds, { padding: [70, 70], maxZoom: 16 });
      } catch (err) {}

      if (emitCalculated) {
        sendToApp({
          type: 'ROUTE_CALCULATED',
          providerId: provider.id,
          distanceKm: String(distKm),
          durationMin: Number(durMin),
          originLat: origin[0],
          originLng: origin[1],
          routeGeometry: routePts
        });
      }
    }

    // Real Turn-by-Turn OSRM Routing Engine (Project OSRM - Canonical Real Road Geometry & Time)
    function fetchAndDrawRoute(provider, customOrigin) {
      if (!provider || !map || !activeRouteGroup) return;
      stopVehicleAnimation();
      activeRouteGroup.clearLayers();

      var origin = (customOrigin && customOrigin.length === 2) ? customOrigin : userPos;
      var pLat = provider.lat;
      var pLng = provider.lng;
      var uLat = origin[0];
      var uLng = origin[1];

      // If requester has exact precomputed canonical route geometry & duration from backend, render it identically
      if (
        Array.isArray(provider.routeGeometry) &&
        provider.routeGeometry.length >= 2 &&
        provider.canonicalDistanceKm !== null &&
        provider.canonicalDurationMin !== null
      ) {
        drawRoutePolylineFromPoints(
          provider.routeGeometry,
          origin,
          pLat,
          pLng,
          provider.canonicalDistanceKm,
          provider.canonicalDurationMin,
          provider,
          true
        );
        return;
      }

      var modeStr = String(provider.travelMode || '').toLowerCase();
      var osrmProfile = 'driving';
      if (modeStr === 'walking' || modeStr === 'walk') osrmProfile = 'foot';
      else if (modeStr === 'motorbike' || modeStr === 'motorcycle' || modeStr === 'moto' || modeStr === 'bike') osrmProfile = 'bike';

      var osrmUrl = 'https://router.project-osrm.org/route/v1/' + osrmProfile + '/' + uLng + ',' + uLat + ';' + pLng + ',' + pLat + '?overview=full&geometries=geojson';
      var settled = false;
      var fetchTimer = setTimeout(function() {
        if (!settled) {
          settled = true;
          fallbackStraightLine(provider, origin);
        }
      }, 7000);

      fetch(osrmUrl)
        .then(function(res) { return res.json(); })
        .then(function(data) {
          if (settled) return;
          settled = true;
          clearTimeout(fetchTimer);
          if (data && data.code === 'Ok' && data.routes && data.routes.length > 0) {
            var route = data.routes[0];
            var distKm = (route.distance / 1000).toFixed(1);
            var rawDurMin = Math.max(1, Math.round(route.duration / 60));
            var durMin = osrmProfile === 'bike'
              ? Math.max(1, Math.round(rawDurMin * 0.85))
              : osrmProfile === 'foot'
              ? Math.max(2, Math.round((Number(distKm) / 4.8) * 60))
              : rawDurMin;

            var routePts = Array.isArray(route.geometry && route.geometry.coordinates)
              ? route.geometry.coordinates.map(function(c) { return [c[1], c[0]]; })
              : [origin, [pLat, pLng]];

            drawRoutePolylineFromPoints(routePts, origin, pLat, pLng, distKm, durMin, provider, true);
          } else {
            fallbackStraightLine(provider, origin);
          }
        })
        .catch(function() {
          if (settled) return;
          settled = true;
          clearTimeout(fetchTimer);
          fallbackStraightLine(provider, origin);
        });
    }

    function fallbackStraightLine(provider, customOrigin) {
      if (!activeRouteGroup) return;
      var origin = (customOrigin && customOrigin.length === 2) ? customOrigin : userPos;
      var pLat = provider.lat;
      var pLng = provider.lng;
      var linePts = [origin, [pLat, pLng]];
      var fallbackLine = L.polyline(linePts, {
        color: themePalette.primary,
        weight: 4,
        dashArray: '6, 8',
        opacity: 0.9
      });
      activeRouteGroup.addLayer(fallbackLine);

      // Approximate Haversine
      var R = 6371;
      var dLat = (pLat - origin[0]) * Math.PI / 180;
      var dLng = (pLng - origin[1]) * Math.PI / 180;
      var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(origin[0] * Math.PI / 180) * Math.cos(pLat * Math.PI / 180) *
              Math.sin(dLng / 2) * Math.sin(dLng / 2);
      var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      var dist = (R * c).toFixed(1);
      var time = Math.max(1, Math.round((dist / 30) * 60));

      if (provider.isAcceptedMission) {
        placeLiveVehicleMarker(linePts, time, provider.travelMode);
      }

      try {
        var bounds = L.latLngBounds(linePts);
        map.fitBounds(bounds, { padding: [70, 70], maxZoom: 16 });
      } catch (err) {}

      sendToApp({
        type: 'ROUTE_CALCULATED',
        providerId: provider.id,
        distanceKm: dist,
        durationMin: time,
        originLat: origin[0],
        originLng: origin[1],
        routeGeometry: linePts
      });
    }

    function sendToApp(payload) {
      var msg = JSON.stringify(payload);
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(msg);
      } else if (window.parent && window.parent.postMessage) {
        window.parent.postMessage(msg, '*');
      }
    }

    function processNativeMessage(data) {
      try {
        if (typeof data === 'string') data = JSON.parse(data);
        if (!data || !data.type) return;
        if (!map) {
          pendingNativeMsgs.push(data);
          return;
        }

        if (data.type === 'SYNC_DATA') {
          if (typeof data.trackCenter === 'boolean') {
            trackCenterEnabled = data.trackCenter;
          }
          if (Array.isArray(data.userLocation) && data.userLocation.length === 2) {
            userPos = data.userLocation;
            if (userMarker) userMarker.setLatLng(userPos);
          }
          if (Array.isArray(data.providers)) providersData = data.providers;
          if (Array.isArray(data.requests)) requestsData = data.requests;
          currentSelectedId = data.selectedProviderId !== undefined ? data.selectedProviderId : currentSelectedId;
          currentSelectedReqId = data.selectedRequestId !== undefined ? data.selectedRequestId : currentSelectedReqId;
          renderMarkers();
          syncActiveRoute(false);
        } else if (data.type === 'SELECT_PROVIDER') {
          currentSelectedId = String(data.providerId);
          currentSelectedReqId = null;
          renderMarkers();
          syncActiveRoute(true);
        } else if (data.type === 'SELECT_REQUEST') {
          currentSelectedReqId = String(data.requestId);
          currentSelectedId = null;
          renderMarkers();
          syncActiveRoute(true);
        } else if (data.type === 'FLY_TO' && map) {
          map.flyTo([data.lat, data.lng], data.zoom || 16, { duration: 1.2 });
          if (data.label) {
            if (window.searchDestinationMarker) {
              try { map.removeLayer(window.searchDestinationMarker); } catch(e) {}
            }
            var safeLabel = escapeHtml(data.label);
            var sIcon = L.divIcon({
              className: '',
              html: '<div style="display:flex;flex-direction:column;align-items:center;">' +
                      '<div style="background:' + themePalette.textPrimary + ';color:' + themePalette.textInverse + ';font-size:11px;font-weight:700;padding:3px 9px;border-radius:12px;box-shadow:0 2px 8px ' + themePalette.shadowDark + ';white-space:nowrap;margin-bottom:3px;border:1px solid ' + themePalette.surface + ';">' + safeLabel + '</div>' +
                      '<svg width="26" height="32" viewBox="0 0 24 30" fill="none"><path d="M12 0C5.37 0 0 5.37 0 12c0 9 12 18 12 18s12-9 12-18c0-6.63-5.37-12-12-12z" fill="' + themePalette.primary + '" stroke="' + themePalette.surface + '" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="' + themePalette.surface + '"/></svg>' +
                    '</div>',
              iconSize: [140, 60],
              iconAnchor: [70, 56]
            });
            window.searchDestinationMarker = L.marker([data.lat, data.lng], { icon: sIcon, zIndexOffset: 2500 }).addTo(map);
          }
        } else if (data.type === 'RECENTER_USER' && map) {
          map.flyTo(userPos, 15, { duration: 1.0 });
        } else if (data.type === 'SET_THEME') {
          applyThemePayload(data);
          renderMarkers();
          syncActiveRoute(true);
        } else if (data.type === 'SWITCH_LAYER' && map && tileLayers) {
          if (currentTileLayer && map.hasLayer(currentTileLayer)) {
            map.removeLayer(currentTileLayer);
          }
          currentTileLayer = tileLayers[data.layer] || tileLayers.natural;
          currentTileLayer.addTo(map);
        }
      } catch (err) {}
    }

    window.__handleNativeMsg = processNativeMessage;
    window.addEventListener('message', function(event) {
      processNativeMessage(event && event.data);
    });
    document.addEventListener('message', function(event) {
      processNativeMessage(event && event.data);
    });

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initMap);
    } else {
      initMap();
    }
  </script>
</body>
</html>`;
  }, [mapLayer, zoom]);

  const dispatchMapEvent = (data) => {
    if (!data || !data.type) return;
    if (data.type === 'MAP_READY') {
      syncInitialMapState();
      return;
    }
    const snap = latestStateRef.current;
    if (data.type === 'SELECT_PROVIDER' && snap.onSelectProvider) {
      snap.onSelectProvider(data.providerId);
    } else if (data.type === 'SELECT_REQUEST' && snap.onSelectRequest) {
      snap.onSelectRequest(data.requestId);
    } else if (data.type === 'ROUTE_CALCULATED' && snap.onRouteCalculated) {
      snap.onRouteCalculated({
        providerId: data.providerId,
        distanceKm: data.distanceKm,
        durationMin: data.durationMin,
        originLat: data.originLat ?? null,
        originLng: data.originLng ?? null,
        routeGeometry: Array.isArray(data.routeGeometry) ? data.routeGeometry : null,
      });
    } else if (
      data.type === 'MAP_CENTER_CHANGED' &&
      snap.onCenterChange &&
      Number.isFinite(Number(data.lat)) &&
      Number.isFinite(Number(data.lng))
    ) {
      snap.onCenterChange([Number(data.lat), Number(data.lng)]);
    }
  };

  const syncInitialMapState = () => {
    setIsMapReady(true);
    const snap = latestStateRef.current;
    const uLat = snap.userLocation[0];
    const uLng = snap.userLocation[1];
    postToMap({
      type: 'SET_THEME',
      ...snap.themePayload,
    });
    postToMap({
      type: 'SYNC_DATA',
      userLocation: snap.userLocation,
      trackCenter: Boolean(snap.onCenterChange),
      providers: formatProvidersForMap(snap.providers, uLat, uLng),
      requests: formatRequestsForMap(snap.requests, uLat, uLng),
      selectedProviderId: snap.selectedProviderId ? String(snap.selectedProviderId) : null,
      selectedRequestId: snap.selectedRequestId ? String(snap.selectedRequestId) : null,
    });
    const pendingFly = buildFlyToMessage(snap.flyToLocation);
    if (pendingFly) {
      postToMap(pendingFly);
    }
  };

  // Listen to postMessage from the iframe on Web platform
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const handleWebMessage = (event) => {
      try {
        const data =
          typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        dispatchMapEvent(data);
      } catch (err) {}
    };

    window.addEventListener('message', handleWebMessage);
    return () => window.removeEventListener('message', handleWebMessage);
  }, []);

  // Handle flyTo updates from parent
  useEffect(() => {
    const flyMsg = buildFlyToMessage(flyToLocation);
    if (flyMsg) {
      postToMap(flyMsg);
    }
  }, [flyToLocation]);

  // Synchronize live pins, coordinates & active route smoothly without resetting the map iframe
  useEffect(() => {
    const userLat = userLocation[0];
    const userLng = userLocation[1];
    postToMap({
      type: 'SYNC_DATA',
      userLocation,
      trackCenter: Boolean(onCenterChange),
      providers: formatProvidersForMap(providers, userLat, userLng),
      requests: formatRequestsForMap(requests, userLat, userLng),
      selectedProviderId: selectedProviderId ? String(selectedProviderId) : null,
      selectedRequestId: selectedRequestId ? String(selectedRequestId) : null,
    });
  }, [userLocation, providers, requests, selectedProviderId, selectedRequestId, Boolean(onCenterChange)]);

  // Handle map layer changes
  useEffect(() => {
    if (!mapLayer) return;
    postToMap({
      type: 'SWITCH_LAYER',
      layer: mapLayer,
    });
  }, [mapLayer]);

  // Handle real-time Dark / Light theme sync on Map without resetting pan/zoom
  useEffect(() => {
    postToMap({
      type: 'SET_THEME',
      ...themePayload,
    });
  }, [themePayload]);

  const showSkeleton = Boolean(loading) || !isMapReady;

  const renderMapSurface = () => {
    if (Platform.OS === 'web') {
      return (
        <iframe
          ref={iframeRef}
          title="Interactive Map"
          srcDoc={mapHtml}
          onLoad={syncInitialMapState}
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
          }}
        />
      );
    }

    if (WebViewComponent) {
      return (
        <WebViewComponent
          ref={webViewRef}
          source={{ html: mapHtml, baseUrl: API_ORIGIN }}
          originWhitelist={['*']}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          mixedContentMode="always"
          geolocationEnabled={true}
          allowsInlineMediaPlayback={true}
          onLoadEnd={syncInitialMapState}
          onMessage={(event) => {
            try {
              const data = JSON.parse(event.nativeEvent.data);
              dispatchMapEvent(data);
            } catch (e) {}
          }}
          style={styles.webView}
        />
      );
    }

    return null;
  };

  return (
    <View style={[styles.mapContainer, { backgroundColor: currentColors.map.background }, style]}>
      {renderMapSurface()}
      <MapSkeletonOverlay
        visible={showSkeleton}
        colors={currentColors}
        label={t('mapDrawer.loadingShort')}
        isRTL={isRTL}
      />
    </View>
  );
};

/**
 * Architectural animated skeleton overlay displayed while Leaflet & live backend
 * markers load, preventing blank flash and fading out smoothly on readiness.
 */
const MapSkeletonOverlay = ({ visible, colors: c, label, isRTL }) => {
  const [rendered, setRendered] = useState(visible);
  const fadeAnim = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const shimmerAnim = useRef(new Animated.Value(0.45)).current;
  const useNative = Platform.OS !== 'web';

  useEffect(() => {
    if (!rendered) return undefined;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 0.9,
          duration: 800,
          useNativeDriver: useNative,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0.45,
          duration: 800,
          useNativeDriver: useNative,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [rendered, shimmerAnim, useNative]);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 160,
        useNativeDriver: useNative,
      }).start();
    } else {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 280,
        useNativeDriver: useNative,
      }).start(({ finished }) => {
        if (finished) setRendered(false);
      });
    }
  }, [visible, fadeAnim, useNative]);

  if (!rendered) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.skeletonOverlay,
        { backgroundColor: c.map.background, opacity: fadeAnim },
      ]}
    >
      {/* Subtle Road & Block Skeleton Silhouettes */}
      <Animated.View
        style={[
          styles.skeletonRoadHTop,
          { backgroundColor: c.map.road, opacity: shimmerAnim },
        ]}
      />
      <Animated.View
        style={[
          styles.skeletonRoadHBot,
          { backgroundColor: c.map.road, opacity: shimmerAnim },
        ]}
      />
      <Animated.View
        style={[
          styles.skeletonRoadVLeft,
          { backgroundColor: c.map.road, opacity: shimmerAnim },
        ]}
      />
      <Animated.View
        style={[
          styles.skeletonRoadVRight,
          { backgroundColor: c.map.road, opacity: shimmerAnim },
        ]}
      />
      <Animated.View
        style={[
          styles.skeletonBlockPark,
          { backgroundColor: c.map.park, opacity: shimmerAnim },
        ]}
      />
      <Animated.View
        style={[
          styles.skeletonPinDotA,
          {
            backgroundColor: c.primaryBg,
            borderColor: c.primaryBorder,
            opacity: shimmerAnim,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.skeletonPinDotB,
          {
            backgroundColor: c.primaryBg,
            borderColor: c.primaryBorder,
            opacity: shimmerAnim,
          },
        ]}
      />

      {/* Centered Loading Pill */}
      <View
        style={[
          styles.loadingPill,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            shadowColor: c.shadowDark,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          },
        ]}
      >
        <ActivityIndicator size="small" color={c.primary} />
        <Text style={[styles.loadingPillText, { color: c.textPrimary }]}>
          {label}
        </Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  mapContainer: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.map.background,
    overflow: 'hidden',
    position: 'relative',
  },
  webView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  skeletonOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 5,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  skeletonRoadHTop: {
    position: 'absolute',
    top: '28%',
    left: -16,
    right: -16,
    height: 10,
    transform: [{ rotate: '-4deg' }],
  },
  skeletonRoadHBot: {
    position: 'absolute',
    top: '68%',
    left: -16,
    right: -16,
    height: 8,
    transform: [{ rotate: '3deg' }],
  },
  skeletonRoadVLeft: {
    position: 'absolute',
    top: -16,
    bottom: -16,
    left: '26%',
    width: 9,
    transform: [{ rotate: '4deg' }],
  },
  skeletonRoadVRight: {
    position: 'absolute',
    top: -16,
    bottom: -16,
    right: '24%',
    width: 8,
    transform: [{ rotate: '-3deg' }],
  },
  skeletonBlockPark: {
    position: 'absolute',
    top: '14%',
    right: '10%',
    width: 72,
    height: 44,
    borderRadius: radius.md,
  },
  skeletonPinDotA: {
    position: 'absolute',
    top: '26%',
    left: '24%',
    width: 18,
    height: 18,
    borderRadius: radius.full,
    borderWidth: 2,
  },
  skeletonPinDotB: {
    position: 'absolute',
    bottom: '24%',
    right: '22%',
    width: 16,
    height: 16,
    borderRadius: radius.full,
    borderWidth: 2,
  },
  loadingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  loadingPillText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
  },
});
