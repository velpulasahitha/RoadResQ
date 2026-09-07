/**
 * Free/Open Reverse-Geocoding Service for ROADRESQ Backend.
 * Uses OpenStreetMap Nominatim to resolve coordinates to human-readable addresses.
 * Fully fault-tolerant: never throws, times out after 2.5s, caches lookups in-memory, and provides graceful fallbacks.
 */

const geocodeCache = new Map();

export const reverseGeocodeCoordinates = async (latitude, longitude, fallbackHint = '') => {
  if (latitude === undefined || longitude === undefined || latitude === null || longitude === null) {
    return fallbackHint || 'Location available on dispatch';
  }

  const latNum = parseFloat(latitude);
  const lngNum = parseFloat(longitude);

  if (isNaN(latNum) || isNaN(lngNum)) {
    return fallbackHint || 'Location available on dispatch';
  }

  // Cache key rounded to ~100m for cache hits
  const cacheKey = `${latNum.toFixed(3)},${lngNum.toFixed(3)}`;
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey);
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latNum}&lon=${lngNum}`,
      {
        headers: {
          'Accept-Language': 'en',
          'User-Agent': 'ROADRESQ-EmergencyApp/1.0'
        },
        signal: controller.signal
      }
    );
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      if (data && data.display_name) {
        const addr = data.address || {};
        const neighborhood = addr.neighbourhood || addr.suburb || addr.residential || addr.road || '';
        const city = addr.city || addr.town || addr.village || addr.county || '';
        const state = addr.state || '';

        const parts = [neighborhood, city, state].filter(Boolean);
        const resolvedAddress = parts.length > 0 ? parts.join(', ') : data.display_name.split(',').slice(0, 3).join(', ');

        if (resolvedAddress) {
          geocodeCache.set(cacheKey, resolvedAddress);
          return resolvedAddress;
        }
      }
    }
  } catch (err) {
    // Graceful fallback on network timeout or failure
  }

  const fallback = fallbackHint && fallbackHint !== 'Detected Location' && !fallbackHint.includes('Coordinates:') && !fallbackHint.includes('Location near')
    ? fallbackHint
    : 'Location available';

  geocodeCache.set(cacheKey, fallback);
  return fallback;
};
