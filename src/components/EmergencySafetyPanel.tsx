import React from 'react';
import { Check, PhoneCall, ShieldAlert, X } from 'lucide-react';
import { APP_CONFIG, EMERGENCY_SAFETY_INSTRUCTIONS } from '../data/appConfig';

interface EmergencySafetyPanelProps {
  compact?: boolean;
}

/**
 * Displays mandatory snakebite first-aid safety instructions clearly separated
 * into immediate actions and strict "Do Not" warnings.
 */
export const EmergencySafetyPanel: React.FC<EmergencySafetyPanelProps> = ({ compact = false }) => {
  return (
    <section
      aria-labelledby="safety-instructions-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2
            id="safety-instructions-heading"
            className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight"
          >
            Immediate Snakebite Safety Instructions
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Follow these general emergency precautions while arranging urgent hospital transport.
          </p>
        </div>
        <a
          href={`tel:${APP_CONFIG.emergencyHelpline.ambulanceNumber}`}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 transition-colors whitespace-nowrap shrink-0"
        >
          <PhoneCall className="w-4 h-4" aria-hidden="true" />
          <span>Call 108 Ambulance</span>
        </a>
      </div>

      <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 ${compact ? 'mt-5' : 'mt-6'}`}>
        <div>
          <h3 className="text-sm font-bold text-emerald-800 mb-3">
            Do Immediately
          </h3>
          <ul className="space-y-3">
            {EMERGENCY_SAFETY_INSTRUCTIONS.doList.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-slate-800 leading-relaxed">
                <Check
                  className="w-4 h-4 text-emerald-600 shrink-0 mt-1"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:border-l md:border-slate-200 md:pl-6">
          <h3 className="text-sm font-bold text-red-700 mb-3">
            Do Not Do
          </h3>
          <ul className="space-y-3">
            {EMERGENCY_SAFETY_INSTRUCTIONS.doNotList.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-slate-800 leading-relaxed">
                <X className="w-4 h-4 text-red-600 shrink-0 mt-1" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-slate-200 flex items-start gap-2.5 text-xs sm:text-sm text-slate-600">
        <ShieldAlert className="w-4 h-4 text-navy-700 shrink-0 mt-0.5" aria-hidden="true" />
        <p>{EMERGENCY_SAFETY_INSTRUCTIONS.disclaimer}</p>
      </div>
    </section>
  );
};
