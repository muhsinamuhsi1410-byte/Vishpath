import { APP_CONFIG } from '../data/appConfig';
import { INITIAL_VERIFIED_STOCK_RECORDS } from '../data/stockRecordsData';
import type {
  EffectiveStockView,
  HospitalFacility,
  HospitalStockRecord,
  StaffSession,
  StaffUpdateLogEntry,
} from '../types';
import { purgeLegacyDemoStorage } from './hospitalRegistryService';

const STOCK_CHANGE_EVENT = 'vishpath:stock-updated';

/**
 * Computes the effective 4-state antivenom stock status from a raw staff record:
 * - Available: confirmed by authorised staff within the validity window
 * - Unavailable: confirmed by authorised staff within the validity window
 * - Verification expired: previous Available/Unavailable confirmation is older than 24h
 * - Unknown: no verified update exists (default for every hospital)
 */
export function resolveEffectiveStock(record?: HospitalStockRecord): EffectiveStockView {
  if (!record || record.rawStatus === 'Unknown' || !record.lastVerifiedAt) {
    return {
      status: 'Unknown',
      quantityVials: null,
      antivenomType: record?.antivenomType,
      lastVerifiedAt: null,
      verifiedByStaffName: null,
      isStaffAuthenticatedPrototype: false,
      isExpired: false,
      notes: record?.notes,
    };
  }

  const verifiedDate = new Date(record.lastVerifiedAt);
  const ageHours = Number.isNaN(verifiedDate.getTime())
    ? Number.POSITIVE_INFINITY
    : (Date.now() - verifiedDate.getTime()) / (1000 * 60 * 60);

  const isExpired = ageHours > APP_CONFIG.stockVerificationExpiryHours;

  return {
    status: isExpired ? 'Verification expired' : record.rawStatus,
    quantityVials: isExpired ? null : record.quantityVials,
    antivenomType: record.antivenomType,
    lastVerifiedAt: record.lastVerifiedAt,
    verifiedByStaffName: record.verifiedByStaffName,
    isStaffAuthenticatedPrototype: record.isStaffAuthenticatedPrototype,
    isExpired,
    notes: record.notes,
  };
}

export function loadStockRecords(): HospitalStockRecord[] {
  purgeLegacyDemoStorage();
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.storageKeys.stockRecords);
    if (!raw) return INITIAL_VERIFIED_STOCK_RECORDS;
    const parsed = JSON.parse(raw) as HospitalStockRecord[];
    return Array.isArray(parsed) ? parsed : INITIAL_VERIFIED_STOCK_RECORDS;
  } catch {
    return INITIAL_VERIFIED_STOCK_RECORDS;
  }
}

export function saveStockRecord(
  updatedRecord: HospitalStockRecord,
  hospital: Pick<HospitalFacility, 'name' | 'state' | 'city'>
): HospitalStockRecord[] {
  const existing = loadStockRecords();
  const next = existing.some((r) => r.hospitalId === updatedRecord.hospitalId)
    ? existing.map((r) => (r.hospitalId === updatedRecord.hospitalId ? updatedRecord : r))
    : [...existing, updatedRecord];

  try {
    window.localStorage.setItem(APP_CONFIG.storageKeys.stockRecords, JSON.stringify(next));
    const effective = resolveEffectiveStock(updatedRecord);
    appendAuditLogEntry({
      hospitalId: updatedRecord.hospitalId,
      hospitalName: hospital.name,
      state: hospital.state,
      city: hospital.city,
      updateType: 'STOCK_UPDATE',
      summary:
        effective.status === 'Unknown'
          ? 'Cleared confirmation (Status: Unknown)'
          : `Status: ${effective.status}${
              typeof effective.quantityVials === 'number'
                ? ` (${effective.quantityVials} vials)`
                : ''
            }`,
      updatedBy: updatedRecord.verifiedByStaffName ?? 'Staff',
      timestamp: updatedRecord.lastVerifiedAt ?? new Date().toISOString(),
    });
    window.dispatchEvent(new CustomEvent(STOCK_CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }

  return next;
}

export function appendAuditLogEntry(entry: Omit<StaffUpdateLogEntry, 'id'>): void {
  try {
    const log = loadUpdateLog();
    const nextEntry: StaffUpdateLogEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    window.localStorage.setItem(
      APP_CONFIG.storageKeys.updateLog,
      JSON.stringify([nextEntry, ...log].slice(0, 40))
    );
    window.dispatchEvent(new CustomEvent(STOCK_CHANGE_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function clearAllLocalStockAndLogs(): void {
  try {
    window.localStorage.removeItem(APP_CONFIG.storageKeys.stockRecords);
    window.localStorage.removeItem(APP_CONFIG.storageKeys.updateLog);
    window.dispatchEvent(new CustomEvent(STOCK_CHANGE_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function loadUpdateLog(): StaffUpdateLogEntry[] {
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.storageKeys.updateLog);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StaffUpdateLogEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function subscribeToStockUpdates(callback: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === APP_CONFIG.storageKeys.stockRecords ||
      event.key === APP_CONFIG.storageKeys.updateLog
    ) {
      callback();
    }
  };
  window.addEventListener(STOCK_CHANGE_EVENT, callback);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(STOCK_CHANGE_EVENT, callback);
    window.removeEventListener('storage', handleStorage);
  };
}

export function loadStaffSession(): StaffSession | null {
  purgeLegacyDemoStorage();
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.storageKeys.staffSession);
    if (!raw) return null;
    return JSON.parse(raw) as StaffSession;
  } catch {
    return null;
  }
}

export function saveStaffSession(session: StaffSession | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(APP_CONFIG.storageKeys.staffSession);
    } else {
      window.localStorage.setItem(APP_CONFIG.storageKeys.staffSession, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}
