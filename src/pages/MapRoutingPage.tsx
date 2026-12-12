import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Database,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  RotateCcw,
  Route,
} from 'lucide-react';
import { DataSourceNoticeBanner } from '../components/DataSourceNoticeBanner';
import { HospitalMap } from '../components/HospitalMap';
import { LocationSelector } from '../components/LocationSelector';
import { StockStatusIndicator } from '../components/StockStatusIndicator';
import { APP_CONFIG } from '../data/appConfig';
import { INDIA_STATES_AND_UTS } from '../data/indiaLocationsData';
import { useHospitals } from '../hooks/useHospitals';
import { useUserLocation } from '../hooks/useUserLocation';
import { buildOsmDirectionsUrl, fetchOpenStreetMapRoute } from '../services/routingService';
import type { RouteFallbackInfo } from '../types';
import { formatDistanceKm, formatTimestamp, toTelHref } from '../utils/formatters';

/**
 * Interactive Leaflet + OpenStreetMap Map & Routing Page (Real-Data-Only):
 * Plots ONLY verified hospital coordinates, never fabricates pins or routes,
 * and shows the mandatory unavailable message when no verified records exist.
 */
export const MapRoutingPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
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
  const initialParamId = searchParams.get('hospital');

  const [stateFilter, setStateFilter] = useState<string>(userLocation.state || 'ALL');
  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(
    () => initialParamId ?? hospitals[0]?.id ?? null
  );
  const [routeInfo, setRouteInfo] = useState<RouteFallbackInfo | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  useEffect(() => {
    if (userLocation.source === 'selector' && userLocation.state) {
      setStateFilter(userLocation.state);
    }
  }, [userLocation.source, userLocation.state]);

  const visibleHospitals = useMemo(() => {
    if (stateFilter === 'ALL') return hospitals;
    return hospitals.filter((h) => h.state === stateFilter);
  }, [hospitals, stateFilter]);

  useEffect(() => {
    if (initialParamId && hospitals.some((h) => h.id === initialParamId)) {
      setSelectedHospitalId(initialParamId);
      return;
    }
    if (
      visibleHospitals.length > 0 &&
      !visibleHospitals.some((h) => h.id === selectedHospitalId)
    ) {
      setSelectedHospitalId(visibleHospitals[0].id);
    } else if (visibleHospitals.length === 0) {
      setSelectedHospitalId(null);
    }
  }, [initialParamId, hospitals, visibleHospitals, selectedHospitalId]);

  const selectedHospital = useMemo(
    () =>
      visibleHospitals.find((h) => h.id === selectedHospitalId) ??
      hospitals.find((h) => h.id === selectedHospitalId) ??
      visibleHospitals[0] ??
      null,
    [visibleHospitals, hospitals, selectedHospitalId]
  );

  useEffect(() => {
    setRouteInfo(null);
  }, [userLocation.coordinates?.lat, userLocation.coordinates?.lng, selectedHospital?.id]);

  const handleSelectHospital = (hospitalId: string) => {
    setSelectedHospitalId(hospitalId);
    setSearchParams({ hospital: hospitalId }, { replace: true });
  };

  const handleFetchOsmRoute = async () => {
    if (!selectedHospital) return;
    setIsLoadingRoute(true);
    try {
      const result = await fetchOpenStreetMapRoute(
        userLocation.coordinates,
        selectedHospital.coordinates,
        `${selectedHospital.name}, ${selectedHospital.city}, ${selectedHospital.state}, India`
      );
      setRouteInfo(result);
    } finally {
      setIsLoadingRoute(false);
    }
  };

  const handleSearchAnotherLocation = () => {
    setStateFilter('ALL');
    setShowLocationPicker(true);
    setTimeout(() => {
      locationBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById('vishpath-state-select')?.focus();
    }, 50);
  };

  const osmDirectionsUrl = selectedHospital
    ? buildOsmDirectionsUrl(
        userLocation.coordinates,
        selectedHospital.coordinates,
        `${selectedHospital.name}, ${selectedHospital.city}, ${selectedHospital.state}, India`
      )
    : 'https://www.openstreetmap.org/directions';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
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
            Hospital Map &amp; Routing
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            OpenStreetMap plotting verified hospital coordinates only—no fictional pins or routes.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <button
            type="button"
            onClick={() => setShowLocationPicker((prev) => !prev)}
            className="inline-flex items-center justify-center min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-navy-900 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {userLocation.isReliable
              ? `Location: ${userLocation.label}`
              : showLocationPicker
                ? 'Hide Location Picker'
                : 'Set Location / GPS'}
          </button>

          <div className="w-full sm:w-60">
            <label
              htmlFor="map-state-filter"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              State / UT
            </label>
            <select
              id="map-state-filter"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
            >
              <option value="ALL">All Verified Records ({hospitals.length})</option>
              {INDIA_STATES_AND_UTS.map((s) => (
                <option key={s.code} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Map Column */}
        <div className="lg:col-span-8 space-y-4">
          <HospitalMap
            userCoords={userLocation.coordinates}
            userLabel={userLocation.label}
            hospitals={visibleHospitals}
            selectedHospitalId={selectedHospital?.id ?? null}
            onSelectHospital={handleSelectHospital}
            routeGeometry={routeInfo?.available ? routeInfo.geometry : undefined}
            heightClassName="h-[420px] lg:h-[580px]"
          />

          {selectedHospital ? (
            <section
              aria-labelledby="selected-hospital-routing-heading"
              className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">
                    {selectedHospital.city}, {selectedHospital.district}, {selectedHospital.state} ·
                    Source: {selectedHospital.dataSource}
                  </p>
                  <h2
                    id="selected-hospital-routing-heading"
                    className="text-lg sm:text-xl font-bold text-navy-900 mt-0.5"
                  >
                    {selectedHospital.name}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1 flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{selectedHospital.address}</span>
                  </p>
                </div>

                <div className="sm:text-right shrink-0">
                  <StockStatusIndicator
                    status={selectedHospital.stock.status}
                    quantityVials={selectedHospital.stock.quantityVials}
                    size="sm"
                  />
                  <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                    {selectedHospital.stock.lastVerifiedAt
                      ? `Verified: ${formatTimestamp(selectedHospital.stock.lastVerifiedAt)}`
                      : 'No stock verification recorded'}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                {routeInfo?.available && routeInfo.distanceKm && routeInfo.durationMinutes ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-emerald-900">
                        OpenStreetMap Road Route ({routeInfo.provider})
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-navy-900 font-mono tabular-nums">
                        {routeInfo.distanceKm.toFixed(1)} km · approx. {routeInfo.durationMinutes}{' '}
                        min driving
                      </p>
                    </div>
                    <p className="text-xs text-emerald-900">
                      Actual travel time depends on road and traffic conditions.
                    </p>
                  </div>
                ) : routeInfo && !routeInfo.available ? (
                  <div
                    role="status"
                    className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-950 space-y-1.5"
                  >
                    <p className="font-semibold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                      <span>Road Routing Unavailable — Fallback Active</span>
                    </p>
                    <p className="text-xs sm:text-sm leading-relaxed">
                      {routeInfo.fallbackMessage}
                    </p>
                    <p className="text-xs font-medium text-amber-900">
                      Address: {selectedHospital.address}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-slate-600">
                    {selectedHospital.straightLineDistanceKm !== null ? (
                      <>
                        Straight-line reference:{' '}
                        <span className="font-mono font-semibold text-navy-900 tabular-nums">
                          {formatDistanceKm(selectedHospital.straightLineDistanceKm)}
                        </span>{' '}
                        (not road distance). Click "Check Road Route (OSM)" to query OpenStreetMap
                        routing.
                      </>
                    ) : (
                      'Set your location above to calculate distance or check OpenStreetMap road routing.'
                    )}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleFetchOsmRoute}
                    disabled={isLoadingRoute || !userLocation.coordinates}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {isLoadingRoute ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Route className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{isLoadingRoute ? 'Checking OSM Route...' : 'Check Road Route (OSM)'}</span>
                  </button>

                  <a
                    href={osmDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg border border-navy-200 bg-navy-50 text-navy-900 text-sm font-semibold hover:bg-navy-100 transition-colors whitespace-nowrap"
                  >
                    <Navigation className="w-4 h-4" aria-hidden="true" />
                    <span>OpenStreetMap Directions</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>

                  <a
                    href={toTelHref(
                      selectedHospital.emergencyPhone || selectedHospital.officialPhone
                    )}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors whitespace-nowrap"
                  >
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    <span>Call Hospital</span>
                  </a>

                  <Link
                    to={`/hospitals/${selectedHospital.id}`}
                    className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    Full Details
                  </Link>
                </div>
              </div>
            </section>
          ) : (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <p className="text-base font-bold text-navy-900">
                {APP_CONFIG.noVerifiedRecordsMessage}
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                No verified hospital pins are displayed for this area because VishPath never
                generates fictional markers or fake routes. Call <strong>108</strong> or{' '}
                <strong>112</strong> immediately in an emergency.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleSearchAnotherLocation}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Search Another Location</span>
                </button>
                <a
                  href={`tel:${APP_CONFIG.emergencyHelpline.ambulanceNumber}`}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  <span>Call 108 Ambulance</span>
                </a>
                <Link
                  to="/staff"
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-navy-900 text-sm font-semibold hover:bg-slate-50 transition-colors"
                >
                  <Database className="w-4 h-4" aria-hidden="true" />
                  <span>Import Official Records</span>
                </Link>
              </div>
            </section>
          )}
        </div>

        {/* Verified Facilities Side List */}
        <aside
          aria-label="Verified hospitals list"
          className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-navy-900">
              Verified Facilities ({visibleHospitals.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Only source-verified records with valid coordinates appear here
            </p>
          </div>
          {visibleHospitals.length === 0 ? (
            <div className="p-5 text-sm text-slate-600 space-y-3">
              <p className="font-semibold text-navy-900">{APP_CONFIG.noVerifiedRecordsMessage}</p>
              <button
                type="button"
                onClick={handleSearchAnotherLocation}
                className="text-xs font-semibold text-navy-800 hover:underline cursor-pointer"
              >
                Search another location
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[580px] overflow-y-auto">
              {visibleHospitals.map((hospital) => {
                const isSelected = hospital.id === selectedHospital?.id;
                return (
                  <button
                    key={hospital.id}
                    type="button"
                    onClick={() => handleSelectHospital(hospital.id)}
                    className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-navy-50/90' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-navy-900 leading-snug">
                        {hospital.name}
                      </p>
                      <span className="font-mono text-xs font-semibold text-navy-900 tabular-nums shrink-0">
                        {hospital.straightLineDistanceKm !== null
                          ? formatDistanceKm(hospital.straightLineDistanceKm)
                          : 'N/A'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {hospital.city}, {hospital.state} · {hospital.emergencyDepartment}
                    </p>
                    <div className="mt-2">
                      <StockStatusIndicator
                        status={hospital.stock.status}
                        quantityVials={hospital.stock.quantityVials}
                        size="sm"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
