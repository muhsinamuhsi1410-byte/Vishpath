import { APP_CONFIG } from '../data/appConfig';
import { VERIFIED_HOSPITALS_SEED } from '../data/hospitalsData';
import type { HospitalFacility, ImportValidationResult } from '../types';
import {
  buildHospitalCompositeKey,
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
 * Loads only records that pass strict source & verification validation and deduplicates
 * by official facilityId and composite (name + state + district + coordinates) key.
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
  const uniqueByFacilityId = new Map<string, HospitalFacility>();
  const seenCompositeKeys = new Set<string>();

  combined.forEach((item) => {
    if (!item || !item.isSourceVerified) return;
    const { record } = validateVerifiedHospitalRecord({
      id: item.id,
      facilityId: item.facilityId,
      name: item.name,
      facilityType: item.facilityType,
      ownership: item.ownership,
      address: item.address,
      pincode: item.pincode,
      state: item.state,
      district: item.district,
      city: item.city,
      lat: item.coordinates?.lat ?? '',
      lng: item.coordinates?.lng ?? '',
      officialPhone: item.officialPhone,
      emergencyPhone: item.emergencyPhone,
      emergencyDepartment: item.emergencyDepartment,
      emergencyDepartmentDetails: item.emergencyDepartmentDetails,
      emergencyVerificationStatus: item.emergencyVerificationStatus,
      registrySourceType: item.registrySourceType,
      dataSource: item.dataSource,
      dataSourceUrl: item.dataSourceUrl,
      verificationDate: item.verificationDate,
      lastUpdatedAt: item.lastUpdatedAt,
      verifiedBy: item.verifiedBy,
    });
    if (!record) return;

    const facKey = record.facilityId.toLowerCase();
    const compKey = buildHospitalCompositeKey(record);

    if (uniqueByFacilityId.has(facKey) || seenCompositeKeys.has(compKey)) {
      return;
    }

    uniqueByFacilityId.set(facKey, record);
    seenCompositeKeys.add(compKey);
  });

  return Array.from(uniqueByFacilityId.values());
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

/**
 * Inserts or updates a verified hospital while preventing duplicates by facilityId
 * or composite (name + state + district + rounded coordinates) key.
 */
export function upsertVerifiedHospital(record: HospitalFacility): HospitalFacility[] {
  const existing = loadVerifiedHospitals();
  const facKey = record.facilityId.toLowerCase();
  const compKey = buildHospitalCompositeKey(record);

  const matchIndex = existing.findIndex(
    (h) =>
      h.id === record.id ||
      h.facilityId.toLowerCase() === facKey ||
      buildHospitalCompositeKey(h) === compKey
  );

  const next =
    matchIndex >= 0
      ? existing.map((h, idx) => (idx === matchIndex ? record : h))
      : [...existing, record];

  return saveVerifiedHospitals(next);
}

/**
 * Merges a batch of validated official hospital records while preventing duplicate entries.
 * Returns exact added and skipped duplicate counts.
 */
export function mergeVerifiedHospitals(
  incoming: HospitalFacility[]
): { hospitals: HospitalFacility[]; addedCount: number; duplicateCount: number } {
  const existing = loadVerifiedHospitals();
  const seenFacilityIds = new Set(existing.map((h) => h.facilityId.toLowerCase()));
  const seenCompositeKeys = new Set(existing.map((h) => buildHospitalCompositeKey(h)));

  const toAdd: HospitalFacility[] = [];
  let duplicateCount = 0;

  incoming.forEach((rec) => {
    const facKey = rec.facilityId.toLowerCase();
    const compKey = buildHospitalCompositeKey(rec);
    if (seenFacilityIds.has(facKey) || seenCompositeKeys.has(compKey)) {
      duplicateCount += 1;
      return;
    }
    seenFacilityIds.add(facKey);
    seenCompositeKeys.add(compKey);
    toAdd.push(rec);
  });

  const next = [...existing, ...toAdd];
  if (toAdd.length > 0) {
    saveVerifiedHospitals(next);
  }
  return { hospitals: next, addedCount: toAdd.length, duplicateCount };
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

  const nowIso = new Date().toISOString();
  const { record, errors } = validateVerifiedHospitalRecord({
    id: target.id,
    facilityId: target.facilityId,
    name: target.name,
    facilityType: target.facilityType,
    ownership: target.ownership,
    address: target.address,
    pincode: target.pincode,
    state: target.state,
    district: target.district,
    city: target.city,
    lat: target.coordinates.lat,
    lng: target.coordinates.lng,
    officialPhone: updates.officialPhone,
    emergencyPhone: updates.emergencyPhone,
    emergencyDepartment: updates.emergencyDepartment,
    emergencyDepartmentDetails: updates.emergencyDepartmentDetails,
    // When authorised hospital staff explicitly verify emergency details, upgrade status
    emergencyVerificationStatus:
      updates.emergencyDepartment !== 'Emergency Status Unspecified'
        ? 'INDEPENDENTLY_VERIFIED'
        : target.emergencyVerificationStatus,
    registrySourceType: target.registrySourceType,
    dataSource: target.dataSource,
    dataSourceUrl: target.dataSourceUrl,
    verificationDate: target.verificationDate,
    lastUpdatedAt: nowIso,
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
 * Client-side official dataset validator & deduplicator (also mirrors server validation
 * when offline). Rejects rows missing source attribution, valid India coordinates,
 * official contact number, or valid Indian State/UT, and prevents duplicates.
 */
export function parseAndValidateOfficialImport(
  fileContent: string,
  format: 'json' | 'csv',
  existingHospitals: HospitalFacility[] = []
): ImportValidationResult {
  const validRecords: HospitalFacility[] = [];
  const rejectedRows: ImportValidationResult['rejectedRows'] = [];
  const duplicatesSkipped: ImportValidationResult['duplicatesSkipped'] = [];
  const statesSet = new Set<string>();

  const seenFacilityIds = new Set(existingHospitals.map((h) => h.facilityId.toLowerCase()));
  const seenCompositeKeys = new Set(existingHospitals.map((h) => buildHospitalCompositeKey(h)));

  let rawItems: HospitalRegistrationInput[] = [];

  if (format === 'json') {
    const parsed = JSON.parse(fileContent) as unknown;
    const rawArray = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).results)
        ? ((parsed as Record<string, unknown>).results as unknown[])
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).records)
          ? ((parsed as Record<string, unknown>).records as unknown[])
          : null;

    if (!rawArray) {
      throw new Error('JSON file must contain an array of verified hospital record objects.');
    }
    rawItems = rawArray as HospitalRegistrationInput[];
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
        facilityId: get('facility_id') || get('facilityid') || get('hfr_id') || get('sr_no') || undefined,
        name: get('name') || get('hospital_name'),
        facilityType: get('facilitytype') || get('facility_type') || get('hospital_category'),
        ownership: get('ownership') || undefined,
        address: get('address') || get('address_original_first_line'),
        pincode: get('pincode') || get('pin_code') || undefined,
        state: get('state'),
        district: get('district'),
        city: get('city') || get('town') || get('district'),
        lat: get('lat') || get('latitude'),
        lng: get('lng') || get('longitude'),
        officialPhone: get('officialphone') || get('official_phone') || get('phone') || get('telephone'),
        emergencyPhone: get('emergencyphone') || get('emergency_phone') || get('emergency_num') || undefined,
        emergencyDepartment: get('emergencydepartment') || get('emergency_department'),
        emergencyDepartmentDetails:
          get('emergencydepartmentdetails') || get('emergency_department_details'),
        emergencyVerificationStatus:
          get('emergency_verification_status') || get('emergencyverificationstatus') || 'REGISTERED_ONLY',
        registrySourceType:
          get('registry_source_type') || get('registrysourcetype') || undefined,
        dataSource: get('datasource') || get('data_source'),
        dataSourceUrl: get('datasourceurl') || get('data_source_url') || get('source_url') || undefined,
        verificationDate: get('verificationdate') || get('verification_date'),
        lastUpdatedAt: get('last_updated_at') || get('lastupdatedat') || undefined,
        verifiedBy: get('verifiedby') || get('verified_by'),
      };
    });
  }

  rawItems.forEach((item, index) => {
    const rowIndex = index + 1;
    const { record, errors } = validateVerifiedHospitalRecord(item);
    if (!record) {
      rejectedRows.push({
        rowIndex,
        hospitalName: typeof item?.name === 'string' ? item.name : undefined,
        facilityId: typeof item?.facilityId === 'string' ? item.facilityId : undefined,
        reasons: errors,
      });
      return;
    }

    const facKey = record.facilityId.toLowerCase();
    const compKey = buildHospitalCompositeKey(record);

    if (seenFacilityIds.has(facKey) || seenCompositeKeys.has(compKey)) {
      duplicatesSkipped.push({
        rowIndex,
        hospitalName: record.name,
        facilityId: record.facilityId,
        reason: seenFacilityIds.has(facKey)
          ? `Duplicate facility ID (${record.facilityId})`
          : 'Duplicate hospital name, district, and coordinates',
      });
      return;
    }

    seenFacilityIds.add(facKey);
    seenCompositeKeys.add(compKey);
    statesSet.add(record.state);
    validRecords.push(record);
  });

  return {
    detectedSchema: 'OFFICIAL_STANDARD',
    validRecords,
    rejectedRows,
    duplicateCount: duplicatesSkipped.length,
    duplicatesSkipped,
    statesCovered: Array.from(statesSet).sort(),
  };
}

/**
 * Generates an empty CSV header template (zero fictional rows) including official
 * facility_id, source_url, verification_date, last_updated_at, and registration distinction fields.
 */
export function buildEmptyOfficialCsvTemplate(): string {
  return (
    [
      'facility_id',
      'name',
      'facility_type',
      'ownership',
      'address',
      'pincode',
      'state',
      'district',
      'city',
      'latitude',
      'longitude',
      'official_phone',
      'emergency_phone',
      'emergency_department',
      'emergency_department_details',
      'emergency_verification_status',
      'registry_source_type',
      'data_source',
      'data_source_url',
      'verification_date',
      'last_updated_at',
      'verified_by',
    ].join(',') + '\n'
  );
}

/**
 * Generates an empty JSON schema array template (zero fictional entries).
 */
export function buildEmptyOfficialJsonTemplate(): string {
  return '[]\n';
}
