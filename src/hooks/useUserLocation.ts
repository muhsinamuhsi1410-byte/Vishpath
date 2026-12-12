import { useCallback, useEffect, useState } from 'react';
import {
  buildLocationFromSelection,
  clearSavedUserLocation,
  loadSavedUserLocation,
  requestBrowserLocation,
  resolveManualLocationInput,
  saveUserLocation,
  subscribeToLocationUpdates,
} from '../services/locationService';
import type { UserLocation } from '../types';

export function useUserLocation() {
  const [userLocation, setUserLocationState] = useState<UserLocation>(() =>
    loadSavedUserLocation()
  );
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeToLocationUpdates(() => {
      setUserLocationState(loadSavedUserLocation());
    });
  }, []);

  const setUserLocation = useCallback((next: UserLocation) => {
    setLocationError(null);
    saveUserLocation(next);
    setUserLocationState(next);
  }, []);

  const selectStateDistrictCity = useCallback(
    (stateName: string, districtName: string, cityName: string): boolean => {
      const built = buildLocationFromSelection(stateName, districtName, cityName);
      if (!built) {
        setLocationError('Please choose a valid Indian State/UT, District, and City.');
        return false;
      }
      setUserLocation(built);
      return true;
    },
    [setUserLocation]
  );

  const clearUserLocation = useCallback(() => {
    setLocationError(null);
    const cleared = clearSavedUserLocation();
    setUserLocationState(cleared);
  }, []);

  const applyManualQuery = useCallback(
    (query: string): boolean => {
      const resolved = resolveManualLocationInput(query);
      if (!resolved) {
        setLocationError(
          'Enter any Indian State/UT, district, or city (e.g., Kochi, Bhubaneswar, Chennai, Pune, Delhi) or latitude, longitude (e.g., 9.9312, 76.2673).'
        );
        return false;
      }
      setUserLocation(resolved);
      return true;
    },
    [setUserLocation]
  );

  const detectCurrentLocation = useCallback(async (): Promise<boolean> => {
    setIsLocating(true);
    setLocationError(null);
    try {
      const detected = await requestBrowserLocation();
      saveUserLocation(detected);
      setUserLocationState(detected);
      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to determine your current location.';
      setLocationError(message);
      return false;
    } finally {
      setIsLocating(false);
    }
  }, []);

  return {
    userLocation,
    isLocating,
    locationError,
    setLocationError,
    setUserLocation,
    selectStateDistrictCity,
    clearUserLocation,
    applyManualQuery,
    detectCurrentLocation,
  };
}
