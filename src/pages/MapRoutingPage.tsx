import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Crosshair,
  Database,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  RotateCcw,
  Route,
  ShieldAlert,
  ShieldCheck,
  X,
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
import {
  formatCoords,
  formatDistanceKm,
  formatTimestamp,
  toTelHref,
} from '../utils/formatters';

/**
 * Interactive Leaflet + OpenStreetMap Map & Routing Page (Real-Data-Only):
 * - Requests browser geolocation ONLY when the user clicks the current-location button
 * - Keeps precise GPS coordinates strictly in memory (never stored permanently or sent to VishPath servers)
 * - Plots ONLY genuine, source-verified hospital records from the verified registry
 * - Calculates real road routes via OSRM and handles routing failures gracefully
 */
export const MapRoutingPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const locationBoxRef = useRef<HTMLDivElement | null>(null);

  const {
    userLocation,
    isLocating,
    locationError,
    locationErrorCode,
    gpsFixCount,
    setUserLocation,
    selectStateDistrictCity,
    clearUserLocation,
    applyManualQuery,
    detectCurrentLocation,
  } = useUserLocation();

  const { hospitals } = useHospitals(userLocation);
  const initialParamId = searchParams.get('hospital');

  // Exclude any unverified record from map pins and emergency hospital recommendations
  const verifiedHospitals = useMemo(
    () => hospitals.filter((h) => h.isSourceVerified),
    [hospitals]
  );

  const [stateFilter, setStateFilter] = useState<string>(userLocation.state || 'ALL');
  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(
    () => initialParamId ?? verifiedHospitals[0]?.id ?? null
  );
  const [routeInfo, setRouteInfo] = useState<RouteFallbackInfo | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);
  const [routeAttemptNonce, setRouteAttemptNonce] = useState(0);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  useEffect(() => {
    if (userLocation.source === 'selector' && userLocation.state) {
      setStateFilter(userLocation.state);
    } else if (userLocation.source === 'gps') {
      // Do not hide nearby verified hospitals behind an earlier manual state filter
      setStateFilter('ALL');
    }
  }, [userLocation.source, userLocation.state]);

  const visibleHospitals = useMemo(() => {
    if (stateFilter === 'ALL') return verifiedHospitals;
    return verifiedHospitals.filter((h) => h.state === stateFilter);
  }, [verifiedHospitals, stateFilter]);

  useEffect(() => {
    if (initialParamId && verifiedHospitals.some((h) => h.id === initialParamId)) {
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
  }, [initialParamId, verifiedHospitals, visibleHospitals, selectedHospitalId]);

  const selectedHospital = useMemo(
    () =>
      visibleHospitals.find((h) => h.id === selectedHospitalId) ??
      verifiedHospitals.find((h) => h.id === selectedHospitalId) ??
      visibleHospitals[0] ??
      null,
    [visibleHospitals, verifiedHospitals, selectedHospitalId]
  );

  // Automatically query OSRM road route when user location + selected verified hospital exist
  useEffect(() => {
    if (!selectedHospital || !userLocation.coordinates) {
      setRouteInfo(null);
      setIsLoadingRoute(false);
      return;
    }

    const controller = new AbortController();
    let active = true;

    setIsLoadingRoute(true);
    setRouteInfo(null);

    fetchOpenStreetMapRoute(
      userLocation.coordinates,
      selectedHospital.coordinates,
      `${selectedHospital.name}, ${selectedHospital.city}, ${selectedHospital.state}, India`,
      controller.signal
    ).then((result) => {
      if (!active || controller.signal.aborted) return;
      setRouteInfo(result);
      setIsLoadingRoute(false);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    userLocation.coordinates?.lat,
    userLocation.coordinates?.lng,
    selectedHospital?.id,
    routeAttemptNonce,
  ]);

  const handleSelectHospital = useCallback(
    (hospitalId: string) => {
      setSelectedHospitalId(hospitalId);
      setSearchParams({ hospital: hospitalId }, { replace: true });
    },
    [setSearchParams]
  );

  const handleDetectCurrentLocation = useCallback(async () => {
    await detectCurrentLocation();
  }, [detectCurrentLocation]);

  const handleRetryRoute = () => {
    if (!selectedHospital || !userLocation.coordinates) return;
    setRouteAttemptNonce((n) => n + 1);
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

  const hasValidRouteMetrics =
    Boolean(routeInfo?.available) &&
    typeof routeInfo?.distanceKm === 'number' &&
    typeof routeInfo?.durationMinutes === 'number';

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
            onClick={handleDetectCurrentLocation}
            disabled={isLocating}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
          >
            {isLocating ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isLocating ? 'Detecting Location...' : 'Use Current Location'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLocationPicker((prev) => !prev)}
            className="inline-flex items-center justify-center min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-navy-900 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {showLocationPicker ? 'Hide Manual Location' : 'Select State / City'}
          </button>

          <div className="w-full sm:w-56">
            <label
              htmlFor="map-state-filter"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              State / UT Filter
            </label>
            <select
              id="map-state-filter"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
            >
              <option value="ALL">All Verified Records ({verifiedHospitals.length})</option>
              {INDIA_STATES_AND_UTS.map((s) => (
                <option key={s.code} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Clear Location Permission Explanation & Active Coordinates Status Bar */}
      <section
        aria-label="Current location status and privacy notice"
        className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-700">
            <MapPin className="w-4 h-4 text-navy-700 shrink-0" aria-hidden="true" />
            {userLocation.isReliable && userLocation.coordinates ? (
              <>
                <span className="font-semibold text-navy-900">{userLocation.label}</span>
                <span className="font-mono text-xs text-slate-600 tabular-nums">
                  {formatCoords(userLocation.coordinates.lat, userLocation.coordinates.lng)}
                </span>
                {userLocation.source === 'gps' &&
                  typeof userLocation.accuracyMeters === 'number' && (
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      (±{userLocation.accuracyMeters} m)
                    </span>
                  )}
              </>
            ) : (
              <span>
                <strong className="font-semibold text-navy-900">No location set yet.</strong> Click{' '}
                <strong>Use Current Location</strong> to center the map on your GPS coordinates, or
                select a State and City manually.
              </span>
            )}
          </div>

          {userLocation.isReliable && (
            <button
              type="button"
              onClick={clearUserLocation}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-navy-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear Location</span>
            </button>
          )}
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">
          <strong className="font-semibold text-slate-700">Location permission notice:</strong>{' '}
          VishPath requests browser location permission only when you click{' '}
          <em>Use Current Location</em>. Your precise GPS coordinates stay strictly in your browser
          session to center the map and query road directions — they are never saved to permanent
          storage or sent to VishPath servers.
        </p>

        {locationError && (
          <div
            role="alert"
            className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-amber-950"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  {locationErrorCode === 'PERMISSION_DENIED'
                    ? 'Location Permission Denied'
                    : locationErrorCode === 'POSITION_UNAVAILABLE'
                      ? 'Current Location Unavailable'
                      : locationErrorCode === 'TIMEOUT'
                        ? 'Location Request Timed Out'
                        : 'Location Detection Notice'}
                </p>
                <p className="mt-0.5 leading-relaxed">{locationError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowLocationPicker(true)}
              className="shrink-0 inline-flex items-center justify-center min-h-[34px] px-3 py-1.5 rounded-lg border border-amber-400 bg-white text-amber-950 text-xs font-semibold hover:bg-amber-100 transition-colors cursor-pointer"
            >
              Choose Manually
            </button>
          </div>
        )}
      </section>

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
            userAccuracyMeters={userLocation.accuracyMeters}
            isGpsLocation={userLocation.source === 'gps'}
            centerOnUserTrigger={gpsFixCount}
            onRequestCurrentLocation={handleDetectCurrentLocation}
            isLocating={isLocating}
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
                <div className="min-w-0">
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
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedHospital.facilityType} ·{' '}
                    <span className="font-mono text-slate-600">
                      ID: {selectedHospital.facilityId}
                    </span>
                  </p>
                  <p className="text-sm text-slate-600 mt-1.5 flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      {selectedHospital.address}
                      {selectedHospital.pincode ? ` — ${selectedHospital.pincode}` : ''}
                    </span>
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
                      : 'No staff confirmation recorded'}
                  </p>
                </div>
              </div>

              {/* Verified Hospital Contact & Emergency Department Information */}
              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500">Official Contact</p>
                  <p className="font-mono font-semibold text-navy-900 tabular-nums">
                    <a href={toTelHref(selectedHospital.officialPhone)} className="hover:underline">
                      {selectedHospital.officialPhone}
                    </a>
                  </p>
                  {selectedHospital.emergencyPhone && (
                    <p className="text-xs text-slate-600">
                      Emergency desk:{' '}
                      <a
                        href={toTelHref(selectedHospital.emergencyPhone)}
                        className="font-mono font-semibold text-red-700 hover:underline tabular-nums"
                      >
                        {selectedHospital.emergencyPhone}
                      </a>
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500">Emergency Department</p>
                  <p className="font-semibold text-navy-900 flex items-center gap-1.5">
                    {selectedHospital.emergencyVerificationStatus === 'INDEPENDENTLY_VERIFIED' ? (
                      <ShieldCheck
                        className="w-4 h-4 text-emerald-700 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                    )}
                    <span>{selectedHospital.emergencyDepartment}</span>
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {selectedHospital.emergencyDepartmentDetails}
                  </p>
                </div>
              </div>

              {/* OSRM Route Calculation & Graceful Fallback */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                {isLoadingRoute ? (
                  <div
                    role="status"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 flex items-center gap-2.5 text-sm text-navy-900"
                  >
                    <Loader2 className="w-4 h-4 animate-spin text-navy-700 shrink-0" />
                    <span>Calculating road route via OpenStreetMap (OSRM)...</span>
                  </div>
                ) : hasValidRouteMetrics && routeInfo ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-emerald-900">
                        OpenStreetMap Road Route ({routeInfo.provider})
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-navy-900 font-mono tabular-nums">
                        {routeInfo.distanceKm!.toFixed(1)} km · approx. {routeInfo.durationMinutes}{' '}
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
                    Click <strong>Use Current Location</strong> or select a State and City above to
                    calculate road distance and estimated driving time via OpenStreetMap (OSRM).
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleRetryRoute}
                    disabled={isLoadingRoute || !userLocation.coordinates}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {isLoadingRoute ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Route className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>
                      {isLoadingRoute
                        ? 'Calculating Route...'
                        : routeInfo && !routeInfo.available
                          ? 'Retry Road Route (OSM)'
                          : 'Recalculate Route (OSM)'}
                    </span>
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
                No verified hospitals available nearby.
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
              <p className="font-semibold text-navy-900">No verified hospitals available nearby.</p>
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
