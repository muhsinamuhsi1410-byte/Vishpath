import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Database,
  Map as MapIcon,
  PhoneCall,
  RotateCcw,
  Search,
} from 'lucide-react';
import { DataSourceNoticeBanner } from '../components/DataSourceNoticeBanner';
import { HospitalCard } from '../components/HospitalCard';
import { LocationSelector } from '../components/LocationSelector';
import { APP_CONFIG } from '../data/appConfig';
import { INDIA_STATES_AND_UTS } from '../data/indiaLocationsData';
import { useHospitals } from '../hooks/useHospitals';
import { useUserLocation } from '../hooks/useUserLocation';
import type {
  AntivenomStockStatus,
  EmergencyDepartmentStatus,
  EmergencyVerificationStatus,
} from '../types';

type StockFilter = 'ALL' | AntivenomStockStatus;
type EmergencyFilter = 'ALL' | EmergencyDepartmentStatus;
type VerificationFilter = 'ALL' | EmergencyVerificationStatus;
type SortMode = 'distance' | 'availability' | 'state';

const FILTER_OPTIONS: { value: StockFilter; label: string }[] = [
  { value: 'ALL', label: 'All Stock Statuses' },
  { value: 'Available', label: 'Available' },
  { value: 'Unavailable', label: 'Unavailable' },
  { value: 'Verification expired', label: 'Verification expired' },
  { value: 'Unknown', label: 'Unknown' },
];

const EMERGENCY_OPTIONS: { value: EmergencyFilter; label: string }[] = [
  { value: 'ALL', label: 'All Emergency Levels' },
  { value: '24/7 Emergency Department', label: '24/7 Emergency Department' },
  { value: 'Daytime Emergency Department', label: 'Daytime Emergency Department' },
  { value: 'Stabilization / Referral Unit', label: 'Stabilization / Referral Unit' },
  { value: 'Emergency Status Unspecified', label: 'Emergency Status Unspecified' },
];

const AVAILABILITY_WEIGHT: Record<AntivenomStockStatus, number> = {
  Available: 0,
  'Verification expired': 1,
  Unknown: 2,
  Unavailable: 3,
};

/**
 * India-Wide Verified Hospital Finder Page:
 * Displays ONLY source-verified real hospital records organized by State, District,
 * and City. Never invents placeholder results when records are unavailable.
 */
export const HospitalFinderPage: React.FC = () => {
  const locationBoxRef = useRef<HTMLDivElement | null>(null);
  const {
    userLocation,
    isLocating,
    locationError,
    setUserLocation,
    selectStateDistrictCity,
    clearUserLocation,
    applyManualQuery,
    detectCurrentLocation,
  } = useUserLocation();

  const { hospitals } = useHospitals(userLocation);

  const [stateFilter, setStateFilter] = useState<string>(userLocation.state || 'ALL');
  const [districtFilter, setDistrictFilter] = useState<string>(userLocation.district || 'ALL');
  const [cityFilter, setCityFilter] = useState<string>('ALL');
  const [emergencyFilter, setEmergencyFilter] = useState<EmergencyFilter>('ALL');
  const [verificationFilter, setVerificationFilter] = useState<VerificationFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StockFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('distance');
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  // Keep state/district filter aligned when the user selects a new state/district in LocationSelector
  useEffect(() => {
    if (userLocation.source === 'selector' && userLocation.state) {
      setStateFilter(userLocation.state);
      setDistrictFilter(userLocation.district || 'ALL');
      setCityFilter('ALL');
    }
  }, [userLocation.source, userLocation.state, userLocation.district]);

  const availableDistricts = useMemo(() => {
    if (stateFilter === 'ALL') return [];
    const stateObj = INDIA_STATES_AND_UTS.find((s) => s.name === stateFilter);
    const fromDirectory = stateObj ? stateObj.districts.map((d) => d.name) : [];
    const fromHospitals = hospitals
      .filter((h) => h.state === stateFilter)
      .map((h) => h.district);
    return Array.from(new Set([...fromDirectory, ...fromHospitals])).sort();
  }, [stateFilter, hospitals]);

  const availableCities = useMemo(() => {
    if (stateFilter === 'ALL') return [];
    const stateObj = INDIA_STATES_AND_UTS.find((s) => s.name === stateFilter);
    const fromDirectory = stateObj
      ? stateObj.districts
          .filter((d) => districtFilter === 'ALL' || d.name === districtFilter)
          .flatMap((d) => d.cities.map((c) => c.name))
      : [];
    const fromHospitals = hospitals
      .filter(
        (h) =>
          h.state === stateFilter &&
          (districtFilter === 'ALL' || h.district === districtFilter)
      )
      .map((h) => h.city);
    return Array.from(new Set([...fromDirectory, ...fromHospitals])).sort();
  }, [stateFilter, districtFilter, hospitals]);

  const locationAndSearchFiltered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return hospitals.filter((hospital) => {
      if (stateFilter !== 'ALL' && hospital.state !== stateFilter) return false;
      if (districtFilter !== 'ALL' && hospital.district !== districtFilter) return false;
      if (cityFilter !== 'ALL' && hospital.city !== cityFilter) return false;
      if (emergencyFilter !== 'ALL' && hospital.emergencyDepartment !== emergencyFilter) return false;
      if (
        verificationFilter !== 'ALL' &&
        hospital.emergencyVerificationStatus !== verificationFilter
      ) {
        return false;
      }
      if (!query) return true;
      return (
        hospital.name.toLowerCase().includes(query) ||
        hospital.facilityId.toLowerCase().includes(query) ||
        hospital.state.toLowerCase().includes(query) ||
        hospital.district.toLowerCase().includes(query) ||
        hospital.city.toLowerCase().includes(query) ||
        hospital.address.toLowerCase().includes(query) ||
        (hospital.pincode && hospital.pincode.toLowerCase().includes(query)) ||
        hospital.dataSource.toLowerCase().includes(query)
      );
    });
  }, [
    hospitals,
    stateFilter,
    districtFilter,
    cityFilter,
    emergencyFilter,
    verificationFilter,
    searchQuery,
  ]);

  const counts = useMemo(() => {
    return {
      ALL: locationAndSearchFiltered.length,
      Available: locationAndSearchFiltered.filter((h) => h.stock.status === 'Available').length,
      Unavailable: locationAndSearchFiltered.filter((h) => h.stock.status === 'Unavailable').length,
      'Verification expired': locationAndSearchFiltered.filter(
        (h) => h.stock.status === 'Verification expired'
      ).length,
      Unknown: locationAndSearchFiltered.filter((h) => h.stock.status === 'Unknown').length,
    };
  }, [locationAndSearchFiltered]);

  const filteredHospitals = useMemo(() => {
    return locationAndSearchFiltered
      .filter((hospital) => statusFilter === 'ALL' || hospital.stock.status === statusFilter)
      .sort((a, b) => {
        if (sortMode === 'state') {
          return `${a.state} ${a.district} ${a.city} ${a.name}`.localeCompare(
            `${b.state} ${b.district} ${b.city} ${b.name}`
          );
        }
        if (sortMode === 'availability') {
          const weightDiff =
            AVAILABILITY_WEIGHT[a.stock.status] - AVAILABILITY_WEIGHT[b.stock.status];
          if (weightDiff !== 0) return weightDiff;
        }
        if (a.straightLineDistanceKm !== null && b.straightLineDistanceKm !== null) {
          return a.straightLineDistanceKm - b.straightLineDistanceKm;
        }
        if (a.straightLineDistanceKm !== null) return -1;
        if (b.straightLineDistanceKm !== null) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [locationAndSearchFiltered, statusFilter, sortMode]);

  const handleStateFilterChange = (nextState: string) => {
    setStateFilter(nextState);
    setDistrictFilter('ALL');
    setCityFilter('ALL');
  };

  const handleDistrictFilterChange = (nextDistrict: string) => {
    setDistrictFilter(nextDistrict);
    setCityFilter('ALL');
  };

  const resetFilters = () => {
    setStateFilter('ALL');
    setDistrictFilter('ALL');
    setCityFilter('ALL');
    setEmergencyFilter('ALL');
    setVerificationFilter('ALL');
    setStatusFilter('ALL');
    setSearchQuery('');
    setSortMode('distance');
  };

  const handleSearchAnotherLocation = () => {
    resetFilters();
    setShowLocationPicker(true);
    setTimeout(() => {
      locationBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById('vishpath-state-select')?.focus();
    }, 50);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Compact Emergency Warning */}
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-3 text-red-950 text-sm font-semibold"
      >
        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
        <p>{APP_CONFIG.urgentDelayWarning}</p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
            Find Nearby Hospitals
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Verified hospital records across all Indian States and Union Territories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowLocationPicker((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-navy-900 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <span>
              {userLocation.isReliable
                ? `Location: ${userLocation.label}`
                : showLocationPicker
                  ? 'Hide Location Picker'
                  : 'Set Your Location / GPS'}
            </span>
          </button>

          <Link
            to="/map"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors whitespace-nowrap"
          >
            <MapIcon className="w-4 h-4" aria-hidden="true" />
            <span>Open Map</span>
          </Link>
        </div>
      </div>

      {/* Collapsible India-Wide Location Selector */}
      {showLocationPicker && (
        <div ref={locationBoxRef}>
          <LocationSelector
            userLocation={userLocation}
            isLocating={isLocating}
            locationError={locationError}
            onSelectPreset={setUserLocation}
            onSelectStateDistrictCity={selectStateDistrictCity}
            onClearLocation={clearUserLocation}
            onApplyManualQuery={applyManualQuery}
            onDetectCurrentLocation={detectCurrentLocation}
            compact
          />
        </div>
      )}

      <DataSourceNoticeBanner compact showStaffLink />

      {/* Filters: State, District, City, Emergency Department & 4-State Antivenom Stock */}
      <section
        aria-label="Filter verified hospitals across India"
        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label
              htmlFor="finder-state-filter"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Filter by State / UT
            </label>
            <select
              id="finder-state-filter"
              value={stateFilter}
              onChange={(e) => handleStateFilterChange(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
            >
              <option value="ALL">All Indian States &amp; UTs</option>
              <optgroup label="States (28)">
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
              htmlFor="finder-district-filter"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              District
            </label>
            <select
              id="finder-district-filter"
              value={districtFilter}
              onChange={(e) => handleDistrictFilterChange(e.target.value)}
              disabled={stateFilter === 'ALL'}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
            >
              <option value="ALL">
                {stateFilter === 'ALL' ? 'Select a State first' : 'All Districts'}
              </option>
              {availableDistricts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="finder-city-filter"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              City / Town
            </label>
            <select
              id="finder-city-filter"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              disabled={stateFilter === 'ALL'}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
            >
              <option value="ALL">
                {stateFilter === 'ALL' ? 'Select a State first' : 'All Cities'}
              </option>
              {availableCities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="finder-emergency-filter"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Emergency Department
            </label>
            <select
              id="finder-emergency-filter"
              value={emergencyFilter}
              onChange={(e) => setEmergencyFilter(e.target.value as EmergencyFilter)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
            >
              {EMERGENCY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="finder-verification-filter"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Verification Level
            </label>
            <select
              id="finder-verification-filter"
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value as VerificationFilter)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
            >
              <option value="ALL">All Verified Sources</option>
              <option value="INDEPENDENTLY_VERIFIED">Independently Verified Emergency</option>
              <option value="REGISTERED_ONLY">Officially Registered Only</option>
            </select>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter by verified antivenom stock status"
            className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = statusFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setStatusFilter(option.value)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-navy-900 font-semibold shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <span>{option.label}</span>
                  <span className="ml-1.5 font-mono text-xs text-slate-500 tabular-nums">
                    ({counts[option.value]})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search hospital, facility ID, city, or source..."
                aria-label="Search hospital name, facility ID, pincode, city, district, state, or source"
                className="w-full sm:w-64 min-h-[42px] pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
              />
            </div>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort hospitals"
              className="min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-800 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
            >
              <option value="distance">Sort: Nearest First</option>
              <option value="availability">Sort: Staff-Confirmed Available First</option>
              <option value="state">Sort: By State &amp; City (A–Z)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Results List or Mandatory Honest Empty State */}
      {filteredHospitals.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 text-center space-y-4">
          <p className="text-base sm:text-lg font-bold text-navy-900">
            {APP_CONFIG.noVerifiedRecordsMessage}
          </p>
          <p className="text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed">
            {hospitals.length === 0
              ? 'No official hospital directory records have been imported into this browser yet, and no live government healthcare API is currently connected. In an emergency, call 108 or 112 immediately.'
              : 'No verified hospital records match your selected district or filter criteria. Try searching another location or resetting filters.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleSearchAnotherLocation}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Search Another Location</span>
            </button>

            <a
              href={`tel:${APP_CONFIG.emergencyHelpline.ambulanceNumber}`}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              <span>Call 108 Ambulance</span>
            </a>

            <Link
              to="/staff"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-navy-900 text-sm font-semibold hover:bg-slate-50 transition-colors"
            >
              <Database className="w-4 h-4" aria-hidden="true" />
              <span>Import Verified Official Directory</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-600">
            <p>
              Showing{' '}
              <span className="font-mono font-semibold text-navy-900 tabular-nums">
                {filteredHospitals.length}
              </span>{' '}
              of{' '}
              <span className="font-mono font-semibold text-navy-900 tabular-nums">
                {hospitals.length}
              </span>{' '}
              source-verified hospital record{hospitals.length === 1 ? '' : 's'}
            </p>
            {(stateFilter !== 'ALL' ||
              emergencyFilter !== 'ALL' ||
              verificationFilter !== 'ALL' ||
              statusFilter !== 'ALL' ||
              searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-navy-800 hover:underline cursor-pointer"
              >
                Clear all filters
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredHospitals.map((hospital) => (
              <HospitalCard key={hospital.id} hospital={hospital} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
