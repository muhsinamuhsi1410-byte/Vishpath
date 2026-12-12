import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Camera,
  Map as MapIcon,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import { APP_CONFIG } from '../data/appConfig';

/**
 * Streamlined Home Screen:
 * Presents only the three primary actions—Emergency Help, Find Nearby Hospitals,
 * and Identify a Snake—alongside a clear, concise emergency warning so people
 * under stress can act immediately without visual clutter.
 */
export const HomePage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Focused Hero */}
      <header className="space-y-4">
        <p className="text-sm font-semibold text-navy-700">
          Snakebite Emergency Response · All India
        </p>
        <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight text-navy-900 leading-[1.12]">
          Fast guidance and verified care for snakebite emergencies.
        </h1>

        {/* Compact, Clearly Visible Emergency Warning */}
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 flex items-start gap-3 text-red-950"
        >
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm font-semibold leading-snug">
            If someone has been bitten, seek emergency medical care immediately. Never wait for
            snake identification or an AI result.
          </p>
        </div>
      </header>

      {/* Three Primary Actions */}
      <section aria-label="Primary VishPath actions" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Emergency Help */}
        <Link
          to="/emergency"
          className="group rounded-2xl bg-red-600 text-white p-6 flex flex-col justify-between gap-6 hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 transition-colors"
        >
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">Emergency Help</h2>
              <p className="mt-1.5 text-sm text-red-100 leading-relaxed">
                Immediate first-aid Do &amp; Do Not steps and direct 108 / 112 ambulance numbers.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-bold">
            <span>Open Emergency Guide</span>
            <ArrowRight
              className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </Link>

        {/* 2. Find Nearby Hospitals */}
        <Link
          to="/hospitals"
          className="group rounded-2xl bg-navy-900 text-white p-6 flex flex-col justify-between gap-6 hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 transition-colors"
        >
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center">
              <Building2 className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">Find Nearby Hospitals</h2>
              <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                Search verified hospital records across India, antivenom status, and OSM directions.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-bold">
            <span>Search Hospitals</span>
            <ArrowRight
              className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </Link>

        {/* 3. Identify a Snake */}
        <Link
          to="/identify"
          className="group rounded-2xl border border-slate-200 bg-white text-navy-900 p-6 flex flex-col justify-between gap-6 hover:border-navy-300 hover:bg-slate-50/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 transition-colors"
        >
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-navy-50 flex items-center justify-center">
              <Camera className="w-6 h-6 text-navy-900" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">Identify a Snake</h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Capture or upload a safe, distant photo for AI visual awareness (non-diagnostic).
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-navy-800">
            <span>Open Camera / Upload</span>
            <ArrowRight
              className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </Link>
      </section>

      {/* Quiet Quick-Dial & Map Strip */}
      <section
        aria-label="Direct emergency helplines and map"
        className="rounded-2xl border border-slate-200 bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <a
            href={`tel:${APP_CONFIG.emergencyHelpline.ambulanceNumber}`}
            className="inline-flex items-center gap-1.5 font-mono font-bold text-red-700 hover:underline tabular-nums min-h-[36px]"
          >
            <PhoneCall className="w-4 h-4" aria-hidden="true" />
            <span>108 Ambulance</span>
          </a>
          <a
            href={`tel:${APP_CONFIG.emergencyHelpline.nationalEmergency}`}
            className="inline-flex items-center gap-1.5 font-mono font-bold text-navy-900 hover:underline tabular-nums min-h-[36px]"
          >
            <PhoneCall className="w-4 h-4 text-navy-700" aria-hidden="true" />
            <span>112 Emergency</span>
          </a>
          <a
            href={`tel:${APP_CONFIG.emergencyHelpline.medicalHelpline}`}
            className="inline-flex items-center gap-1.5 font-mono font-bold text-navy-900 hover:underline tabular-nums min-h-[36px]"
          >
            <PhoneCall className="w-4 h-4 text-navy-700" aria-hidden="true" />
            <span>104 Health Helpline</span>
          </a>
        </div>

        <Link
          to="/map"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800 hover:text-navy-950 hover:underline underline-offset-4 whitespace-nowrap"
        >
          <MapIcon className="w-4 h-4" aria-hidden="true" />
          <span>View OpenStreetMap</span>
        </Link>
      </section>
    </div>
  );
};
