import { APP_CONFIG } from '../data/appConfig';
import { INDIA_STATES_AND_UTS } from '../data/indiaLocationsData';
import {
  DEFAULT_USER_LOCATION,
  UNSET_USER_LOCATION,
} from '../data/userLocationsData';
import type { UserLocation } from '../types';
import { parseManualCoordinates } from '../utils/validation';

const LOCATION_CHANGE_EVENT = 'vishpath:location-updated';

export function loadSavedUserLocation(): UserLocation {
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.storageKeys.userLocation);
    if (!raw) return DEFAULT_USER_LOCATION;
    const parsed = JSON.parse(raw) as UserLocation;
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
    window.localStorage.setItem(APP_CONFIG.storageKeys.userLocation, JSON.stringify(location));
    window.dispatchEvent(new CustomEvent(LOCATION_CHANGE_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function clearSavedUserLocation(): UserLocation {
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
 * Requests browser Geolocation API coordinates with user permission and clear error messages.
 */
export function requestBrowserLocation(): Promise<UserLocation> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(
        new Error(
          'Browser GPS detection is unavailable on this device. Select your State, District, and City below.'
        )
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          label: 'Current GPS Location',
          state: '',
          district: 'Detected via Browser GPS',
          city: '',
          coordinates: {
            lat: Number(position.coords.latitude.toFixed(5)),
            lng: Number(position.coords.longitude.toFixed(5)),
          },
          source: 'gps',
          isReliable: true,
        });
      },
      (error) => {
        switch (error.code) {
          case error.PERMISSION_DENIED:
            reject(
              new Error(
                'Location permission was denied. Please choose your State, District, and City below or enter coordinates.'
              )
            );
            break;
          case error.POSITION_UNAVAILABLE:
            reject(
              new Error(
                'Current GPS position is unavailable. Select your State, District, and City below.'
              )
            );
            break;
          case error.TIMEOUT:
            reject(
              new Error(
                'Location detection timed out. Try again or select your State, District, and City manually.'
              )
            );
            break;
          default:
            reject(
              new Error('Unable to detect current location. Choose your State and City below.')
            );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });
}
