import type {
  DirectoryConnectorStatus,
  HospitalFacility,
  ImportValidationResult,
} from '../types';
import { buildHospitalCompositeKey } from '../utils/validation';

export class OfficialDirectoryApiError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code: string, statusCode: number) {
    super(message);
    this.name = 'OfficialDirectoryApiError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Fetches honest live configuration status for ABDM HFR and data.gov.in connectors.
 * Never returns or exposes API secrets.
 */
export async function fetchOfficialDirectoryStatus(): Promise<DirectoryConnectorStatus | null> {
  try {
    const res = await fetch('/api/directory/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as DirectoryConnectorStatus;
  } catch {
    return null;
  }
}

/**
 * Sends an official CSV/JSON dataset (ABDM HFR JSON, data.gov.in National Hospital Directory
 * CSV/JSON, or State Health Department CSV/JSON) to the server for schema detection,
 * validation, and duplicate prevention.
 */
export async function validateOfficialDatasetOnServer(
  content: string,
  format: 'json' | 'csv',
  existingHospitals: HospitalFacility[]
): Promise<ImportValidationResult> {
  const response = await fetch('/api/directory/validate-import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      content,
      format,
      existingFacilityIds: existingHospitals.map((h) => h.facilityId),
      existingCompositeKeys: existingHospitals.map((h) => buildHospitalCompositeKey(h)),
    }),
  });

  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) {
    throw new OfficialDirectoryApiError(
      typeof payload?.error === 'string'
        ? payload.error
        : `Server validation failed (HTTP ${response.status}).`,
      typeof payload?.code === 'string' ? payload.code : 'IMPORT_FAILED',
      response.status
    );
  }

  return payload as unknown as ImportValidationResult;
}

/**
 * Triggers a live authorised ABDM HFR API sync when server credentials are configured.
 * Fails honestly with HTTP 503 if credentials/approval are missing.
 */
export async function syncAbdmHfrFacilities(params: {
  state?: string;
  district?: string;
  facilityName?: string;
  existingHospitals: HospitalFacility[];
}): Promise<ImportValidationResult & { sourceEndpoint: string }> {
  const response = await fetch('/api/directory/sync/abdm-hfr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      state: params.state,
      district: params.district,
      facilityName: params.facilityName,
      existingFacilityIds: params.existingHospitals.map((h) => h.facilityId),
    }),
  });

  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) {
    throw new OfficialDirectoryApiError(
      typeof payload?.error === 'string'
        ? payload.error
        : `ABDM HFR sync failed (HTTP ${response.status}).`,
      typeof payload?.code === 'string' ? payload.code : 'ABDM_SYNC_ERROR',
      response.status
    );
  }

  return payload as unknown as ImportValidationResult & { sourceEndpoint: string };
}

/**
 * Triggers a live data.gov.in National Hospital Directory API sync when server credentials
 * and active resource ID are configured. Fails honestly with HTTP 503 otherwise.
 */
export async function syncDataGovInFacilities(params: {
  state?: string;
  district?: string;
  limit?: number;
  existingHospitals: HospitalFacility[];
}): Promise<ImportValidationResult & { sourceEndpoint: string }> {
  const response = await fetch('/api/directory/sync/data-gov', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      state: params.state,
      district: params.district,
      limit: params.limit ?? 50,
      existingFacilityIds: params.existingHospitals.map((h) => h.facilityId),
    }),
  });

  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) {
    throw new OfficialDirectoryApiError(
      typeof payload?.error === 'string'
        ? payload.error
        : `data.gov.in sync failed (HTTP ${response.status}).`,
      typeof payload?.code === 'string' ? payload.code : 'DATA_GOV_SYNC_ERROR',
      response.status
    );
  }

  return payload as unknown as ImportValidationResult & { sourceEndpoint: string };
}
