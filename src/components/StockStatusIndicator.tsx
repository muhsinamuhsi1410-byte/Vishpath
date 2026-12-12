import React from 'react';
import { AlertCircle, CheckCircle2, Clock, HelpCircle } from 'lucide-react';
import type { AntivenomStockStatus } from '../types';

interface StockStatusIndicatorProps {
  status: AntivenomStockStatus;
  quantityVials?: number | null;
  showQuantity?: boolean;
  size?: 'sm' | 'md';
}

/**
 * Accessible 4-state antivenom verification indicator:
 * - Available: confirmed by authorised hospital staff
 * - Unavailable: confirmed by authorised hospital staff
 * - Verification expired: previous confirmation is outdated (> 24h)
 * - Unknown: no verified update
 */
export const StockStatusIndicator: React.FC<StockStatusIndicatorProps> = ({
  status,
  quantityVials,
  showQuantity = true,
  size = 'md',
}) => {
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-4.5 h-4.5';
  const textSize = size === 'sm' ? 'text-xs' : 'text-sm';

  if (status === 'Available') {
    return (
      <div className={`inline-flex items-center gap-2 font-semibold text-emerald-700 ${textSize}`}>
        <CheckCircle2 className={`${iconSize} shrink-0 text-emerald-600`} aria-hidden="true" />
        <span>Available (Staff confirmed)</span>
        {showQuantity && typeof quantityVials === 'number' && (
          <span className="font-mono text-xs font-medium text-emerald-800 tabular-nums">
            · {quantityVials} vials
          </span>
        )}
      </div>
    );
  }

  if (status === 'Unavailable') {
    return (
      <div className={`inline-flex items-center gap-2 font-semibold text-red-700 ${textSize}`}>
        <AlertCircle className={`${iconSize} shrink-0 text-red-600`} aria-hidden="true" />
        <span>Unavailable (Staff confirmed)</span>
      </div>
    );
  }

  if (status === 'Verification expired') {
    return (
      <div className={`inline-flex items-center gap-2 font-semibold text-amber-800 ${textSize}`}>
        <Clock className={`${iconSize} shrink-0 text-amber-600`} aria-hidden="true" />
        <span>Verification expired</span>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2 font-semibold text-slate-700 ${textSize}`}>
      <HelpCircle className={`${iconSize} shrink-0 text-slate-500`} aria-hidden="true" />
      <span>Unknown (No verified update)</span>
    </div>
  );
};
