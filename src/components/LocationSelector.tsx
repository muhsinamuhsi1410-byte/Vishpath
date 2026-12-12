import React, { useEffect, useMemo, useState } from 'react';
import { Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import { INDIA_STATES_AND_UTS } from '../data/indiaLocationsData';
import { PRESET_USER_LOCATIONS } from '../data/userLocationsData';
import type { UserLocation } from '../types';
import { formatCoords } from '../utils/formatters';

interface LocationSelectorProps {
  userLocation: UserLocation;
  isLocating: boolean;
  locationError: string | null;
  onSelectPreset: (location: UserLocation) => void;
  onSelectStateDistrictCity: (state: string, district: string, city: string) => boolean;
  onClearLocation?: () => void;
  onApplyManualQuery: (query: string) => boolean;
  onDetectCurrentLocation: () => Promise<boolean>;
  onLocationConfirmed?: () => void;
  compact?: boolean;
}

/**
 * India-wide location selector supporting:
 * 1. All 28 Indian States and 8 Union Territories (cascading State -> District -> City)
 * 2. Browser GPS detection with explicit user permission
 * 3. Quick city/state/coordinate search and preset shortcuts
 */
export const LocationSelector: React.FC<LocationSelectorProps> = ({
  userLocation,
  isLocating,
  locationError,
  onSelectPreset,
  onSelectStateDistrictCity,
  onClearLocation,
  onApplyManualQuery,
  onDetectCurrentLocation,
  onLocationConfirmed,
  compact = false,
}) => {
  const [query, setQuery] = useState('');
  const [selectedState, setSelectedState] = useState<string>(userLocation.state || 'Kerala');
  const [selectedDistrict, setSelectedDistrict] = useState<string>(userLocation.district || '');
  const [selectedCity, setSelectedCity] = useState<string>(userLocation.city || '');

  // Keep dropdowns synchronized when location changes via presets or search
  useEffect(() => {
    if (userLocation.state) {
      setSelectedState(userLocation.state);
      setSelectedDistrict(userLocation.district);
      setSelectedCity(userLocation.city);
    }
  }, [userLocation.state, userLocation.district, userLocation.city]);

  const activeStateObj = useMemo(
    () => INDIA_STATES_AND_UTS.find((s) => s.name === selectedState) ?? INDIA_STATES_AND_UTS[0],
    [selectedState]
  );

  const districtOptions = activeStateObj?.districts ?? [];

  const activeDistrictObj = useMemo(
    () =>
      districtOptions.find((d) => d.name === selectedDistrict) ?? districtOptions[0],
    [districtOptions, selectedDistrict]
  );

  const cityOptions = activeDistrictObj?.cities ?? [];

  const handleStateChange = (nextStateName: string) => {
    setSelectedState(nextStateName);
    const stateObj = INDIA_STATES_AND_UTS.find((s) => s.name === nextStateName);
    const firstDistrict = stateObj?.districts[0];
    const firstCity = firstDistrict?.cities[0];
    if (stateObj && firstDistrict && firstCity) {
      setSelectedDistrict(firstDistrict.name);
      setSelectedCity(firstCity.name);
      onSelectStateDistrictCity(stateObj.name, firstDistrict.name, firstCity.name);
      onLocationConfirmed?.();
    }
  };

  const handleDistrictChange = (nextDistrictName: string) => {
    setSelectedDistrict(nextDistrictName);
    const distObj = districtOptions.find((d) => d.name === nextDistrictName);
    const firstCity = distObj?.cities[0];
    if (activeStateObj && distObj && firstCity) {
      setSelectedCity(firstCity.name);
      onSelectStateDistrictCity(activeStateObj.name, distObj.name, firstCity.name);
      onLocationConfirmed?.();
    }
  };

  const handleCityChange = (nextCityName: string) => {
    setSelectedCity(nextCityName);
    if (activeStateObj && activeDistrictObj) {
      onSelectStateDistrictCity(activeStateObj.name, activeDistrictObj.name, nextCityName);
      onLocationConfirmed?.();
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onApplyManualQuery(query);
    if (ok) {
      setQuery('');
      onLocationConfirmed?.();
    }
  };

  const handleUseCurrent = async () => {
    const ok = await onDetectCurrentLocation();
    if (ok) {
      onLocationConfirmed?.();
    }
  };

  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white ${
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 mb-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-navy-900">Your Location (India-Wide)</p>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1 font-medium text-navy-800">
              <MapPin className="w-3.5 h-3.5 text-navy-700 shrink-0" aria-hidden="true" />
              {userLocation.label}
            </span>
            {userLocation.isReliable && userLocation.coordinates ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {formatCoords(userLocation.coordinates.lat, userLocation.coordinates.lng)}
                </span>
              </>
            ) : (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-xs text-amber-800">
                  Distance hidden until location is set
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleUseCurrent}
            disabled={isLocating}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3.5 py-2 rounded-lg border border-navy-200 bg-navy-50 text-navy-900 text-xs sm:text-sm font-semibold hover:bg-navy-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLocating ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isLocating ? 'Detecting...' : 'Use Current Location'}</span>
          </button>

          {onClearLocation && userLocation.isReliable && (
            <button
              type="button"
              onClick={onClearLocation}
              title="Clear selected location"
              className="inline-flex items-center justify-center min-h-[42px] min-w-[42px] rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 hover:text-navy-900 transition-colors cursor-pointer"
              aria-label="Clear selected location"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Cascading State/UT -> District -> City Selector (All 28 States & 8 UTs) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label
            htmlFor="vishpath-state-select"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            State / Union Territory
          </label>
          <select
            id="vishpath-state-select"
            value={activeStateObj?.name ?? ''}
            onChange={(e) => handleStateChange(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
          >
            <optgroup label="Indian States (28)">
              {INDIA_STATES_AND_UTS.filter((s) => s.type === 'State').map((s) => (
                <option key={s.code} value={s.name}>
                  {s.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Union Territories (8)">
              {INDIA_STATES_AND_UTS.filter((s) => s.type === 'Union Territory').map((s) => (
                <option key={s.code} value={s.name}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div>
          <label
            htmlFor="vishpath-district-select"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            District
          </label>
          <select
            id="vishpath-district-select"
            value={activeDistrictObj?.name ?? ''}
            onChange={(e) => handleDistrictChange(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
          >
            {districtOptions.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="vishpath-city-select"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            City / Town
          </label>
          <select
            id="vishpath-city-select"
            value={
              cityOptions.some((c) => c.name === selectedCity)
                ? selectedCity
                : cityOptions[0]?.name ?? ''
            }
            onChange={(e) => handleCityChange(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
          >
            {cityOptions.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick Search / Manual Coordinates Input */}
      <form onSubmit={handleManualSubmit} className="mt-3 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="vishpath-location-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Or type any Indian city/state (e.g., Kochi, Odisha, Delhi) or lat, lng"
            aria-label="Search Indian city, state, or enter coordinates"
            className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
          />
        </div>
        <button
          type="submit"
          className="min-h-[42px] px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Set Location
        </button>
      </form>

      {locationError && (
        <p role="alert" className="mt-2.5 text-xs sm:text-sm text-red-700 font-medium">
          {locationError}
        </p>
      )}

      {/* Quick Regional Presets */}
      <div className="mt-3.5 pt-3 border-t border-slate-100">
        <p className="text-xs font-medium text-slate-500 mb-2">
          Quick Regional Presets:
        </p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick Indian cities">
          {PRESET_USER_LOCATIONS.map((preset) => {
            const isActive =
              userLocation.isReliable &&
              userLocation.city === preset.city &&
              userLocation.state === preset.state;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  onSelectPreset(preset);
                  onLocationConfirmed?.();
                }}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-navy-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {preset.city}, {preset.state}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
