import { APP_CONFIG } from '../data/appConfig';
import { INDIA_STATES_AND_UTS } from '../data/indiaLocationsData';
import {
  DEFAULT_USER_LOCATION,
  UNSET_USER_LOCATION,
} from '../data/userLocationsData';
import type { UserLocation } from '../types';
import { parseManualCoordinates } from '../utils/validation';

const LOCATION_CHANGE_EVENT = 'vishpath:location-updated';

/**
 * Ephemeral in-memory holder for browser GPS fixes.
 * Privacy rule: precise GPS coordinates are NEVER written to localStorage or transmitted
 * to VishPath backend servers.
 */
let ephemeralGpsLocation: UserLocation | null = null;

export type GeolocationErrorCode =
  | 'UNSUPPORTED'
  | 'PERMISSION_DENIED'
  | 'POSITION_UNAVAILABLE'
  | 'TIMEOUT'
  | 'INVALID_COORDINATES'
  | 'UNKNOWN';

export class GeolocationDetectionError extends Error {
  code: GeolocationErrorCode;

  constructor(code: GeolocationErrorCode, message: string) {
    super(message);
    this.name = 'GeolocationDetectionError';
    this.code = code;
  }
}

export function loadSavedUserLocation(): UserLocation {
  if (ephemeralGpsLocation) {
    return ephemeralGpsLocation;
  }
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.storageKeys.userLocation);
    if (!raw) return DEFAULT_USER_LOCATION;
    const parsed = JSON.parse(raw) as UserLocation;
    // Privacy safeguard: never reload previously persisted precise GPS coordinates from disk
    if (parsed && parsed.source === 'gps') {
      window.localStorage.removeItem(APP_CONFIG.storageKeys.userLocation);
      return DEFAULT_USER_LOCATION;
    }
    if (parsed && typeof parsed.label === 'string' && typeof parsed.isReliable === 'boolean') {
      return parsed;
    }
    return DEFAULT_USER_LOCATION;
  } catch {
    return DEFAULT_USER_LOCATION;
  }
}

export function saveUserLocation(location: UserLocation): void {
  try {
    if (location.source === 'gps') {
      // Keep precise GPS strictly in memory for the current session only
      ephemeralGpsLocation = location;
    } else {
      ephemeralGpsLocation = null;
      if (location.source === 'unset') {
        window.localStorage.removeItem(APP_CONFIG.storageKeys.userLocation);
      } else {
        window.localStorage.setItem(APP_CONFIG.storageKeys.userLocation, JSON.stringify(location));
      }
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(LOCATION_CHANGE_EVENT));
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearSavedUserLocation(): UserLocation {
  ephemeralGpsLocation = null;
  saveUserLocation(UNSET_USER_LOCATION);
  return UNSET_USER_LOCATION;
}

export function subscribeToLocationUpdates(callback: () => void): () => void {
  window.addEventListener(LOCATION_CHANGE_EVENT, callback);
  return () => window.removeEventListener(LOCATION_CHANGE_EVENT, callback);
}

/**
 * Builds a reliable UserLocation from a selected Indian State/UT, District, and City.
 */
export function buildLocationFromSelection(
  stateName: string,
  districtName: string,
  cityName: string
): UserLocation | null {
  const stateObj = INDIA_STATES_AND_UTS.find((s) => s.name === stateName);
  if (!stateObj) return null;

  const districtObj =
    stateObj.districts.find((d) => d.name === districtName) ?? stateObj.districts[0];
  if (!districtObj) return null;

  const cityObj =
    districtObj.cities.find((c) => c.name === cityName) ?? districtObj.cities[0];
  if (!cityObj) return null;

  return {
    label: `${cityObj.name}, ${stateObj.name}`,
    state: stateObj.name,
    district: districtObj.name,
    city: cityObj.name,
    coordinates: cityObj.coordinates,
    source: 'selector',
    isReliable: true,
  };
}

/**
 * Resolves a user-typed query across all 28 Indian States & 8 UTs (cities, districts, states)
 * or manual "lat, lng" coordinates.
 */
export function resolveManualLocationInput(query: string): UserLocation | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const coords = parseManualCoordinates(trimmed);
  if (coords) {
    return {
      label: `Custom Coordinates (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
      state: '',
      district: 'Manual Coordinates',
      city: '',
      coordinates: coords,
      source: 'manual',
      isReliable: true,
    };
  }

  const lower = trimmed.toLowerCase();

  // 1. Exact or partial match on city name across India
  for (const state of INDIA_STATES_AND_UTS) {
    for (const district of state.districts) {
      for (const city of district.cities) {
        if (city.name.toLowerCase().includes(lower)) {
          return {
            label: `${city.name}, ${state.name}`,
            state: state.name,
            district: district.name,
            city: city.name,
            coordinates: city.coordinates,
            source: 'selector',
            isReliable: true,
          };
        }
      }
    }
  }

  // 2. Match on district name
  for (const state of INDIA_STATES_AND_UTS) {
    for (const district of state.districts) {
      if (district.name.toLowerCase().includes(lower)) {
        const primaryCity = district.cities[0];
        if (primaryCity) {
          return {
            label: `${primaryCity.name}, ${state.name}`,
            state: state.name,
            district: district.name,
            city: primaryCity.name,
            coordinates: primaryCity.coordinates,
            source: 'selector',
            isReliable: true,
          };
        }
      }
    }
  }

  // 3. Match on state or Union Territory name
  const matchedState = INDIA_STATES_AND_UTS.find(
    (s) => s.name.toLowerCase().includes(lower) || s.code.toLowerCase() === lower
  );
  if (matchedState && matchedState.districts[0]?.cities[0]) {
    const firstDistrict = matchedState.districts[0];
    const firstCity = firstDistrict.cities[0];
    return {
      label: `${firstCity.name}, ${matchedState.name}`,
      state: matchedState.name,
      district: firstDistrict.name,
      city: firstCity.name,
      coordinates: firstCity.coordinates,
      source: 'selector',
      isReliable: true,
    };
  }

  return null;
}

/**
 * Requests browser Geolocation API coordinates ONLY when explicitly triggered by user action.
 * Never assumes a fallback coordinate or silently requests permission.
 */
export function requestBrowserLocation(
  geolocationApi?: Pick<Geolocation, 'getCurrentPosition'>
): Promise<UserLocation> {
  return new Promise((resolve, reject) => {
    const geo =
      geolocationApi ??
      (typeof navigator !== 'undefined' && 'geolocation' in navigator
        ? navigator.geolocation
        : undefined);

    if (!geo || typeof geo.getCurrentPosition !== 'function') {
      reject(
        new GeolocationDetectionError(
          'UNSUPPORTED',
          'Browser location services are unavailable on this device or browser. You can still select your State, District, and City manually.'
        )
      );
      return;
    }

    geo.getCurrentPosition(
      (position) => {
        const lat = position?.coords?.latitude;
        const lng = position?.coords?.longitude;
        if (
          typeof lat !== 'number' ||
          typeof lng !== 'number' ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          lat < -90 ||
          lat > 90 ||
          lng < -180 ||
          lng > 180
        ) {
          reject(
            new GeolocationDetectionError(
              'INVALID_COORDINATES',
              'Your browser returned invalid coordinates. Please try again or choose your location manually.'
            )
          );
          return;
        }

        const rawAccuracy = position.coords.accuracy;
        const accuracyMeters =
          typeof rawAccuracy === 'number' && Number.isFinite(rawAccuracy) && rawAccuracy > 0
            ? Math.round(rawAccuracy)
            : undefined;

        resolve({
          label: 'Current Location (Browser GPS)',
          state: '',
          district: 'Detected via Browser Geolocation',
          city: '',
          coordinates: {
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
          },
          source: 'gps',
          isReliable: true,
          accuracyMeters,
          detectedAt: new Date().toISOString(),
        });
      },
      (error) => {
        const code = error?.code;
        if (code === 1 || code === error?.PERMISSION_DENIED) {
          reject(
            new GeolocationDetectionError(
              'PERMISSION_DENIED',
              'Location permission was denied. Allow location access in your browser settings and try again, or select your State, District, and City manually.'
            )
          );
          return;
        }
        if (code === 2 || code === error?.POSITION_UNAVAILABLE) {
          reject(
            new GeolocationDetectionError(
              'POSITION_UNAVAILABLE',
              'Your current location is temporarily unavailable from your device or network. Check GPS/location services or select your location manually.'
            )
          );
          return;
        }
        if (code === 3 || code === error?.TIMEOUT) {
          reject(
            new GeolocationDetectionError(
              'TIMEOUT',
              'Location detection timed out before a GPS fix was obtained. Move to an open area and try again, or select your location manually.'
            )
          );
          return;
        }
        reject(
          new GeolocationDetectionError(
            'UNKNOWN',
            'Unable to detect your current location. Please try again or choose your State, District, and City manually.'
          )
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  });
}
