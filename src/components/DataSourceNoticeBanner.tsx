import React from 'react';
import { Link } from 'react-router-dom';
import { Database } from 'lucide-react';
import { APP_CONFIG } from '../data/appConfig';

interface DataSourceNoticeBannerProps {
  compact?: boolean;
  showStaffLink?: boolean;
}

/**
 * Transparent notice stating VishPath's strict Real-Data-Only policy and current
 * official API integration status (zero fictional or sample hospitals).
 */
export const DataSourceNoticeBanner: React.FC<DataSourceNoticeBannerProps> = ({
  compact = false,
  showStaffLink = false,
}) => {
  return (
    <div
      role="note"
      aria-label="Verified data source policy"
      className={`rounded-xl border border-navy-200 bg-navy-50/70 text-navy-950 ${
        compact ? 'px-4 py-3 text-xs sm:text-sm' : 'px-5 py-4 text-sm'
      }`}
    >
      <div className="flex items-start gap-3">
        <Database className="w-4 h-4 text-navy-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1.5">
          <p className="leading-relaxed">
            <strong className="font-semibold text-navy-900">Real-Data-Only Policy: </strong>
            {APP_CONFIG.dataIntegrationNotice.replace('Real-Data-Only Policy: ', '')}
          </p>
          {showStaffLink && (
            <p className="text-xs text-navy-800">
              Health officials or authorised staff can import verified directory files (CSV/JSON) or
              update stock via the{' '}
              <Link to="/staff" className="font-semibold underline underline-offset-4">
                Staff &amp; Registry Portal
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
