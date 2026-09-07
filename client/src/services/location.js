/**
 * Robust Location Service for ROADRESQ.
 * Automatically acquires coordinates via Browser Geolocation API (with high/low accuracy fallback
 * and network/IP-based fallback if desktop GPS hardware is unavailable) and performs reverse geocoding.
 * The user NEVER has to manually enter coordinates.
 */

export const getBrowserLocation = () => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      return reject(new Error('Geolocation is not supported by your browser.'));
    }

    const tryLowAccuracy = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            source: 'browser_gps'
          });
        },
        (err) => {
          handleGeoError(err, resolve, reject);
        },
        {
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 60000
        }
      );
    };

    // First attempt: High accuracy GPS
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          source: 'browser_gps'
        });
      },
      (error) => {
        if (error.code === error.TIMEOUT || error.code === error.POSITION_UNAVAILABLE) {
          // Fallback to low-accuracy / WiFi triangulation
          tryLowAccuracy();
        } else {
          handleGeoError(error, resolve, reject);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 6000,
        maximumAge: 30000
      }
    );
  });
};

const handleGeoError = (error, resolve, reject) => {
  let message = 'Unable to retrieve location.';
  let isPermissionDenied = false;

  switch (error.code) {
    case error.PERMISSION_DENIED:
      message = 'Location access denied. Please click the 🔒 lock / tune icon in your browser address bar to allow location permissions, then click Retry.';
      isPermissionDenied = true;
      break;
    case error.POSITION_UNAVAILABLE:
      message = 'GPS positioning unavailable on this device. Trying network fallback...';
      break;
    case error.TIMEOUT:
      message = 'GPS request timed out. Trying network fallback...';
      break;
    default:
      message = error.message || message;
  }

  // If permission denied, reject with actionable message
  if (isPermissionDenied) {
    const err = new Error(message);
    err.isPermissionDenied = true;
    return reject(err);
  }

  // Attempt network IP geolocation fallback if hardware GPS is unavailable on desktop
  getNetworkLocation()
    .then(resolve)
    .catch(() => reject(new Error(message)));
};

/**
 * Fallback to IP-based location if desktop device has no hardware GPS or Windows location is disabled.
 */
export const getNetworkLocation = async () => {
  try {
    const res = await fetch('https://ipapi.co/json/');
    if (!res.ok) throw new Error('IP geolocation failed');
    const data = await res.json();
    if (data.latitude && data.longitude) {
      return {
        latitude: data.latitude,
        longitude: data.longitude,
        accuracy: 1000,
        city: data.city,
        region: data.region,
        country_name: data.country_name,
        source: 'network_ip'
      };
    }
    throw new Error('No coordinates returned from network geolocation');
  } catch (err) {
    // Secondary IP fallback
    try {
      const res2 = await fetch('https://ipwho.is/');
      const data2 = await res2.json();
      if (data2.success && data2.latitude && data2.longitude) {
        return {
          latitude: data2.latitude,
          longitude: data2.longitude,
          accuracy: 1000,
          city: data2.city,
          region: data2.region,
          country_name: data2.country,
          source: 'network_ip'
        };
      }
    } catch (e) {}
    throw new Error('Could not acquire automatic location. Please enable browser location permissions.');
  }
};

/**
 * Reverse geocodes coordinates to a human readable address using OpenStreetMap Nominatim.
 * Never throws — always returns a safe display string.
 */
export const reverseGeocode = async (latitude, longitude, fallbackHint = '') => {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
      {
        headers: { 'Accept-Language': 'en' },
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
        return parts.length > 0 ? parts.join(', ') : data.display_name;
      }
    }
  } catch (err) {
    console.warn('Reverse geocode note:', err.message);
  }

  if (fallbackHint && fallbackHint !== 'Detected Location' && !fallbackHint.includes('Coordinates:') && !fallbackHint.includes('GPS Location:')) {
    return fallbackHint;
  }
  return 'Location available';
};
