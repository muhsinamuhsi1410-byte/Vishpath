import { APP_CONFIG } from '../data/appConfig';
import { VERIFIED_HOSPITALS_SEED } from '../data/hospitalsData';
import type { HospitalFacility, ImportValidationResult } from '../types';
import {
  type HospitalRegistrationInput,
  validateVerifiedHospitalRecord,
} from '../utils/validation';

const REGISTRY_CHANGE_EVENT = 'vishpath:registry-updated';

/**
 * Removes all legacy demo/prototype localStorage keys so zero fictional
 * or demonstration data remains in browser storage.
 */
export function purgeLegacyDemoStorage(): void {
  try {
    APP_CONFIG.legacyDemoStorageKeys.forEach((key) => {
      window.localStorage.removeItem(key);
    });
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Loads only records that pass strict source & verification validation.
 * Unverified or malformed records are silently excluded from display.
 */
export function loadVerifiedHospitals(): HospitalFacility[] {
  purgeLegacyDemoStorage();

  let stored: HospitalFacility[] = [];
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.storageKeys.verifiedHospitals);
    if (raw) {
      const parsed = JSON.parse(raw) as HospitalFacility[];
      if (Array.isArray(parsed)) {
        stored = parsed;
      }
    }
  } catch {
    stored = [];
  }

  const combined = [...VERIFIED_HOSPITALS_SEED, ...stored];
  const uniqueMap = new Map<string, HospitalFacility>();

  combined.forEach((item) => {
    if (!item || !item.isSourceVerified) return;
    const { record } = validateVerifiedHospitalRecord({
      id: item.id,
      name: item.name,
      facilityType: item.facilityType,
      address: item.address,
      state: item.state,
      district: item.district,
      city: item.city,
      lat: item.coordinates?.lat ?? '',
      lng: item.coordinates?.lng ?? '',
      officialPhone: item.officialPhone,
      emergencyPhone: item.emergencyPhone,
      emergencyDepartment: item.emergencyDepartment,
      emergencyDepartmentDetails: item.emergencyDepartmentDetails,
      dataSource: item.dataSource,
      dataSourceUrl: item.dataSourceUrl,
      verificationDate: item.verificationDate,
      verifiedBy: item.verifiedBy,
    });
    if (record) {
      uniqueMap.set(record.id, record);
    }
  });

  return Array.from(uniqueMap.values());
}

export function saveVerifiedHospitals(records: HospitalFacility[]): HospitalFacility[] {
  try {
    window.localStorage.setItem(APP_CONFIG.storageKeys.verifiedHospitals, JSON.stringify(records));
    window.dispatchEvent(new CustomEvent(REGISTRY_CHANGE_EVENT));
  } catch {
    // Ignore quota errors
  }
  return records;
}

export function upsertVerifiedHospital(record: HospitalFacility): HospitalFacility[] {
  const existing = loadVerifiedHospitals();
  const next = existing.some((h) => h.id === record.id)
    ? existing.map((h) => (h.id === record.id ? record : h))
    : [...existing, record];
  return saveVerifiedHospitals(next);
}

export function updateHospitalContactInfo(
  hospitalId: string,
  updates: {
    officialPhone: string;
    emergencyPhone?: string;
    emergencyDepartment: HospitalFacility['emergencyDepartment'];
    emergencyDepartmentDetails: string;
    verifiedBy: string;
  }
): { ok: boolean; error?: string; hospitals?: HospitalFacility[] } {
  const existing = loadVerifiedHospitals();
  const target = existing.find((h) => h.id === hospitalId);
  if (!target) {
    return { ok: false, error: 'Hospital record not found in verified registry.' };
  }

  const { record, errors } = validateVerifiedHospitalRecord({
    id: target.id,
    name: target.name,
    facilityType: target.facilityType,
    address: target.address,
    state: target.state,
    district: target.district,
    city: target.city,
    lat: target.coordinates.lat,
    lng: target.coordinates.lng,
    officialPhone: updates.officialPhone,
    emergencyPhone: updates.emergencyPhone,
    emergencyDepartment: updates.emergencyDepartment,
    emergencyDepartmentDetails: updates.emergencyDepartmentDetails,
    dataSource: target.dataSource,
    dataSourceUrl: target.dataSourceUrl,
    verificationDate: new Date().toISOString(),
    verifiedBy: updates.verifiedBy,
  });

  if (!record) {
    return { ok: false, error: errors[0] ?? 'Contact update failed validation.' };
  }

  const next = existing.map((h) => (h.id === hospitalId ? record : h));
  saveVerifiedHospitals(next);
  return { ok: true, hospitals: next };
}

export function clearVerifiedHospitals(): void {
  try {
    window.localStorage.removeItem(APP_CONFIG.storageKeys.verifiedHospitals);
    window.dispatchEvent(new CustomEvent(REGISTRY_CHANGE_EVENT));
  } catch {
    // Ignore errors
  }
}

export function subscribeToRegistryUpdates(callback: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === APP_CONFIG.storageKeys.verifiedHospitals) {
      callback();
    }
  };
  window.addEventListener(REGISTRY_CHANGE_EVENT, callback);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(REGISTRY_CHANGE_EVENT, callback);
    window.removeEventListener('storage', handleStorage);
  };
}

/**
 * Simple RFC-4180 compatible CSV line parser supporting quoted fields.
 */
function parseCsvLines(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i += 1;
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.trim() !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((cell) => cell.trim() !== '')) {
      rows.push(currentRow);
    }
  }

  return rows;
}

/**
 * Parses and validates an imported official directory file (JSON or CSV).
 * Rejects any row missing required verification metadata, valid India coordinates,
 * official contact number, or identifiable data source.
 */
export function parseAndValidateOfficialImport(
  fileContent: string,
  format: 'json' | 'csv'
): ImportValidationResult {
  const validRecords: HospitalFacility[] = [];
  const rejectedRows: ImportValidationResult['rejectedRows'] = [];

  let rawItems: HospitalRegistrationInput[] = [];

  if (format === 'json') {
    const parsed = JSON.parse(fileContent) as unknown;
    if (!Array.isArray(parsed)) {
      throw new Error('JSON file must contain an array of verified hospital record objects.');
    }
    rawItems = parsed as HospitalRegistrationInput[];
  } else {
    const rows = parseCsvLines(fileContent);
    if (rows.length < 2) {
      throw new Error('CSV file must include a header row and at least one verified hospital row.');
    }
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    rawItems = rows.slice(1).map((cells) => {
      const get = (key: string): string => {
        const idx = headers.indexOf(key.toLowerCase());
        return idx >= 0 ? (cells[idx] ?? '').trim() : '';
      };
      return {
        id: get('id') || undefined,
        name: get('name'),
        facilityType: get('facilitytype') || get('facility_type'),
        address: get('address'),
        state: get('state'),
        district: get('district'),
        city: get('city'),
        lat: get('lat') || get('latitude'),
        lng: get('lng') || get('longitude'),
        officialPhone: get('officialphone') || get('official_phone') || get('phone'),
        emergencyPhone: get('emergencyphone') || get('emergency_phone') || undefined,
        emergencyDepartment: get('emergencydepartment') || get('emergency_department'),
        emergencyDepartmentDetails:
          get('emergencydepartmentdetails') || get('emergency_department_details'),
        dataSource: get('datasource') || get('data_source'),
        dataSourceUrl: get('datasourceurl') || get('data_source_url') || undefined,
        verificationDate: get('verificationdate') || get('verification_date'),
        verifiedBy: get('verifiedby') || get('verified_by'),
      };
    });
  }

  rawItems.forEach((item, index) => {
    const { record, errors } = validateVerifiedHospitalRecord(item);
    if (record) {
      validRecords.push(record);
    } else {
      rejectedRows.push({
        rowIndex: index + 1,
        hospitalName: typeof item?.name === 'string' ? item.name : undefined,
        reasons: errors,
      });
    }
  });

  return { validRecords, rejectedRows };
}

/**
 * Generates an empty CSV header template (zero fictional rows) for mapping official
 * government datasets (ABDM HFR, data.gov.in, or State Health Department lists).
 */
export function buildEmptyOfficialCsvTemplate(): string {
  return [
    'name',
    'facility_type',
    'address',
    'state',
    'district',
    'city',
    'latitude',
    'longitude',
    'official_phone',
    'emergency_phone',
    'emergency_department',
    'emergency_department_details',
    'data_source',
    'data_source_url',
    'verification_date',
    'verified_by',
  ].join(',') + '\n';
}

/**
 * Generates an empty JSON schema array template (zero fictional entries).
 */
export function buildEmptyOfficialJsonTemplate(): string {
  return '[]\n';
}
