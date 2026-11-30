// Geolocation, Distance Calculation, and ETA (Estimated Time of Arrival) Utilities

/**
 * Calculates straight-line geographical distance between two coordinates [lat, lng] using Haversine formula
 * @param {Array<number>} coord1 - [lat1, lng1]
 * @param {Array<number>} coord2 - [lat2, lng2]
 * @returns {number} distance in kilometers
 */
export function calculateDistanceKm(coord1, coord2) {
  if (!coord1 || !coord2 || coord1.length < 2 || coord2.length < 2) return 0;

  const [lat1, lon1] = coord1;
  const [lat2, lon2] = coord2;

  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Calculates realistic city travel ETA in minutes based on distance and mode of transport
 * @param {number} distanceKm - Distance in kilometers
 * @param {string} mode - 'driving' | 'motorcycle' | 'walking'
 * @returns {number} ETA in minutes
 */
export function calculateEtaMinutes(distanceKm, mode = 'driving') {
  if (!distanceKm || distanceKm <= 0) return 2;

  if (mode === 'walking') {
    // Walking average ~4.8 km/h
    return Math.max(1, Math.round((distanceKm / 4.8) * 60));
  }

  if (mode === 'motorcycle') {
    // Motorcycle / scooter weaves through city traffic (~32-48 km/h)
    if (distanceKm < 1.0) {
      return Math.max(2, Math.round(distanceKm * 2.5 + 1));
    } else if (distanceKm < 3.0) {
      return Math.max(2, Math.round((distanceKm / 28) * 60 + 1));
    } else if (distanceKm < 10.0) {
      return Math.max(4, Math.round((distanceKm / 36) * 60 + 2));
    } else {
      return Math.max(8, Math.round((distanceKm / 48) * 60 + 3));
    }
  }

  // Default: 'driving' (Car) with signals, intersections & traffic
  if (distanceKm < 0.8) {
    return Math.max(2, Math.round(distanceKm * 3.5 + 1.5));
  } else if (distanceKm < 3.0) {
    return Math.max(3, Math.round((distanceKm / 22) * 60 + 2));
  } else if (distanceKm < 10.0) {
    return Math.max(5, Math.round((distanceKm / 28) * 60 + 3));
  } else {
    return Math.max(12, Math.round((distanceKm / 40) * 60 + 5));
  }
}

/**
 * Calculates and formats ETA across all 3 transport modes: Car, Motorcycle, Walking
 * @param {number} distanceKm
 * @param {number|null} baseDrivingMinutes - Optional OSRM driving duration in minutes
 * @returns {object} { driving, motorcycle, walking }
 */
export function getAllModesEta(distanceKm, baseDrivingMinutes = null, language = 'ar') {
  const dist = Number(distanceKm) || 0;

  let drivingMins;
  let motorcycleMins;
  let walkingMins;

  if (baseDrivingMinutes && baseDrivingMinutes > 0) {
    drivingMins = Math.max(2, Math.round(baseDrivingMinutes));
    // Motorcycles in city traffic take ~75-80% of car time
    motorcycleMins = Math.max(2, Math.round(baseDrivingMinutes * 0.78));
    walkingMins = Math.max(1, Math.round((dist / 4.8) * 60));
  } else {
    drivingMins = calculateEtaMinutes(dist, 'driving');
    motorcycleMins = calculateEtaMinutes(dist, 'motorcycle');
    walkingMins = calculateEtaMinutes(dist, 'walking');
  }

  function formatTime(mins) {
    const isEn = language === 'en';
    if (mins >= 60) {
      const hours = Math.floor(mins / 60);
      const remainingMins = mins % 60;
      if (isEn) {
        return remainingMins > 0 ? `${hours} hr ${remainingMins} min` : `${hours} hr`;
      }
      return remainingMins > 0 ? `${hours} س و ${remainingMins} د` : `${hours} س`;
    }
    if (isEn) {
      return `${mins} min`;
    }
    return `${mins} ${mins === 1 ? 'دقيقة' : mins === 2 ? 'دقيقتان' : mins <= 10 ? 'دقائق' : 'دقيقة'}`;
  }

  return {
    driving: { minutes: drivingMins, formatted: formatTime(drivingMins) },
    motorcycle: { minutes: motorcycleMins, formatted: formatTime(motorcycleMins) },
    walking: { minutes: walkingMins, formatted: formatTime(walkingMins) },
  };
}

/**
 * Checks if a user has moved more than a given threshold in meters
 * @param {Array<number>} oldCoord - [lat1, lng1]
 * @param {Array<number>} newCoord - [lat2, lng2]
 * @param {number} thresholdMeters - Threshold in meters (default 25m)
 * @returns {boolean}
 */
export function hasMovedSignificantly(oldCoord, newCoord, thresholdMeters = 25) {
  if (!oldCoord || !newCoord) return true;
  const distKm = calculateDistanceKm(oldCoord, newCoord);
  return distKm * 1000 >= thresholdMeters;
}

/**
 * Calculates bearing angle (in degrees 0-360) between two coordinates
 * @param {Array<number>} startCoord - [lat1, lng1]
 * @param {Array<number>} endCoord - [lat2, lng2]
 * @returns {number} bearing in degrees
 */
export function calculateBearing(startCoord, endCoord) {
  if (!startCoord || !endCoord) return 0;
  const [lat1, lon1] = startCoord.map((deg) => (deg * Math.PI) / 180);
  const [lat2, lon2] = endCoord.map((deg) => (deg * Math.PI) / 180);

  const y = Math.sin(lon2 - lon1) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(lon2 - lon1);

  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

/**
 * Formats distance and ETA for Arabic UI displays across multiple transportation modes
 * @param {Array<number>} origin - User GPS coordinates [lat, lng]
 * @param {Array<number>} destination - Destination coordinates [lng, lat] or [lat, lng]
 * @param {boolean} isDestGeoJson - If true, destination is GeoJSON [lng, lat]
 * @param {string} mode - 'driving' | 'motorcycle' | 'walking'
 * @returns {object} { distanceKm, formattedDistance, etaMinutes, formattedEta, summary, modes }
 */
export function getDistanceAndEta(origin, destination, isDestGeoJson = true, mode = 'driving', requestId = null, language = 'ar') {
  const isEn = language === 'en';
  if (!origin || !destination) {
    return {
      distanceKm: 0,
      formattedDistance: isEn ? 'Near you' : 'قريب منك',
      etaMinutes: 2,
      formattedEta: isEn ? '2 min' : '2 دقيقة',
      summary: isEn ? 'Near you • 2 min arrival' : 'قريب منك • دقيقتان وصول',
      modes: {
        driving: { minutes: 2, formatted: isEn ? '2 min' : '2 دقيقة' },
        motorcycle: { minutes: 2, formatted: isEn ? '2 min' : '2 دقيقة' },
        walking: { minutes: 5, formatted: isEn ? '5 min' : '5 دقائق' },
      }
    };
  }

  // If saved road route metrics exist for this request from the map, use them immediately
  if (typeof window !== 'undefined' && requestId) {
    try {
      const saved =
        localStorage.getItem(`munafizeen_route_dist_${requestId}`) ||
        localStorage.getItem(`munafizeen_live_metrics_${requestId}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.distanceKm !== undefined) {
          const roadDistKm = Number(parsed.distanceKm);
          const duration = Number(parsed.durationMin || 3);
          const allModes = getAllModesEta(roadDistKm, duration, language);
          const activeModeInfo = allModes[mode] || allModes.driving;
          const formattedDistance =
            parsed.formattedDistStr || formatRoadDistance(roadDistKm, null, language);
          return {
            distanceKm: roadDistKm,
            formattedDistance,
            etaMinutes: activeModeInfo.minutes,
            formattedEta: activeModeInfo.formatted,
            summary: isEn
              ? `${formattedDistance} • ${activeModeInfo.formatted} away`
              : `${formattedDistance} • وصول ${activeModeInfo.formatted}`,
            modes: allModes,
          };
        }
      }
    } catch (e) {}
  }

  // Handle GeoJSON format [lng, lat] vs Leaflet format [lat, lng]
  const destCoords = isDestGeoJson && destination.length >= 2
    ? [destination[1], destination[0]]
    : destination;

  // Real-world urban street road distance (1.35x tortuosity factor)
  const directDist = calculateDistanceKm(origin, destCoords);
  const distKm = directDist <= 0 ? 0 : Number((directDist * 1.35).toFixed(1));
  const allModes = getAllModesEta(distKm, null, language);
  const activeModeInfo = allModes[mode] || allModes.driving;
  const etaMin = activeModeInfo.minutes;

  const formattedDistance = formatRoadDistance(distKm, null, language);

  return {
    distanceKm: distKm,
    formattedDistance,
    etaMinutes: etaMin,
    formattedEta: activeModeInfo.formatted,
    summary: isEn
      ? `${formattedDistance} • ${activeModeInfo.formatted} away`
      : `${formattedDistance} • وصول ${activeModeInfo.formatted}`,
    modes: allModes,
  };
}

/**
 * Calculates estimated urban road distance in km between two coordinates (accounting for 1.35x street grid tortuosity)
 */
export function estimateRoadDistanceKm(origin, destination) {
  const directKm = calculateDistanceKm(origin, destination);
  if (directKm <= 0) return 0;
  return Number((directKm * 1.35).toFixed(1));
}

/**
 * Single unified formatter for road distance ensuring 100% identical display across rescuer & requester screens
 * @param {number} distKm - Distance in km
 * @param {number|null} meters - Optional distance in meters
 * @param {string} language - 'ar' | 'en'
 * @returns {string} Formatted string e.g. '450 م' or '3.2 كم' / '450 m' or '3.2 km'
 */
export function formatRoadDistance(distKm, meters = null, language = 'ar') {
  const isEn = language === 'en';
  const unitM = isEn ? 'm' : 'م';
  const unitKm = isEn ? 'km' : 'كم';

  if (meters !== null && meters !== undefined && !isNaN(meters)) {
    const m = Number(meters);
    if (m < 1000) {
      const roundedM = Math.max(10, Math.round(m / 10) * 10);
      return `${roundedM} ${unitM}`;
    }
    return `${(m / 1000).toFixed(1)} ${unitKm}`;
  }

  if (distKm === null || distKm === undefined || isNaN(distKm)) return `0 ${unitM}`;
  const num = Number(distKm);
  if (num < 1) {
    const m = Math.max(10, Math.round((num * 1000) / 10) * 10);
    return `${m} ${unitM}`;
  }
  return `${num.toFixed(1)} ${unitKm}`;
}

/**
 * Formats distance in km to clean readable string
 */
export function formatDistanceKm(distKm, language = 'ar') {
  return formatRoadDistance(distKm, null, language);
}

/**
 * Checks if an address string is generic / placeholder
 */
export function isGenericAddress(address) {
  if (!address || typeof address !== 'string') return true;
  const trimmed = address.trim();
  if (!trimmed) return true;

  const genericPatterns = [
    'موقع محدد',
    'موقع محدد على الخريطة',
    'موقع محدد بالخريطة',
    'موقع الخدمة',
    'موقع على الخريطة',
    'specified location',
    'specified location on map',
    'selected location',
    'selected map location',
    'location specified',
    'location on map',
    'map location',
  ];

  const lower = trimmed.toLowerCase();
  return genericPatterns.some(
    (p) => lower === p || lower.startsWith(p) || lower.endsWith(p)
  );
}

// Landmark / street dictionary for fast local resolution in Egyptian cities
const KNOWN_EGYPTIAN_STREETS = [
  // Cairo Downtown & Tahrir
  { lat: 30.0444, lng: 31.2357, ar: 'شارع التحرير، وسط البلد', en: 'Tahrir St, Downtown Cairo' },
  { lat: 30.0475, lng: 31.2385, ar: 'شارع طلعت حرب، وسط البلد', en: 'Talaat Harb St, Downtown Cairo' },
  { lat: 30.0520, lng: 31.2410, ar: 'شارع عماد الدين، وسط البلد', en: 'Emad El Din St, Downtown Cairo' },
  { lat: 30.0390, lng: 31.2370, ar: 'شارع قصر العيني، التحرير', en: 'Kasr Al Ainy St, Tahrir' },

  // Giza & Dokki & Mohandessin
  { lat: 30.0380, lng: 31.2120, ar: 'شارع مصدق، الدقي', en: 'Mossadak St, Dokki' },
  { lat: 30.0350, lng: 31.2050, ar: 'شارع التحرير، الدقي', en: 'Tahrir St, Dokki' },
  { lat: 30.0550, lng: 31.2020, ar: 'شارع جامعة الدول العربية، المهندسين', en: 'Gamet El Dowal St, Mohandessin' },
  { lat: 30.0580, lng: 31.2080, ar: 'شارع البطل أحمد عبد العزيز، المهندسين', en: 'Batal Ahmed Abdel Aziz St, Mohandessin' },
  { lat: 30.0600, lng: 31.2200, ar: 'شارع 26 يوليو، الزمالك', en: '26th of July St, Zamalek' },

  // Giza Haram & Faisal
  { lat: 29.9880, lng: 31.1850, ar: 'شارع فيصل، الجيزة', en: 'Faisal St, Giza' },
  { lat: 29.9820, lng: 31.1750, ar: 'شارع الهرم، الجيزة', en: 'Al Haram St, Giza' },

  // Nasr City & Heliopolis
  { lat: 30.0560, lng: 31.3380, ar: 'شارع عباس العقاد، مدينة نصر', en: 'Abbas El Akkad St, Nasr City' },
  { lat: 30.0620, lng: 31.3450, ar: 'شارع مكرم عبيد، مدينة نصر', en: 'Makram Ebeid St, Nasr City' },
  { lat: 30.0510, lng: 31.3650, ar: 'شارع الطيران، مدينة نصر', en: 'Al Tayaran St, Nasr City' },
  { lat: 30.0910, lng: 31.3250, ar: 'شارع الأهرام، مصر الجديدة', en: 'Al Ahram St, Heliopolis' },
  { lat: 30.0980, lng: 31.3320, ar: 'شارع الميرغني، مصر الجديدة', en: 'Al Merghani St, Heliopolis' },

  // Maadi & New Cairo
  { lat: 29.9600, lng: 31.2620, ar: 'شارع النصر، المعادي', en: 'Al Nasr St, Maadi' },
  { lat: 29.9580, lng: 31.2750, ar: 'شارع 9، المعادي', en: 'Street 9, Maadi' },
  { lat: 30.0250, lng: 31.4720, ar: 'شارع التسعين الشمالي، التجمع الخامس', en: 'North 90th St, New Cairo' },
  { lat: 30.0180, lng: 31.4850, ar: 'شارع التسعين الجنوبي، التجمع الخامس', en: 'South 90th St, New Cairo' },

  // 6th October & Sheikh Zayed
  { lat: 29.9720, lng: 30.9450, ar: 'المحور المركزي، 6 أكتوبر', en: 'Central Spine, 6th of October' },
  { lat: 30.0350, lng: 31.0020, ar: 'طريق وصلة دهشور، الشيخ زايد', en: 'Dahshur Link Rd, Sheikh Zayed' },

  // Kafr El-Sheikh (Volunteer centers and regional demo)
  { lat: 30.6444, lng: 31.1278, ar: 'شارع النبوي المهندس، كفر الشيخ', en: 'El Nabawi El Mohandes St, Kafr El Sheikh' },
  { lat: 30.6450, lng: 31.1290, ar: 'شارع الجيش، كفر الشيخ', en: 'El Geish St, Kafr El Sheikh' },
  { lat: 30.6475, lng: 31.1255, ar: 'شارع الخليفة المأمون، كفر الشيخ', en: 'El Khalifa El Maamoun St, Kafr El Sheikh' },
  { lat: 30.6405, lng: 31.1320, ar: 'طريق ميت علوان، كفر الشيخ', en: 'Meet Alwan Rd, Kafr El Sheikh' },
  { lat: 30.6420, lng: 31.1270, ar: 'شارع المصنع، كفر الشيخ', en: 'El Masnaa St, Kafr El Sheikh' },

  // Alexandria
  { lat: 31.2089, lng: 29.9092, ar: 'مكتبة الإسكندرية، الشاطبي، الإسكندرية', en: 'Bibliotheca Alexandrina, Shatby, Alexandria' },
  { lat: 31.2050, lng: 29.9150, ar: 'طريق الجيش، كورنيش الإسكندرية', en: 'El Geish Rd, Alexandria Corniche' },
  { lat: 31.2180, lng: 29.9480, ar: 'شارع فؤاد، محطة الرمل، الإسكندرية', en: 'Fouad St, Raml Station, Alexandria' },
  { lat: 31.2320, lng: 29.9650, ar: 'شارع جمال عبد الناصر، سيدي بشر', en: 'Gamal Abdel Nasser St, Sidi Bishr' },

  // Delta Cities
  { lat: 31.0420, lng: 31.3810, ar: 'شارع الجمهورية، المنصورة', en: 'El Gomhouria St, Mansoura' },
  { lat: 30.7880, lng: 31.0020, ar: 'شارع البحر (الجيش)، طنطا', en: 'El Bahr St, Tanta' },
  { lat: 30.5870, lng: 31.5030, ar: 'شارع فاروق، الزقازيق', en: 'Farouk St, Zagazig' },
];

/**
 * Resolves coordinates to a known Egyptian street landmark within proximity
 */
export function getKnownEgyptianStreetName(lat, lng, language = 'ar') {
  if (!lat || !lng || isNaN(lat) || isNaN(lng)) {
    return language === 'en' ? 'Tahrir St, Downtown Cairo' : 'شارع التحرير، وسط البلد';
  }

  let closestStreet = null;
  let minDistanceKm = Infinity;

  for (const item of KNOWN_EGYPTIAN_STREETS) {
    const d = calculateDistanceKm([lat, lng], [item.lat, item.lng]);
    if (d < minDistanceKm) {
      minDistanceKm = d;
      closestStreet = item;
    }
  }

  if (closestStreet && minDistanceKm <= 25) {
    return language === 'en' ? closestStreet.en : closestStreet.ar;
  }

  return language === 'en' ? 'Main Street, City Center' : 'شارع رئيسي، وسط المدينة';
}

const addressCache = new Map();

/**
 * Asynchronously resolves coordinates to a precise street name using Nominatim reverse geocoding
 */
export async function resolveStreetNameAsync(coords, language = 'ar') {
  if (!coords || coords.length < 2) {
    return language === 'en' ? 'Tahrir St, Downtown Cairo' : 'شارع التحرير، وسط البلد';
  }

  const lat = Number(coords[0]);
  const lng = Number(coords[1]);
  if (isNaN(lat) || isNaN(lng)) {
    return language === 'en' ? 'Tahrir St, Downtown Cairo' : 'شارع التحرير، وسط البلد';
  }

  const cacheKey = `munafizeen_street_${lat.toFixed(4)}_${lng.toFixed(4)}_${language}`;

  if (addressCache.has(cacheKey)) {
    return addressCache.get(cacheKey);
  }

  try {
    if (typeof window !== 'undefined') {
      const stored = sessionStorage.getItem(cacheKey);
      if (stored) {
        addressCache.set(cacheKey, stored);
        return stored;
      }
    }
  } catch (e) {}

  const fallback = getKnownEgyptianStreetName(lat, lng, language);

  try {
    const langCode = language === 'en' ? 'en' : 'ar';
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=${langCode}&addressdetails=1`,
      { signal: controller.signal }
    );
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data && data.address) {
        const addr = data.address;
        const street = addr.road || addr.pedestrian || addr.cycleway || addr.path || addr.footway;
        const district = addr.suburb || addr.neighbourhood || addr.city_district || addr.quarter;
        const city = addr.city || addr.town || addr.village || addr.governorate;

        let result = '';
        if (street && district) {
          result = language === 'en' ? `${street}, ${district}` : `${street}، ${district}`;
        } else if (street && city) {
          result = language === 'en' ? `${street}, ${city}` : `${street}، ${city}`;
        } else if (street) {
          result = street;
        } else if (district && city) {
          result = language === 'en' ? `${district}, ${city}` : `${district}، ${city}`;
        } else if (data.display_name) {
          const parts = data.display_name.split(',');
          result = parts.slice(0, 2).join(language === 'en' ? ', ' : '، ').trim();
        }

        if (result && !isGenericAddress(result)) {
          addressCache.set(cacheKey, result);
          try {
            if (typeof window !== 'undefined') {
              sessionStorage.setItem(cacheKey, result);
            }
          } catch (e) {}
          return result;
        }
      }
    }
  } catch (err) {}

  addressCache.set(cacheKey, fallback);
  return fallback;
}

/**
 * Synchronously retrieves clean display street name for a request or location object
 */
export function getDisplayAddressName(requestOrItem, language = 'ar') {
  if (!requestOrItem) return language === 'en' ? 'Specified street' : 'شارع محدد';

  const rawAddress =
    requestOrItem.addressName ||
    requestOrItem.location?.addressName ||
    requestOrItem.address ||
    '';

  if (!isGenericAddress(rawAddress)) {
    return rawAddress.trim();
  }

  let lat = null;
  let lng = null;

  if (requestOrItem.location?.coordinates && Array.isArray(requestOrItem.location.coordinates)) {
    lng = requestOrItem.location.coordinates[0];
    lat = requestOrItem.location.coordinates[1];
  } else if (requestOrItem.coordinates && Array.isArray(requestOrItem.coordinates)) {
    lat = requestOrItem.coordinates[0];
    lng = requestOrItem.coordinates[1];
  }

  if (lat && lng) {
    return getKnownEgyptianStreetName(lat, lng, language);
  }

  return language === 'en' ? 'Tahrir St, Downtown Cairo' : 'شارع التحرير، وسط البلد';
}

const roadRouteCache = new Map();

/**
 * Calculates the exact turn-by-turn road route distance & ETA using OSRM street network
 * (Actual road route the driver/walker takes, NOT linear straight-line distance)
 * @param {Array<number>} origin - [lat, lng]
 * @param {Array<number>} destination - [lat, lng] or GeoJSON [lng, lat]
 * @param {boolean} isDestGeoJson - whether destination is [lng, lat]
 * @param {string} mode - 'driving' | 'motorcycle' | 'walking'
 * @param {string|null} requestId - optional request id to check cached road routes
 * @returns {Promise<object>} { distanceKm, distMeters, formattedDistance, etaMinutes, formattedEta, isRoadRoute }
 */
export async function fetchRoadDistanceAndEta(origin, destination, isDestGeoJson = true, mode = 'driving', requestId = null, language = 'ar') {
  const isEn = language === 'en';
  if (!origin || !destination || origin.length < 2 || destination.length < 2) {
    return {
      distanceKm: 0,
      distMeters: 0,
      formattedDistance: isEn ? 'Near you' : 'قريب منك',
      etaMinutes: 2,
      formattedEta: isEn ? '2 min' : '2 دقيقة',
      isRoadRoute: false,
    };
  }

  const destCoords = isDestGeoJson && destination.length >= 2 ? [destination[1], destination[0]] : destination;
  const originLat = Number(origin[0]);
  const originLng = Number(origin[1]);
  const destLat = Number(destCoords[0]);
  const destLng = Number(destCoords[1]);

  if (isNaN(originLat) || isNaN(originLng) || isNaN(destLat) || isNaN(destLng)) {
    return {
      distanceKm: 0,
      distMeters: 0,
      formattedDistance: isEn ? 'Near you' : 'قريب منك',
      etaMinutes: 2,
      formattedEta: isEn ? '2 min' : '2 دقيقة',
      isRoadRoute: false,
    };
  }

  // 1. Check if the map or arrival tracker has already computed and saved the exact road route
  if (typeof window !== 'undefined' && requestId) {
    try {
      const saved =
        localStorage.getItem(`munafizeen_route_dist_${requestId}`) ||
        localStorage.getItem(`munafizeen_live_metrics_${requestId}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.distanceKm !== undefined) {
          const distKm = Number(parsed.distanceKm);
          const duration = Number(parsed.durationMin || 3);
          const allModes = getAllModesEta(distKm, duration, language);
          const activeMode = allModes[mode] || allModes.driving;
          return {
            distanceKm: distKm,
            distMeters: Math.round(distKm * 1000),
            formattedDistance: parsed.formattedDistStr || formatRoadDistance(distKm, null, language),
            etaMinutes: activeMode.minutes,
            formattedEta: activeMode.formatted,
            isRoadRoute: true,
          };
        }
      }
    } catch (e) {}
  }

  // 2. Check memory / session cache for this exact pair of coordinates
  const cacheKey = `road_route_${originLat.toFixed(4)}_${originLng.toFixed(4)}_${destLat.toFixed(4)}_${destLng.toFixed(4)}_${mode}_${language}`;
  if (roadRouteCache.has(cacheKey)) {
    return roadRouteCache.get(cacheKey);
  }

  try {
    if (typeof window !== 'undefined') {
      const stored = sessionStorage.getItem(cacheKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        roadRouteCache.set(cacheKey, parsed);
        return parsed;
      }
    }
  } catch (e) {}

  // 3. Query OSRM turn-by-turn road route directly
  try {
    const profile = mode === 'walking' ? 'walking' : 'driving';
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const url = `https://router.project-osrm.org/route/v1/${profile}/${originLng},${originLat};${destLng},${destLat}?overview=false`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
        const roadDistMeters = Math.round(data.routes[0].distance);
        const roadDistKm = Number((roadDistMeters / 1000).toFixed(1));
        const durationSec = data.routes[0].duration;
        let durationMin = Math.max(1, Math.round(durationSec / 60));
        if (mode === 'motorcycle') {
          durationMin = Math.max(1, Math.round(durationMin * 0.75));
        }

        const formattedDistance = formatRoadDistance(roadDistKm, roadDistMeters, language);
        const formattedEta = isEn
          ? `${durationMin} min`
          : `${durationMin} ${durationMin === 1 ? 'دقيقة' : durationMin === 2 ? 'دقيقتان' : durationMin <= 10 ? 'دقائق' : 'دقيقة'}`;

        const result = {
          distanceKm: roadDistKm,
          distMeters: roadDistMeters,
          formattedDistance,
          etaMinutes: durationMin,
          formattedEta,
          isRoadRoute: true,
        };

        roadRouteCache.set(cacheKey, result);
        try {
          if (typeof window !== 'undefined') {
            sessionStorage.setItem(cacheKey, JSON.stringify(result));
            if (requestId) {
              localStorage.setItem(`munafizeen_route_dist_${requestId}`, JSON.stringify(result));
            }
          }
        } catch (e) {}

        return result;
      }
    }
  } catch (err) {}

  // 4. Fallback: realistic urban street road distance (1.35x accounting for street network turns)
  const directKm = calculateDistanceKm([originLat, originLng], [destLat, destLng]);
  const roadKm = directKm <= 0 ? 0 : Number((directKm * 1.35).toFixed(1));
  const roadMeters = Math.round(roadKm * 1000);
  const allModes = getAllModesEta(roadKm, null, language);
  const activeMode = allModes[mode] || allModes.driving;

  const fallbackResult = {
    distanceKm: roadKm,
    distMeters: roadMeters,
    formattedDistance: formatRoadDistance(roadKm, roadMeters, language),
    etaMinutes: activeMode.minutes,
    formattedEta: activeMode.formatted,
    isRoadRoute: false,
  };

  return fallbackResult;
}


