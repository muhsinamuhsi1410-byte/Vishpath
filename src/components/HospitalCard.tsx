import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Database,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { HospitalWithStock } from '../types';
import {
  formatDistanceKm,
  formatRelativeAge,
  formatTimestamp,
  toTelHref,
} from '../utils/formatters';
import { StockStatusIndicator } from './StockStatusIndicator';

interface HospitalCardProps {
  hospital: HospitalWithStock;
}

/**
 * Displays a source-verified real hospital record with full address,
 * official contact number, emergency department info, data source attribution,
 * facility ID, verification/update dates, explicit distinction between official
 * registry listing vs. independently verified emergency services, and separate
 * 4-state antivenom stock status.
 */
export const HospitalCard: React.FC<HospitalCardProps> = ({ hospital }) => {
  const primaryContact = hospital.emergencyPhone || hospital.officialPhone;
  const isEmergencyVerified =
    hospital.emergencyVerificationStatus === 'INDEPENDENTLY_VERIFIED';

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 transition-colors hover:border-navy-200">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">
            <span>
              {hospital.city}, {hospital.district}, {hospital.state}
            </span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{hospital.emergencyDepartment}</span>
          </p>
          <h3 className="text-lg font-bold text-navy-900 mt-1 leading-snug">
            <Link
              to={`/hospitals/${hospital.id}`}
              className="hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 rounded"
            >
              {hospital.name}
            </Link>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {hospital.facilityType}
            {hospital.ownership ? ` · ${hospital.ownership}` : ''}
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="font-mono text-slate-600">ID: {hospital.facilityId}</span>
          </p>
        </div>

        <div className="sm:text-right shrink-0">
          {hospital.straightLineDistanceKm !== null ? (
            <>
              <p className="font-mono text-base font-semibold text-navy-900 tabular-nums">
                {formatDistanceKm(hospital.straightLineDistanceKm)}
              </p>
              <p className="text-xs text-slate-500">Straight-line ref.</p>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold text-slate-600">Distance unavailable</p>
              <p className="text-xs text-slate-500">Set your location</p>
            </>
          )}
        </div>
      </div>

      {/* Explicit Distinction: Official Registration vs. Independent Emergency Verification */}
      <div
        className={`mt-3 rounded-lg border px-3 py-2 text-xs flex items-start gap-2 ${
          isEmergencyVerified
            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
            : 'border-slate-200 bg-slate-50 text-slate-700'
        }`}
      >
        {isEmergencyVerified ? (
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
        ) : (
          <ShieldAlert className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
        )}
        <span>
          {isEmergencyVerified ? (
            <>
              <strong className="font-semibold">Independently Verified Emergency Services:</strong>{' '}
              Emergency details confirmed by authorised staff.
            </>
          ) : (
            <>
              <strong className="font-semibold">Officially Registered Facility:</strong> Listed in
              official directory; emergency readiness not independently verified.
            </>
          )}
        </span>
      </div>

      <p className="mt-3 text-sm text-slate-700 flex items-start gap-2 leading-relaxed">
        <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {hospital.address}
          {hospital.pincode ? ` — ${hospital.pincode}` : ''}
        </span>
      </p>

      {/* Antivenom Stock (Separate Entity) & Directory Source Attribution */}
      <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
        <div className="space-y-1">
          <p className="text-xs text-slate-500">Antivenom Stock (Separate Live Entity)</p>
          <StockStatusIndicator
            status={hospital.stock.status}
            quantityVials={hospital.stock.quantityVials}
          />
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            {hospital.stock.lastVerifiedAt ? (
              <span className="font-mono tabular-nums">
                {formatRelativeAge(hospital.stock.lastVerifiedAt)} ·{' '}
                {formatTimestamp(hospital.stock.lastVerifiedAt)}
              </span>
            ) : (
              <span>No staff confirmation recorded</span>
            )}
          </p>
          {hospital.stock.isStaffAuthenticatedPrototype && hospital.stock.verifiedByStaffName && (
            <p className="text-xs text-navy-800">
              Prototype staff entry by {hospital.stock.verifiedByStaffName}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <p className="text-xs text-slate-500">Official Directory Attribution</p>
          <p className="text-xs sm:text-sm font-medium text-slate-800 flex items-start gap-1.5">
            <Database className="w-3.5 h-3.5 text-navy-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{hospital.dataSource}</span>
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Verified: {formatTimestamp(hospital.verificationDate)}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Updated: {formatTimestamp(hospital.lastUpdatedAt)}
          </p>
        </div>
      </div>

      {/* Contact & Navigation Actions */}
      <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <a
          href={toTelHref(primaryContact)}
          className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-navy-900 text-sm font-semibold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 transition-colors whitespace-nowrap"
        >
          <Phone className="w-4 h-4 text-navy-700" aria-hidden="true" />
          <span className="font-mono tabular-nums">{primaryContact}</span>
        </a>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/map?hospital=${hospital.id}`}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-navy-200 bg-navy-50 text-navy-900 text-sm font-semibold hover:bg-navy-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 transition-colors whitespace-nowrap"
          >
            <Navigation className="w-4 h-4" aria-hidden="true" />
            <span>Map &amp; Route</span>
          </Link>
          <Link
            to={`/hospitals/${hospital.id}`}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 transition-colors whitespace-nowrap"
          >
            <span>View Details</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
};
