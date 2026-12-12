import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Map as MapIcon,
  PhoneCall,
} from 'lucide-react';
import { EmergencySafetyPanel } from '../components/EmergencySafetyPanel';
import { APP_CONFIG } from '../data/appConfig';

/**
 * Dedicated Snakebite Emergency Help Page:
 * Calm, high-contrast first-aid steps and immediate 108 / 112 / 104
 * emergency contact and hospital routing actions.
 */
export const EmergencyHelpPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-red-700">Immediate Snakebite Response</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
          Emergency Help &amp; First-Aid Steps
        </h1>
      </header>

      {/* Mandatory Warning */}
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 flex items-start gap-3 text-red-950"
      >
        <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm sm:text-base font-semibold leading-snug">
          {APP_CONFIG.urgentDelayWarning}
        </p>
      </div>

      {/* Primary Emergency Actions */}
      <section
        aria-label="Emergency contact and hospital routing"
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <a
            href={`tel:${APP_CONFIG.emergencyHelpline.ambulanceNumber}`}
            className="flex flex-col items-start justify-center min-h-[76px] px-5 py-3.5 rounded-xl bg-red-600 text-white hover:bg-red-700 transition-colors"
          >
            <span className="text-xs font-medium text-red-100">Emergency Ambulance</span>
            <span className="mt-1 inline-flex items-center gap-2 font-mono text-xl font-extrabold tabular-nums">
              <PhoneCall className="w-5 h-5" aria-hidden="true" />
              <span>Call {APP_CONFIG.emergencyHelpline.ambulanceNumber}</span>
            </span>
          </a>

          <a
            href={`tel:${APP_CONFIG.emergencyHelpline.nationalEmergency}`}
            className="flex flex-col items-start justify-center min-h-[76px] px-5 py-3.5 rounded-xl bg-navy-900 text-white hover:bg-navy-800 transition-colors"
          >
            <span className="text-xs font-medium text-slate-300">National Emergency</span>
            <span className="mt-1 inline-flex items-center gap-2 font-mono text-xl font-extrabold tabular-nums">
              <PhoneCall className="w-5 h-5" aria-hidden="true" />
              <span>Call {APP_CONFIG.emergencyHelpline.nationalEmergency}</span>
            </span>
          </a>

          <a
            href={`tel:${APP_CONFIG.emergencyHelpline.medicalHelpline}`}
            className="flex flex-col items-start justify-center min-h-[76px] px-5 py-3.5 rounded-xl border border-slate-300 bg-white text-navy-900 hover:bg-slate-50 transition-colors"
          >
            <span className="text-xs font-medium text-slate-500">Medical Helpline</span>
            <span className="mt-1 inline-flex items-center gap-2 font-mono text-xl font-extrabold tabular-nums">
              <PhoneCall className="w-5 h-5 text-navy-700" aria-hidden="true" />
              <span>Call {APP_CONFIG.emergencyHelpline.medicalHelpline}</span>
            </span>
          </a>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
          <Link
            to="/hospitals"
            className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-navy-900 text-white text-sm sm:text-base font-bold hover:bg-navy-800 transition-colors"
          >
            <Building2 className="w-5 h-5" aria-hidden="true" />
            <span>Find Nearby Hospitals</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>

          <Link
            to="/map"
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl border border-navy-200 bg-navy-50 text-navy-900 text-sm sm:text-base font-semibold hover:bg-navy-100 transition-colors whitespace-nowrap"
          >
            <MapIcon className="w-5 h-5" aria-hidden="true" />
            <span>Open India Map</span>
          </Link>
        </div>
      </section>

      {/* First-Aid Do / Do Not Instructions */}
      <EmergencySafetyPanel />
    </div>
  );
};
