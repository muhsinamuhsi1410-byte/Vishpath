import React from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Database,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { DataSourceNoticeBanner } from '../components/DataSourceNoticeBanner';
import { HospitalMap } from '../components/HospitalMap';
import { StockStatusIndicator } from '../components/StockStatusIndicator';
import { APP_CONFIG } from '../data/appConfig';
import { useHospitals } from '../hooks/useHospitals';
import { useUserLocation } from '../hooks/useUserLocation';
import { buildOsmDirectionsUrl } from '../services/routingService';
import {
  formatCoords,
  formatDistanceKm,
  formatRelativeAge,
  formatTimestamp,
  toTelHref,
} from '../utils/formatters';
import { isSafeHttpUrl } from '../utils/validation';

/**
 * Verified Hospital Detail Page:
 * Shows full verified facility record, identifiable official data source,
 * verification date, 4-state antivenom verification info, tel: contact,
 * and verified-coordinate Leaflet map preview.
 */
export const HospitalDetailPage: React.FC = () => {
  const { hospitalId } = useParams<{ hospitalId: string }>();
  const { userLocation } = useUserLocation();
  const { hospitals } = useHospitals(userLocation);

  const hospital = hospitals.find((item) => item.id === hospitalId);

  if (!hospital) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center space-y-4">
        <h1 className="text-2xl font-bold text-navy-900">Verified Hospital Record Not Found</h1>
        <p className="text-sm text-slate-600">
          {APP_CONFIG.noVerifiedRecordsMessage}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/hospitals"
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Search Hospital Directory</span>
          </Link>
          <a
            href={`tel:${APP_CONFIG.emergencyHelpline.ambulanceNumber}`}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700"
          >
            <Phone className="w-4 h-4" aria-hidden="true" />
            <span>Call 108 Ambulance</span>
          </a>
        </div>
      </div>
    );
  }

  const primaryPhone = hospital.emergencyPhone || hospital.officialPhone;
  const osmUrl = buildOsmDirectionsUrl(
    userLocation.coordinates,
    hospital.coordinates,
    `${hospital.name}, ${hospital.city}, ${hospital.state}, India`
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 flex items-start gap-3 text-red-950 text-sm font-semibold"
      >
        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
        <p>{APP_CONFIG.urgentDelayWarning}</p>
      </div>

      <Link
        to="/hospitals"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800 hover:text-navy-950 hover:underline underline-offset-4"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Verified Hospital Directory</span>
      </Link>

      <DataSourceNoticeBanner compact />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-5">
            <div>
              <p className="text-xs sm:text-sm font-medium text-slate-500">
                {hospital.city}, {hospital.district} District, {hospital.state}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {hospital.emergencyDepartment}
              </p>
              <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
                {hospital.name}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {hospital.facilityType}
                {hospital.ownership ? ` · ${hospital.ownership}` : ''}
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="font-mono text-slate-600">Facility ID: {hospital.facilityId}</span>
              </p>
            </div>

            {/* Clear Distinction: Official Directory Registration vs. Independent Emergency Verification */}
            <div
              role="note"
              className={`rounded-xl border px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm ${
                hospital.emergencyVerificationStatus === 'INDEPENDENTLY_VERIFIED'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              {hospital.emergencyVerificationStatus === 'INDEPENDENTLY_VERIFIED' ? (
                <ShieldCheck
                  className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <ShieldAlert
                  className="w-4 h-4 text-slate-500 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <p className="leading-relaxed">
                {hospital.emergencyVerificationStatus === 'INDEPENDENTLY_VERIFIED' ? (
                  <>
                    <strong className="font-semibold">
                      Independently Verified Emergency Services:
                    </strong>{' '}
                    Emergency department details for this facility have been confirmed by authorised
                    staff. Antivenom stock is tracked separately below.
                  </>
                ) : (
                  <>
                    <strong className="font-semibold">
                      Officially Registered Facility (Emergency Services Not Independently Verified):
                    </strong>{' '}
                    This facility appears in an official registry dataset. Listing does not
                    independently guarantee 24/7 snakebite emergency care or antivenom availability —
                    call ahead or dial 108 in an emergency.
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href={toTelHref(primaryPhone)}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-red-600 text-white text-sm font-bold hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 transition-colors whitespace-nowrap"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>Call Hospital</span>
              </a>

              <Link
                to={`/map?hospital=${hospital.id}`}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors whitespace-nowrap"
              >
                <Navigation className="w-4 h-4" aria-hidden="true" />
                <span>View Route on Map</span>
              </Link>

              <a
                href={osmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl border border-slate-300 bg-white text-navy-900 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <span>OpenStreetMap Directions</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>

            <dl className="pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500">Full Address</dt>
                <dd className="mt-1 text-slate-800 leading-relaxed flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {hospital.address}
                    {hospital.pincode ? ` — PIN ${hospital.pincode}` : ''}
                    <span className="block text-xs text-slate-500 mt-0.5">
                      City: {hospital.city} · District: {hospital.district} · State: {hospital.state}
                    </span>
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Distance from {userLocation.isReliable ? userLocation.label : 'Your Location'}
                </dt>
                <dd className="mt-1">
                  {hospital.straightLineDistanceKm !== null ? (
                    <span className="font-mono text-base font-semibold text-navy-900 tabular-nums">
                      {formatDistanceKm(hospital.straightLineDistanceKm)}{' '}
                      <span className="font-sans text-xs font-normal text-slate-500 block mt-0.5">
                        Straight-line distance (not road driving distance)
                      </span>
                    </span>
                  ) : (
                    <span className="text-sm font-medium text-slate-700">
                      Distance unavailable — set your location on the directory or map page.
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Official Contact</dt>
                <dd className="mt-1">
                  <a
                    href={toTelHref(hospital.officialPhone)}
                    className="font-mono font-semibold text-navy-900 hover:underline tabular-nums"
                  >
                    {hospital.officialPhone}
                  </a>
                  {hospital.emergencyPhone && (
                    <span className="block text-xs text-slate-600 mt-0.5">
                      Emergency desk:{' '}
                      <a
                        href={toTelHref(hospital.emergencyPhone)}
                        className="font-mono font-semibold text-red-700 hover:underline"
                      >
                        {hospital.emergencyPhone}
                      </a>
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Verified Coordinates &amp; Emergency Info</dt>
                <dd className="mt-1 text-slate-800">
                  <span className="font-mono text-xs tabular-nums">
                    {formatCoords(hospital.coordinates.lat, hospital.coordinates.lng)}
                  </span>
                  <span className="block text-xs text-slate-600 mt-0.5">
                    {hospital.emergencyDepartment}
                  </span>
                </dd>
              </div>
            </dl>

            <p className="text-sm text-slate-600 pt-4 border-t border-slate-100 leading-relaxed">
              <strong className="text-navy-900">Emergency Department Details: </strong>
              {hospital.emergencyDepartmentDetails}
            </p>

            <div className="pt-4 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-navy-700" aria-hidden="true" />
                  <span>
                    Data Source: <strong className="text-navy-900">{hospital.dataSource}</strong>
                    {isSafeHttpUrl(hospital.dataSourceUrl) && (
                      <>
                        {' '}
                        (
                        <a
                          href={hospital.dataSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline hover:text-navy-900"
                        >
                          Official Reference
                        </a>
                        )
                      </>
                    )}
                  </span>
                </span>
                <span className="font-mono tabular-nums text-slate-700">
                  Official Facility ID: {hospital.facilityId}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums text-slate-500">
                <span>
                  Directory Verified: {formatTimestamp(hospital.verificationDate)} by{' '}
                  {hospital.verifiedBy}
                </span>
                <span>Last Updated: {formatTimestamp(hospital.lastUpdatedAt)}</span>
              </div>
            </div>
          </section>

          {/* Antivenom Stock Verification Section */}
          <section
            aria-labelledby="stock-verification-heading"
            className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2
                id="stock-verification-heading"
                className="text-lg sm:text-xl font-bold text-navy-900"
              >
                Antivenom Stock Verification
              </h2>
              <Link
                to={`/staff?hospital=${hospital.id}`}
                className="text-xs sm:text-sm font-semibold text-navy-800 hover:underline underline-offset-4"
              >
                Update in Staff Portal
              </Link>
            </div>

            <div className="py-4 border-y border-slate-100 space-y-2">
              <StockStatusIndicator
                status={hospital.stock.status}
                quantityVials={hospital.stock.quantityVials}
              />
              {hospital.stock.antivenomType && (
                <p className="text-sm text-slate-700">{hospital.stock.antivenomType}</p>
              )}
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Last Verification Date &amp; Time</dt>
                <dd className="mt-1 font-medium text-slate-900 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                  {hospital.stock.lastVerifiedAt ? (
                    <span className="font-mono tabular-nums">
                      {formatTimestamp(hospital.stock.lastVerifiedAt)}
                    </span>
                  ) : (
                    <span className="text-slate-600">No verified update recorded</span>
                  )}
                </dd>
                {hospital.stock.lastVerifiedAt && (
                  <dd className="text-xs text-slate-500 mt-0.5">
                    {formatRelativeAge(hospital.stock.lastVerifiedAt)}
                    {hospital.stock.isExpired
                      ? ` (Exceeded ${APP_CONFIG.stockVerificationExpiryHours}h validity window)`
                      : ''}
                  </dd>
                )}
              </div>

              <div>
                <dt className="text-xs text-slate-500">Confirmation Source</dt>
                <dd className="mt-1 font-medium text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-navy-700 shrink-0" aria-hidden="true" />
                  <span>
                    {hospital.stock.isStaffAuthenticatedPrototype
                      ? 'Local Prototype Staff Session (Non-Production Auth)'
                      : 'Unverified / No Staff Confirmation'}
                  </span>
                </dd>
                {hospital.stock.verifiedByStaffName && (
                  <dd className="text-xs text-slate-500 mt-0.5">
                    Confirmed by: {hospital.stock.verifiedByStaffName}
                  </dd>
                )}
              </div>
            </dl>

            {hospital.stock.notes && (
              <p className="text-sm text-slate-700 bg-slate-50 rounded-xl border border-slate-200 px-4 py-3">
                <strong className="font-semibold text-navy-900">Staff Note: </strong>
                {hospital.stock.notes}
              </p>
            )}

            <div
              role="note"
              className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3.5 flex items-start gap-3 text-sm text-amber-950"
            >
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs sm:text-sm leading-relaxed">
                {APP_CONFIG.stockVerificationPolicy}
              </p>
            </div>
          </section>
        </div>

        {/* Map Preview Column */}
        <div className="lg:col-span-5 space-y-4">
          <HospitalMap
            userCoords={userLocation.coordinates}
            userLabel={userLocation.label}
            hospitals={[hospital]}
            selectedHospitalId={hospital.id}
            heightClassName="h-[360px] lg:h-[460px]"
          />
          <p className="text-xs text-slate-500 leading-relaxed">
            Pin reflects the verified coordinates stored for this hospital record (Source:{' '}
            {hospital.dataSource}). Use OpenStreetMap Directions or the interactive Map page for
            road guidance.
          </p>
        </div>
      </div>
    </div>
  );
};
